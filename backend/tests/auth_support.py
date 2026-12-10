"""Cookie-session fixtures shared by backend integration tests."""

import os
from contextlib import contextmanager
from tempfile import TemporaryDirectory
from unittest.mock import patch

from sqlalchemy import select

from backend.app.api.auth import _attempts
from backend.app.core.identity import Role, User, ph

PASSWORD = "synthetic-fixture-password-123"
_MUTATIONS = ("post", "patch", "put", "delete")


@contextmanager
def identity_database():
    with TemporaryDirectory() as directory:
        with patch.dict(
            os.environ,
            {
                "BAQ_DATABASE_URL": f"sqlite:///{directory}/identity.db",
                "BAQ_COOKIE_SECURE": "false",
                "BAQ_LEGACY_TOKEN_DEV": "false",
                "BAQ_ENVIRONMENT": "test",
            },
            clear=False,
        ):
            yield


def create_user(client, email, role_name):
    db = client.app.state.db()
    try:
        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            raise AssertionError(f"Rol no sembrado: {role_name}")
        user = User(email=email, password_hash=ph.hash(PASSWORD), roles=[role])
        db.add(user)
        db.commit()
        db.refresh(user)
        return str(user.id)
    finally:
        db.close()


def login(client, email, password=PASSWORD):
    _attempts.clear()
    client.cookies.clear()
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    if response.status_code != 200:
        raise AssertionError(response.text)
    token = client.cookies.get("baq_session")
    if not token:
        raise AssertionError("La sesión no estableció la cookie baq_session")
    return token


def use_session(client, token):
    client.cookies.clear()
    client.cookies.set("baq_session", token, domain=client.base_url.host, path="/")


def csrf_token(client):
    response = client.get("/api/v1/auth/csrf")
    if response.status_code != 200:
        raise AssertionError(response.text)
    return response.json()["csrf_token"]


def csrf_headers(client):
    return {"X-CSRF-Token": csrf_token(client)}


def enable_csrf(client):
    for method in _MUTATIONS:
        original = getattr(client, method)

        def wrapper(url, *args, __original=original, **kwargs):
            if client.cookies.get("baq_session") and url not in (
                "/api/v1/auth/login",
                "/api/v1/auth/register",
            ):
                headers = dict(kwargs.pop("headers", {}) or {})
                headers.setdefault("X-CSRF-Token", csrf_token(client))
                kwargs["headers"] = headers
            return __original(url, *args, **kwargs)

        setattr(client, method, wrapper)
