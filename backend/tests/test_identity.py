import os, tempfile, unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import select
import time
from backend.app.main import create_app
from backend.app.api.auth import _attempts
from backend.app.core.identity import User, Role, Session, ph, digest
from backend.app.core.config import Settings

class IdentityTests(unittest.TestCase):
 def setUp(self):
  _attempts.clear()
  self.tmp=tempfile.TemporaryDirectory(); self.env=patch.dict(os.environ,{'BAQ_DATABASE_URL':'sqlite:///'+self.tmp.name+'/identity.db','BAQ_ENVIRONMENT':'test','BAQ_COOKIE_SECURE':'false','BAQ_LEGACY_TOKEN_DEV':'false'},clear=False); self.env.start()
  empty=__import__('pathlib').Path(self.tmp.name)
  self.client=TestClient(create_app(Settings(empty,empty,empty)))
  self.client.__enter__()
 def tearDown(self):
  self.client.__exit__(None,None,None); self.env.stop(); self.tmp.cleanup()
 def register(self,email='c@example.test',password='synthetic-only-pass-123'):
  return self.client.post('/api/v1/auth/register',json={'email':email,'password':password})
 def add_user(self,email,role_name):
  with self.client.app.state.db() as db:
   user=User(email=email,password_hash=ph.hash('synthetic-only-pass-123'),roles=[db.scalar(select(Role).where(Role.name==role_name))]); db.add(user); db.commit(); return user.id
 def csrf(self): return self.client.get('/api/v1/auth/csrf').json()['csrf_token']
 def test_register_login_and_prevent_privilege_assignment(self):
  res=self.register(); self.assertEqual(res.status_code,200,res.text)
  self.assertEqual(self.client.get('/api/v1/auth/session').json()['roles'],['citizen'])
  self.client.post('/api/v1/auth/logout',headers={'X-CSRF-Token':res.json()['csrf_token']})
  denied=self.client.post('/api/v1/auth/register',json={'email':'e@example.test','password':'synthetic-only-pass-123','role':'admin'}); self.assertEqual(denied.status_code,200)
  with self.client.app.state.db() as db:
   u=db.scalar(select(User).where(User.email=='e@example.test')); self.assertEqual([r.name for r in u.roles],['citizen'])
  bad=self.client.post('/api/v1/auth/login',json={'email':'e@example.test','password':'wrong-password'}); self.assertEqual(bad.status_code,401)
  good=self.client.post('/api/v1/auth/login',json={'email':'e@example.test','password':'synthetic-only-pass-123'}); self.assertEqual(good.status_code,200)
 def test_permission_boundaries_and_csrf_logout(self):
  self.assertEqual(self.client.get('/api/v1/inmuebles').status_code,401)
  self.assertEqual(self.client.get('/api/v1/inmuebles',headers={'Authorization':'Bearer '+'x'*40}).status_code,401)
  reg=self.register(); self.assertEqual(self.client.get('/api/v1/inmuebles').status_code,403)
  self.assertEqual(self.client.post('/api/v1/simular',json={}).status_code,403)
  token=self.client.get('/api/v1/auth/csrf').json()['csrf_token']
  self.client.post('/api/v1/auth/logout',headers={'X-CSRF-Token':token})
  with self.client.app.state.db() as db:
   user=User(email='operator@example.test',password_hash=ph.hash('synthetic-only-pass-123'),roles=[db.scalar(select(Role).where(Role.name=='official_analyst'))]); db.add(user); db.commit()
  self.client.post('/api/v1/auth/login',json={'email':'operator@example.test','password':'synthetic-only-pass-123'})
  token=self.client.get('/api/v1/auth/csrf').json()['csrf_token']
  self.assertEqual(self.client.post('/api/v1/simular',json={},headers={'X-CSRF-Token':token}).status_code,503)
  logout=self.client.post('/api/v1/auth/logout',headers={'X-CSRF-Token':token}); self.assertEqual(logout.status_code,200)
  self.assertEqual(self.client.get('/api/v1/auth/session').status_code,401)
 def test_official_permission_and_production_legacy_rejection(self):
  factory=self.client.app.state.db
  with factory() as db:
   user=User(email='viewer@example.test',password_hash=ph.hash('synthetic-only-pass-123'),roles=[db.scalar(select(Role).where(Role.name=='official_viewer'))]); db.add(user); db.commit()
  login=self.client.post('/api/v1/auth/login',json={'email':'viewer@example.test','password':'synthetic-only-pass-123'}); self.assertEqual(login.status_code,200)
  self.assertNotIn(self.client.get('/api/v1/inmuebles').status_code,[401,403])
  self.assertEqual(self.client.get('/api/v1/laboratorio-ml').status_code,403)
  with patch.dict(os.environ,{'BAQ_LEGACY_TOKEN_DEV':'true','BAQ_ENVIRONMENT':'production'}):
   self.client.cookies.clear(); resp=self.client.get('/api/v1/inmuebles',headers={'Authorization':'Bearer '+'x'*40})
   self.assertEqual(resp.status_code,401)

 def test_expiration_revocation_disabled_account_and_csrf_rejection(self):
  reg=self.register('state@example.test'); self.assertEqual(reg.status_code,200)
  raw=self.client.cookies.get('baq_session')
  with self.client.app.state.db() as db:
   sess=db.scalar(select(Session).where(Session.token_hash==digest(raw))); sess.expires=int(time.time())-1; db.commit()
  self.assertEqual(self.client.get('/api/v1/auth/session').status_code,401)
  login=self.client.post('/api/v1/auth/login',json={'email':'state@example.test','password':'synthetic-only-pass-123'}); self.assertEqual(login.status_code,200)
  with self.client.app.state.db() as db:
   sess=db.scalar(select(Session).where(Session.token_hash==digest(self.client.cookies.get('baq_session')))); sess.revoked=True; db.commit()
  self.assertEqual(self.client.get('/api/v1/auth/session').status_code,401)
  login=self.client.post('/api/v1/auth/login',json={'email':'state@example.test','password':'synthetic-only-pass-123'}); self.assertEqual(login.status_code,200)
  with self.client.app.state.db() as db:
   user=db.scalar(select(User).where(User.email=='state@example.test')); user.active=False; db.commit()
  self.assertEqual(self.client.get('/api/v1/auth/session').status_code,401)
  self.assertEqual(self.client.post('/api/v1/auth/logout',headers={'X-CSRF-Token':'invalid-token'}).status_code,403)

 def test_admin_controls_roles_last_admin_revocation_and_audit(self):
  citizen=self.register('resident@example.test'); self.assertEqual(citizen.status_code,200)
  citizen_cookie=self.client.cookies.get('baq_session')
  with self.client.app.state.db() as db:
   citizen_id=db.scalar(select(User.id).where(User.email=='resident@example.test'))
  self.assertEqual(self.client.get('/api/v1/admin/users').status_code,403)
  self.assertEqual(self.client.patch('/api/v1/admin/users/1/active',json={'active':False},headers={'X-CSRF-Token':self.csrf()}).status_code,403)
  self.client.cookies.clear()
  admin_id=self.add_user('admin@example.test','official_manager')
  last_admin_id=self.add_user('last-admin@example.test','admin')
  analyst_id=self.add_user('analyst@example.test','official_analyst')
  login=self.client.post('/api/v1/auth/login',json={'email':'admin@example.test','password':'synthetic-only-pass-123'})
  self.assertEqual(login.status_code,200,login.text)
  payload=self.client.get('/api/v1/admin/users').json()
  self.assertNotIn('password_hash',str(payload)); self.assertNotIn('token_hash',str(payload)); self.assertNotIn('csrf_hash',str(payload))
  self.assertIn('roles:manage',next(item for item in payload['items'] if item['id']==admin_id)['permissions'])
  target_login=self.client.post('/api/v1/auth/login',json={'email':'analyst@example.test','password':'synthetic-only-pass-123'})
  self.assertEqual(target_login.status_code,200)
  analyst_cookie=self.client.cookies.get('baq_session')
  self.client.cookies.clear()
  self.client.post('/api/v1/auth/login',json={'email':'admin@example.test','password':'synthetic-only-pass-123'})
  self.assertEqual(self.client.patch(f'/api/v1/admin/users/{analyst_id}/roles',json={'roles':['official_viewer']},headers={'X-CSRF-Token':self.csrf()}).status_code,200)
  with self.client.app.state.db() as db:
   changed_session=db.scalar(select(Session).where(Session.token_hash==digest(analyst_cookie)))
   self.assertIsNotNone(changed_session)
   self.assertTrue(changed_session.revoked)
  self.assertEqual(self.client.get('/api/v1/auth/session',headers={'Cookie':f'baq_session={analyst_cookie}'}).status_code,401)
  self.client.cookies.clear()
  self.client.post('/api/v1/auth/login',json={'email':'admin@example.test','password':'synthetic-only-pass-123'})
  csrf=self.csrf()
  self.assertEqual(self.client.patch(f'/api/v1/admin/users/{last_admin_id}/active',json={'active':False},headers={'X-CSRF-Token':csrf}).status_code,409)
  self.assertEqual(self.client.patch(f'/api/v1/admin/users/{admin_id}/roles',json={'roles':['admin']},headers={'X-CSRF-Token':self.csrf()}).status_code,409)
  self.assertEqual(self.client.patch(f'/api/v1/admin/users/{last_admin_id}/roles',json={'roles':['official_viewer']},headers={'X-CSRF-Token':self.csrf()}).status_code,409)
  audit=self.client.get('/api/v1/admin/audit').json()
  self.assertTrue(any(item['action']=='user.roles_changed' and item['target_id']==analyst_id for item in audit['items']))
  self.client.cookies.set('baq_session',citizen_cookie,domain='127.0.0.1',path='/')
  self.assertEqual(self.client.get('/api/v1/auth/session').status_code,200)
  self.client.cookies.clear()
  admin_login=self.client.post('/api/v1/auth/login',json={'email':'admin@example.test','password':'synthetic-only-pass-123'})
  self.assertEqual(admin_login.status_code,200)
  response=self.client.patch('/api/v1/admin/users/1/active',json={'active':False},headers={'X-CSRF-Token':'bad'})
  self.assertEqual(response.status_code,403)
  response=self.client.patch(f'/api/v1/admin/users/{citizen_id}/active',json={'active':False},headers={'X-CSRF-Token':self.csrf()})
  self.assertEqual(response.status_code,200)
  self.assertFalse(response.json()['active'])
  self.assertEqual(self.client.get('/api/v1/auth/session',headers={'Cookie':f'baq_session={citizen_cookie}'}).status_code,401)
  audit=self.client.get('/api/v1/admin/audit').json()
  self.assertTrue(any(item['action']=='user.deactivated' and item['target_id']==citizen_id for item in audit['items']))
