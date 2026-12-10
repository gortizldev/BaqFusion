from getpass import getpass
import os, sys
from sqlalchemy import select
from backend.app.core.identity import setup, User, Role, ph

def main():
 factory=setup(os.environ.get('BAQ_DATABASE_URL','sqlite:///./baq_identity.db'))
 email=input('Correo del administrador: ').strip().lower()
 password=getpass('Contraseña (mínimo 12 caracteres): ')
 confirm=getpass('Confirma contraseña: ')
 if len(password)<12 or password!=confirm: sys.exit('Contraseña inválida o no coincide.')
 with factory() as db:
  if db.scalar(select(User).join(User.roles).where(Role.name=='admin')): sys.exit('Ya existe un administrador.')
  if db.scalar(select(User).where(User.email==email)): sys.exit('El correo ya existe.')
  role=db.scalar(select(Role).where(Role.name=='admin'))
  db.add(User(email=email,password_hash=ph.hash(password),roles=[role])); db.commit()
 print('Administrador creado.')
if __name__=='__main__': main()
