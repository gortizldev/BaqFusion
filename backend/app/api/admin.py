"""Administrative account operations with server-side authorization and audit records."""
from datetime import datetime, timezone
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func, select
from sqlalchemy.orm import Mapped, mapped_column

from ..core.identity import Base, PERMS, ROLE_MAP, Role, Session, User, require_permission

router = APIRouter(prefix="/api/v1/admin", tags=["administration"])
_admin_change_lock = Lock()


class AdminAudit(Base):
    __tablename__ = "admin_audit"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(80))
    target_id: Mapped[int] = mapped_column(Integer, index=True)
    details: Mapped[str] = mapped_column(String(500), default="")
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)


class ActiveChange(BaseModel):
    active: bool


class RolesChange(BaseModel):
    roles: list[str] = Field(min_length=1, max_length=8)


def database(request: Request):
    db = request.app.state.db()
    try:
        yield db
    finally:
        db.close()


def record(db, actor_id: int, action: str, target_id: int, details: str = ""):
    db.add(AdminAudit(actor_id=actor_id, action=action, target_id=target_id,
                      details=details[:500], occurred_at=datetime.now(timezone.utc)))


def public_user(user: User) -> dict:
    roles = sorted(role.name for role in user.roles)
    permissions = sorted({permission.name for role in user.roles for permission in role.permissions})
    return {"id": user.id, "email": user.email, "active": user.active,
            "roles": roles, "permissions": permissions}


def active_admin_count(db) -> int:
    return db.scalar(select(func.count(User.id)).join(User.roles).where(
        User.active.is_(True), Role.name == "admin")) or 0


def lock_account_changes(db) -> None:
    # SQLite needs a database-wide write reservation so multiple API workers cannot
    # concurrently remove the remaining active administrator.
    if db.get_bind().dialect.name == "sqlite":
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    else:
        db.scalars(select(User.id).join(User.roles).where(Role.name == "admin").with_for_update()).all()


@router.get("/users", dependencies=[Depends(require_permission("users:manage"))])
def users(request: Request, db=Depends(database), q: str | None = Query(default=None, max_length=320),
          active: bool | None = None, role: str | None = Query(default=None, max_length=50),
          page: int = Query(default=1, ge=1), limit: int = Query(default=25, ge=1, le=100)):
    query = select(User).order_by(User.id)
    if q:
        query = query.where(User.email.ilike(f"%{q.strip()}%"))
    if active is not None:
        query = query.where(User.active.is_(active))
    if role:
        query = query.join(User.roles).where(Role.name == role)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.offset((page - 1) * limit).limit(limit)).unique().all()
    return {"items": [public_user(user) for user in rows], "total": total,
            "page": page, "limit": limit,
            "roles": [{"name": name, "permissions": sorted(ROLE_MAP[name])} for name in sorted(ROLE_MAP)]}


@router.patch("/users/{user_id}/active", dependencies=[Depends(require_permission("users:manage"))])
def change_active(user_id: int, body: ActiveChange, request: Request, db=Depends(database)):
    actor_id = request.state.identity["user"].id
    with _admin_change_lock:
        lock_account_changes(db)
        user = db.get(User, user_id)
        if user is None:
            raise HTTPException(404)
        if user.id == actor_id and not body.active:
            raise HTTPException(409, "No puedes desactivar tu propia cuenta.")
        if user.active == body.active:
            return public_user(user)
        if not body.active and any(role.name == "admin" for role in user.roles) and active_admin_count(db) <= 1:
            raise HTTPException(409, "No se puede desactivar el último administrador activo.")
        user.active = body.active
        if not body.active:
            sessions = db.scalars(select(Session).where(Session.user_id == user_id, Session.revoked.is_(False))).all()
            for session in sessions:
                session.revoked = True
        record(db, actor_id, "user.activated" if body.active else "user.deactivated", user_id)
        db.commit()
        return public_user(user)


@router.patch("/users/{user_id}/roles", dependencies=[
    Depends(require_permission("users:manage")), Depends(require_permission("roles:manage"))
])
def change_roles(user_id: int, body: RolesChange, request: Request, db=Depends(database)):
    actor = request.state.identity
    actor_id = actor["user"].id
    role_names = sorted(set(body.roles))
    unknown = set(role_names) - set(ROLE_MAP)
    if unknown:
        raise HTTPException(422, "Uno o más roles no existen.")
    if user_id == actor_id:
        raise HTTPException(409, "No puedes cambiar tus propios roles.")
    actor_permissions = actor["permissions"]
    if any(not set(ROLE_MAP[name]).issubset(actor_permissions) for name in role_names):
        raise HTTPException(403, "No puedes asignar permisos que no tienes.")
    with _admin_change_lock:
        lock_account_changes(db)
        user = db.get(User, user_id)
        if user is None:
            raise HTTPException(404)
        had_admin = any(role.name == "admin" for role in user.roles)
        if user.active and had_admin and "admin" not in role_names and active_admin_count(db) <= 1:
            raise HTTPException(409, "No se puede retirar el rol del último administrador activo.")
        roles = db.scalars(select(Role).where(Role.name.in_(role_names))).all()
        user.roles = roles
        sessions = db.scalars(select(Session).where(Session.user_id == user_id, Session.revoked.is_(False))).all()
        for session in sessions:
            session.revoked = True
        record(db, actor_id, "user.roles_changed", user_id, ",".join(role_names))
        db.commit()
        return public_user(user)


@router.post("/users/{user_id}/revoke-sessions", dependencies=[Depends(require_permission("users:manage"))])
def revoke_sessions(user_id: int, request: Request, db=Depends(database)):
    if db.get(User, user_id) is None:
        raise HTTPException(404)
    actor_id = request.state.identity["user"].id
    sessions = db.scalars(select(Session).where(Session.user_id == user_id, Session.revoked.is_(False))).all()
    count = len(sessions)
    for session in sessions:
        session.revoked = True
    record(db, actor_id, "user.sessions_revoked", user_id, str(count))
    db.commit()
    return {"revoked": count}


@router.get("/audit", dependencies=[Depends(require_permission("audit:read"))])
def audit(db=Depends(database), page: int = Query(default=1, ge=1), limit: int = Query(default=50, ge=1, le=100)):
    total = db.scalar(select(func.count(AdminAudit.id))) or 0
    rows = db.scalars(select(AdminAudit).order_by(AdminAudit.id.desc()).offset((page - 1) * limit).limit(limit)).all()
    return {"items": [{"id": row.id, "actor_id": row.actor_id, "action": row.action,
                       "target_id": row.target_id, "details": row.details,
                       "occurred_at": row.occurred_at.isoformat()} for row in rows],
            "total": total, "page": page, "limit": limit}
