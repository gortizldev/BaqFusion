from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, HTTPException, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from ..repositories.snapshot import Snapshot
from ..schemas.twin import Threat
from ..services.territory import Filters

bearer = HTTPBearer(auto_error=False)


def require_official(request: Request, credentials: Annotated[
    HTTPAuthorizationCredentials | None, Depends(bearer)
]) -> None:
    expected = request.app.state.settings.token
    if (len(expected) < 32 or not credentials
            or not compare_digest(expected.encode(), credentials.credentials.encode())):
        raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"})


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
