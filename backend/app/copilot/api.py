import asyncio
from contextlib import suppress
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from ..core.identity import require_permission
from ..schemas.twin import Error
from . import service
from .models import ChatInput, ChatResult, Status
from .qvac import QvacClient, QvacConfig, QvacError
from .tools import Principal, Sources

MAX_BODY_BYTES = 40_000
MAX_ACTIVE_CHATS = 4


class BoundedRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def limited(request: Request):
            if request.method != "POST":
                return await handle(request)
            received = 0

            async def receive():
                nonlocal received
                message = await request.receive()
                received += len(message.get("body", b""))
                if received > MAX_BODY_BYTES:
                    raise HTTPException(413)
                return message

            return await handle(Request(request.scope, receive))

        return limited


def current_principal(request: Request,
                      _: Annotated[None, Depends(require_permission("copilot:use"))]) -> Principal:
    identity = request.state.identity
    role = "ciudadano" if "citizen" in identity["roles"] else "funcionario"
    return Principal(role, frozenset(identity["permissions"]))


def official_principal(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
    if principal.role != "funcionario" or "copilot:use" not in principal.permissions:
        raise HTTPException(403)
    return principal


router = APIRouter(prefix="/api/v1/copilot", tags=["BAQ Copilot"], route_class=BoundedRoute,
                   responses={code: {"model": Error} for code in (403, 413, 502, 504)})
Authorized = Annotated[Principal, Depends(official_principal)]


class Runtime:
    def __init__(self, http: httpx.AsyncClient):
        self.client = QvacClient(QvacConfig.from_env(), http)
        self.slots = asyncio.BoundedSemaphore(MAX_ACTIVE_CHATS)

    def status(self, request_id: str, snapshot: str | None) -> Status:
        config = self.client.config
        if not config.enabled:
            state, message = "deshabilitado", config.problem
        elif config.problem:
            state, message = "sin_configurar", config.problem
        elif not snapshot:
            state, message = "sin_snapshot", "El snapshot territorial no está disponible."
        elif self.client.reachable is None:
            state, message = "sin_verificar", "QVAC está configurado. Envía una consulta para comprobar la conexión."
        elif self.client.reachable:
            state, message = "disponible", "QVAC respondió correctamente a la última consulta al modelo."
        else:
            state, message = "no_disponible", "La última consulta a QVAC falló. Puedes reintentar."
        return Status(id_solicitud=request_id, estado=state, mensaje=message, snapshot=snapshot)


@router.get("/status", response_model=Status)
async def status(request: Request, _principal: Authorized):
    snapshot = request.app.state.snapshot
    return request.app.state.copilot.status(request.state.request_id, snapshot.provider.snapshot if snapshot else None)


async def wait_for_disconnect(request: Request):
    while (await request.receive())["type"] != "http.disconnect":
        pass


async def run_until_disconnect(request: Request, operation):
    work = asyncio.create_task(operation)
    disconnect = asyncio.create_task(wait_for_disconnect(request))
    try:
        done, _ = await asyncio.wait((work, disconnect), return_when=asyncio.FIRST_COMPLETED)
        if work in done:
            return work.result()
        disconnect.result()
        raise QvacError("solicitud_cancelada", "La consulta fue cancelada.", 499)
    finally:
        for task in (work, disconnect):
            if not task.done():
                task.cancel()
                with suppress(asyncio.CancelledError):
                    await task


@router.post("/chat", response_model=ChatResult)
async def chat(body: ChatInput, request: Request, principal: Authorized):
    state = request.app.state
    snapshot = state.snapshot
    runtime = state.copilot
    request_id = request.state.request_id
    try:
        if runtime.client.config.problem:
            raise QvacError("qvac_no_configurado", runtime.client.config.problem)
        if snapshot is None:
            raise QvacError("snapshot_no_disponible", "El snapshot territorial no está disponible.")
        if body.contexto.id_zona is not None and body.contexto.id_zona not in snapshot.provider.zones:
            raise HTTPException(422, "La zona de contexto no existe en el snapshot.")
        if runtime.slots.locked():
            raise QvacError("copilot_ocupado", "Hay consultas en curso. Intenta nuevamente en unos segundos.", 429)
        async with runtime.slots, asyncio.timeout(runtime.client.config.timeout):
            return await run_until_disconnect(request, service.chat(
                runtime.client, principal, Sources(snapshot, state.replay, state.settings), body, request_id,
            ))
    except TimeoutError:
        runtime.client.reachable = False
        error = QvacError("qvac_timeout", "La consulta excedió el tiempo disponible.", 504)
        return failure(error, request_id)
    except QvacError as error:
        return failure(error, request_id)


def failure(error: QvacError, request_id: str):
    return JSONResponse(Error(codigo=error.code, mensaje=str(error), id_solicitud=request_id).model_dump(),
                        status_code=error.status)
