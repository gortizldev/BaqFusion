import secrets, time
from collections import defaultdict, deque
from threading import Lock
from fastapi import APIRouter, Request, Response, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from ..core.identity import User, Role, Session, current, digest, lock_verified_user, ph, revoke_user_sessions

router=APIRouter(prefix='/api/v1/auth',tags=['identity'])
_attempts=defaultdict(deque); _lock=Lock()
def rate_limit(request:Request):
 key=request.client.host if request.client else 'unknown'; now=time.monotonic()
 with _lock:
  bucket=_attempts[key]
  while bucket and bucket[0] < now-60: bucket.popleft()
  if len(bucket)>=10: raise HTTPException(429,headers={'Retry-After':'60'})
  bucket.append(now)
class Credentials(BaseModel): email:str; password:str

def new_session(db,user,response):
 token=secrets.token_urlsafe(40); csrf=secrets.token_urlsafe(32)
 db.add(Session(token_hash=digest(token),csrf_hash=digest(csrf),user_id=user.id,expires=int(time.time())+28800)); db.commit()
 response.set_cookie('baq_session',token,httponly=True,samesite='lax',secure=__import__('os').environ.get('BAQ_COOKIE_SECURE','true').lower()=='true',max_age=28800,path='/')
 return csrf
@router.post('/login',dependencies=[__import__('fastapi').Depends(rate_limit)])
def login(body:Credentials,request:Request,response:Response):
 db=request.app.state.db()
 try:
  user=db.scalar(select(User).where(User.email==body.email.lower()))
  try: valid=user and user.active and ph.verify(user.password_hash,body.password)
  except Exception: valid=False
  if not valid or not lock_verified_user(db, user.id, user.password_hash): raise HTTPException(401)
  old_raw=request.cookies.get('baq_session')
  if old_raw:
   old=db.scalar(select(Session).where(Session.token_hash==digest(old_raw),Session.revoked.is_(False)))
   if old: old.revoked=True
  citizen_id = f"user:{user.id}"
  store = request.app.state.alerts_store
  if any(role.name == "citizen" for role in user.roles) and store.is_session_revoked(citizen_id):
   # Older runtime databases may only have the subscription revocation flag.
   revoke_user_sessions(db, user.id)
   store.set_session_revoked(citizen_id, False)
  csrf=new_session(db,user,response); return {'csrf_token':csrf}
 finally: db.close()
@router.get('/session')
def session(request:Request):
 db=request.app.state.db()
 try:
  user=current(request,db)
  if not user or not user.active: raise HTTPException(401,headers={'WWW-Authenticate':'Bearer'})
  roles=[r.name for r in user.roles]; perms=sorted({p.name for r in user.roles for p in r.permissions})
  return {'user':{'id':str(user.id),'email':user.email,'portal':'citizen' if 'citizen' in roles else 'government'},'roles':roles,'permissions':perms}
 finally: db.close()

@router.get('/csrf')
def csrf_token(request:Request):
 db=request.app.state.db()
 try:
  raw=request.cookies.get('baq_session')
  s=db.scalar(select(Session).where(Session.token_hash==digest(raw or ''),Session.revoked.is_(False),Session.expires>int(time.time())))
  if not s: raise HTTPException(401)
  token=secrets.token_urlsafe(32); s.csrf_hash=digest(token); db.commit()
  return {'csrf_token':token}
 finally: db.close()
@router.post('/logout')
def logout(request:Request,response:Response):
 db=request.app.state.db()
 try:
  raw=request.cookies.get('baq_session'); csrf=request.headers.get('X-CSRF-Token')
  s=db.scalar(select(Session).where(Session.token_hash==digest(raw or ''),Session.revoked.is_(False)))
  if not s: raise HTTPException(401)
  if not csrf or digest(csrf)!=s.csrf_hash: raise HTTPException(403)
  s.revoked=True; db.commit(); response.delete_cookie('baq_session',path='/'); return {'ok':True}
 finally: db.close()
@router.post('/register',dependencies=[__import__('fastapi').Depends(rate_limit)])
def register(body:Credentials,request:Request,response:Response):
 if len(body.password)<12: raise HTTPException(422)
 db=request.app.state.db()
 try:
  email=body.email.lower().strip()
  if db.scalar(select(User).where(User.email==email)): raise HTTPException(409)
  role=db.scalar(select(Role).where(Role.name=='citizen')); user=User(email=email,password_hash=ph.hash(body.password),roles=[role]); db.add(user); db.commit(); csrf=new_session(db,user,response); return {'csrf_token':csrf}
 finally: db.close()
