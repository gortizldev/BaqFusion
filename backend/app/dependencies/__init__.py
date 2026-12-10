from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, Query, Request

from ..repositories.snapshot import Snapshot
from ..schemas.twin import Threat
from ..services.territory import Filters
from ..core.identity import identity

FIELD_DEFAULT_PERMISSIONS = frozenset(
    (
        "field_visits:read",
        "field_visits:write",
        "field_visits:review",
        "alerts:read",
        "alerts:create",
        "alerts:send",
        "alerts:manage",
    )
)


@dataclass(frozen=True)
class OfficialActor:
    actor_id: str
    permissions: frozenset[str]


@dataclass(frozen=True)
class CitizenActor:
    citizen_id: str
    display_label: str


def require_official(request: Request) -> OfficialActor:
    ident = identity(request)
    if not set(ident["roles"]).intersection(
        {"official_viewer", "official_analyst", "official_manager", "official_operator", "admin"}
    ):
        raise HTTPException(403)
    request.state.identity = ident
    return OfficialActor(
        actor_id=str(ident["user"].id),
        permissions=frozenset(ident["permissions"]),
    )


def require_field_permission(permission: str):
    def checker(actor: Annotated[OfficialActor, Depends(require_official)]) -> OfficialActor:
        if permission not in actor.permissions:
            raise HTTPException(403)
        return actor

    return checker


require_alert_permission = require_field_permission


def require_citizen(request: Request) -> CitizenActor:
    if "token" in request.query_params or "access_token" in request.query_params:
        raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})
    ident = identity(request)
    if "citizen" not in ident["roles"]:
        raise HTTPException(403)
    citizen_id = f"user:{ident['user'].id}"
    store = getattr(request.app.state, "alerts_store", None)
    if store is not None and store.is_session_revoked(citizen_id):
        raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})
    request.state.identity = ident
    return CitizenActor(citizen_id=citizen_id, display_label=ident["user"].email)


def active_snapshot(request: Request) -> Snapshot:
    snapshot = request.app.state.snapshot
    if snapshot is None:
        raise HTTPException(503)
    return snapshot


def territorial_filters(
    amenaza: Annotated[list[Threat] | None, Query(min_length=1, max_length=3)] = None,
    localidad: Annotated[str | None, Query(min_length=1, max_length=160)] = None,
    id_zona: Annotated[str | None, Query(min_length=1, max_length=160)] = None,
) -> Filters:
    if amenaza and len(set(amenaza)) != len(amenaza):
        raise HTTPException(422)
    return Filters(tuple(amenaza or ()), id_zona, localidad)


def operational_filters(
    filters: Annotated[Filters, Depends(territorial_filters)],
    barrio: Annotated[str | None, Query(min_length=1, max_length=160)] = None,
) -> Filters:
    return Filters(filters.threats, filters.zone, filters.locality, barrio)
