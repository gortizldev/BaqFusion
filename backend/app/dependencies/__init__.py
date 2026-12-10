from dataclasses import dataclass
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, HTTPException, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from ..repositories.snapshot import Snapshot
from ..schemas.twin import Threat
from ..services.territory import Filters

bearer = HTTPBearer(auto_error=False)
FIELD_DEFAULT_PERMISSIONS = frozenset(
    ("field_visits:read", "field_visits:write", "field_visits:review")
)


@dataclass(frozen=True)
class OfficialActor:
    actor_id: str
    permissions: frozenset[str]


def require_official(request: Request, credentials: Annotated[
    HTTPAuthorizationCredentials | None, Depends(bearer)
]) -> OfficialActor:
    expected = request.app.state.settings.token
    if (len(expected) < 32 or not credentials
            or not compare_digest(expected.encode(), credentials.credentials.encode())):
        raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})
    # Compatible placeholder until SEC-002 injects claims from verified session tokens.
    return OfficialActor(actor_id="funcionario-local", permissions=FIELD_DEFAULT_PERMISSIONS)


def require_field_permission(permission: str):
    def checker(actor: Annotated[OfficialActor, Depends(require_official)]) -> OfficialActor:
        if permission not in actor.permissions:
            raise HTTPException(403)
        return actor

    return checker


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
