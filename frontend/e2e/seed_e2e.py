import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from sqlalchemy import select

from backend.app.core.identity import Role, User, ph, setup

with open(sys.argv[1], encoding="utf-8") as source:
    accounts = json.load(source)
factory = setup(__import__("os").environ["BAQ_DATABASE_URL"])
role_names = {"admin": "admin", "analyst": "official_analyst", "viewer": "official_viewer"}
with factory() as db:
    for key, role_name in role_names.items():
        account = accounts[key]
        role = db.scalar(select(Role).where(Role.name == role_name))
        db.add(User(email=account["email"], password_hash=ph.hash(account["password"]), roles=[role]))
    citizen = accounts["citizen"]
    role = db.scalar(select(Role).where(Role.name == "citizen"))
    db.add(User(email=citizen["email"], password_hash=ph.hash(citizen["password"]), roles=[role]))
    db.commit()
