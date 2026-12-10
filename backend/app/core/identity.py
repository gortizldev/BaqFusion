"""Persistent identity, cookie sessions, CSRF, and role permission checks."""
import hashlib, secrets, time
from datetime import datetime, timedelta, timezone
from sqlalchemy import (Boolean, ForeignKey, Integer, String, Table, Column, create_engine, select, update)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, Request

class Base(DeclarativeBase): pass
user_roles=Table('user_roles',Base.metadata,Column('user_id',ForeignKey('users.id',ondelete='CASCADE'),primary_key=True),Column('role_id',ForeignKey('roles.id',ondelete='CASCADE'),primary_key=True))
role_permissions=Table('role_permissions',Base.metadata,Column('role_id',ForeignKey('roles.id',ondelete='CASCADE'),primary_key=True),Column('permission_id',ForeignKey('permissions.id',ondelete='CASCADE'),primary_key=True))
class User(Base):
 __tablename__='users'
 id:Mapped[int]=mapped_column(primary_key=True); email:Mapped[str]=mapped_column(String(320),unique=True,index=True); password_hash:Mapped[str]=mapped_column(String(512)); active:Mapped[bool]=mapped_column(Boolean,default=True); roles:Mapped[list['Role']]=relationship(secondary=user_roles,lazy='selectin')
class Role(Base):
 __tablename__='roles'
 id:Mapped[int]=mapped_column(primary_key=True); name:Mapped[str]=mapped_column(String(50),unique=True); permissions:Mapped[list['Permission']]=relationship(secondary=role_permissions,lazy='selectin')
class Permission(Base):
 __tablename__='permissions'
 id:Mapped[int]=mapped_column(primary_key=True); name:Mapped[str]=mapped_column(String(100),unique=True)
class Session(Base):
 __tablename__='sessions'
 id:Mapped[int]=mapped_column(primary_key=True); token_hash:Mapped[str]=mapped_column(String(64),unique=True,index=True); csrf_hash:Mapped[str]=mapped_column(String(64)); user_id:Mapped[int]=mapped_column(ForeignKey('users.id',ondelete='CASCADE')); expires:Mapped[int]=mapped_column(Integer); revoked:Mapped[bool]=mapped_column(Boolean,default=False)
class Invitation(Base):
 __tablename__='invitations'
 id:Mapped[int]=mapped_column(primary_key=True); token_hash:Mapped[str]=mapped_column(String(64),unique=True); role_id:Mapped[int]=mapped_column(ForeignKey('roles.id')); expires:Mapped[int]=mapped_column(Integer); used:Mapped[bool]=mapped_column(Boolean,default=False)

ph=PasswordHasher(); PERMS=['territory:read','properties:read','risk:read','plans:read','simulation:execute','optimization:execute','monitoring:read','history:read','ml_lab:read','copilot:use','field_visits:read','field_visits:write','field_visits:review','alerts:read','alerts:create','alerts:send','alerts:manage','reports:read','reports:generate','users:manage','roles:manage','audit:read']
ROLE_MAP={'citizen':['territory:read'],'official_viewer':['territory:read','properties:read','risk:read','plans:read','monitoring:read','history:read','alerts:read','reports:read'],'official_analyst':['territory:read','properties:read','risk:read','plans:read','simulation:execute','optimization:execute','monitoring:read','history:read','ml_lab:read','copilot:use','field_visits:read','alerts:read','reports:read','reports:generate'],'official_manager':PERMS[:],'official_operator':PERMS[:],'admin':PERMS[:]}
def digest(x): return hashlib.sha256(x.encode()).hexdigest()

def revoke_user_sessions(db, user_id: int) -> int:
 result = db.execute(update(Session).where(Session.user_id == user_id, Session.revoked.is_(False)).values(revoked=True))
 return result.rowcount

def setup(url):
 kw={'check_same_thread':False} if url.startswith('sqlite') else {}
 engine=create_engine(url,connect_args=kw)
 if url.startswith('sqlite'):
  from sqlalchemy import event
  @event.listens_for(engine,'connect')
  def fk(dbapi, _): dbapi.execute('PRAGMA foreign_keys=ON')
 # A CLI and the API can start against the same new SQLite database.
 # Reserve the write transaction before checking for tables or seeding roles.
 with engine.begin() as connection:
  if url.startswith('sqlite'):
   connection.exec_driver_sql('BEGIN IMMEDIATE')
  Base.metadata.create_all(connection)
 factory=sessionmaker(engine,expire_on_commit=False)
 with factory() as db:
  if url.startswith('sqlite'):
   db.connection().exec_driver_sql('BEGIN IMMEDIATE')
  for name in PERMS:
   p=db.scalar(select(Permission).where(Permission.name==name)) or Permission(name=name); db.add(p)
  db.flush()
  for name,names in ROLE_MAP.items():
   role=db.scalar(select(Role).where(Role.name==name)) or Role(name=name); role.permissions=[db.scalar(select(Permission).where(Permission.name==n)) for n in names]; db.add(role)
  db.commit()
 return factory

def lock_account_changes(db) -> None:
 # Serialize account administration even when there are no administrator users.
 if db.get_bind().dialect.name == 'sqlite':
  db.connection().exec_driver_sql('BEGIN IMMEDIATE')
 else:
  db.scalar(select(Role.id).where(Role.name == 'admin').with_for_update())

def lock_verified_user(db, user_id: int, password_hash: str) -> bool:
 # Keep the verified credential current until the session insert commits.
 result = db.execute(update(User).where(
  User.id == user_id, User.active.is_(True), User.password_hash == password_hash
 ).values(password_hash=password_hash))
 return result.rowcount == 1

def current(request, db):
 raw=request.cookies.get('baq_session')
 if not raw:return None
 s=db.scalar(select(Session).where(Session.token_hash==digest(raw),Session.revoked.is_(False),Session.expires>int(time.time())))
 return db.get(User,s.user_id) if s else None
def session_active(request):
 db=request.app.state.db()
 try:
  return current(request,db) is not None
 finally:
  db.close()
def identity(request):
 db=request.app.state.db()
 try:
  user=current(request,db)
  if not user or not user.active: raise HTTPException(401, headers={'WWW-Authenticate':'Bearer'})
  return {'user':user,'roles':[x.name for x in user.roles], 'permissions':{p.name for r in user.roles for p in r.permissions}}
 finally: db.close()
def require_permission(permission):
 def check(request:Request):
  if getattr(request.state, 'legacy_dev', False): return
  # Explicit, loopback-only compatibility for the legacy integration profile.
  import os
  from ipaddress import ip_address
  from secrets import compare_digest
  from fastapi.security import HTTPAuthorizationCredentials
  if os.environ.get('BAQ_LEGACY_TOKEN_DEV','').lower()=='true' and os.environ.get('BAQ_ENVIRONMENT','development').lower()!='production':
   try: loopback=bool(request.client) and ip_address(request.client.host).is_loopback
   except ValueError: loopback=False
   expected=request.app.state.settings.token
   supplied=request.headers.get('authorization','')
   if loopback and len(expected)>=32 and supplied.lower().startswith('bearer ') and compare_digest(expected,supplied[7:]): return
  ident=identity(request)
  if permission not in ident['permissions']:raise HTTPException(403)
  request.state.identity=ident
 return check
