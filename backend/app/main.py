import json
import logging
from contextlib import asynccontextmanager
from time import perf_counter
from uuid import uuid4

import httpx

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from .api.alerts import alerts_router, citizen_router
from .api.field_visits import router as field_router
from .api.reports import router as reports_router
from .api.routes import operations, public
from .copilot.api import Runtime as CopilotRuntime, router as copilot_router
from .core.config import Settings
from .repositories.alerts import AlertsStore
from .repositories.field_visits import FieldVisitStore
from .repositories.snapshot import Snapshot
from .schemas.twin import Error
from .services.alerts_broker import AlertBroker
from .services.replay import ReplayData
from .core.identity import setup
from .core.identity import Session as IdentitySession, digest
from sqlalchemy import select
import time
from .api.auth import router as auth_router
from .api.admin import router as admin_router

log = logging.getLogger("uvicorn.error")
ERRORS = {
    401: ("no_autenticado", "Se requiere una credencial válida de funcionario."),
    403: ("no_autorizado", "No tienes permiso para realizar esta consulta."),
    404: ("no_encontrado", "El recurso solicitado no existe."),
    409: ("conflicto", "La acción no puede aplicarse al estado actual de la cuenta."),
    413: ("solicitud_demasiado_grande", "La solicitud excede el tamaño permitido."),
    422: ("solicitud_invalida", "Revisa los parámetros y la configuración solicitada."),
    429: ("datos_no_disponibles", "Hay simulaciones en curso. Intenta nuevamente."),
    503: ("datos_no_disponibles", "El snapshot territorial no está disponible."),
}


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = config
        app.state.db = setup(__import__('os').environ.get('BAQ_DATABASE_URL', 'sqlite:///./baq_identity.db'))
        app.state.field_store = FieldVisitStore(config.field_db)
        app.state.alerts_store = AlertsStore(config.alerts_db)
        app.state.alerts_broker = AlertBroker()
        app.state.snapshot = None
        try:
            app.state.snapshot = Snapshot.load(config)
        except (OSError, ValueError, KeyError, TypeError, ArithmeticError) as error:
            log.error(json.dumps(dict(evento="snapshot_rechazado", tipo=type(error).__name__)))
        app.state.replay = None
        if app.state.snapshot is not None:
            try:
                app.state.replay = ReplayData.load(config.data, app.state.snapshot)
            except (OSError, ValueError, KeyError, TypeError, ArithmeticError) as error:
                log.error(json.dumps(dict(evento="replay_rechazado", tipo=type(error).__name__)))
        async with httpx.AsyncClient(verify=True, trust_env=False, follow_redirects=False) as http:
            app.state.copilot = CopilotRuntime(http)
            yield
        app.state.replay = None
        app.state.snapshot = None

    app = FastAPI(title="BAQ Fusion API", version="1.0.0", lifespan=lifespan,
                  responses={status: {"model": Error} for status in ERRORS})
    app.add_middleware(CORSMiddleware, allow_origins=list(config.origins), allow_credentials=True,
                       allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                       allow_headers=["Authorization", "Content-Type", "X-CSRF-Token", "Last-Event-ID"],
                       expose_headers=["X-Request-ID", "Content-Disposition"])

    def error_response(request: Request, status: int, detail=None, headers=None):
        code, message = ERRORS.get(status, ("error_interno", "No se pudo completar la solicitud."))
        return JSONResponse(Error(codigo=code, mensaje=detail or message,
                                  id_solicitud=request.state.request_id).model_dump(), status, headers=headers)

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        started = perf_counter()
        request.state.request_id = uuid4().hex
        try:
            if request.method in {'POST','PUT','PATCH','DELETE'} and request.url.path != '/api/v1/auth/login' and request.url.path != '/api/v1/auth/register':
                raw=request.cookies.get('baq_session')
                if raw:
                    db=request.app.state.db()
                    try:
                        sess=db.scalar(select(IdentitySession).where(IdentitySession.token_hash==digest(raw),IdentitySession.revoked.is_(False),IdentitySession.expires>int(time.time())))
                        csrf=request.headers.get('X-CSRF-Token')
                        if not sess:
                            return error_response(request,401)
                        if not csrf or digest(csrf)!=sess.csrf_hash:
                            return error_response(request,403)
                    finally: db.close()
            response = await call_next(request)
        except Exception as error:
            log.error(json.dumps(dict(evento="error_solicitud", id_solicitud=request.state.request_id,
                                      tipo=type(error).__name__)))
            response = error_response(request, 500)
        response.headers["X-Request-ID"] = request.state.request_id
        if (request.headers.get("authorization") or request.cookies.get("baq_session")
                or request.url.path.startswith("/api/v1/auth/")):
            response.headers["Cache-Control"] = "no-store"
        log.info(json.dumps(dict(evento="solicitud", id_solicitud=request.state.request_id,
                                 metodo=request.method, estado=response.status_code,
                                 duracion_ms=round((perf_counter() - started) * 1000, 2))))
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, _error: RequestValidationError):
        return error_response(request, 422)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, error: HTTPException):
        detail = error.detail if error.status_code in (409, 422, 503) and error.detail not in ("Unprocessable Entity", "Service Unavailable") else None
        return error_response(request, error.status_code, detail, error.headers)

    @app.get("/health")
    def health():
        return {"estado": "ok"}

    @app.get("/ready")
    def readiness(request: Request):
        snapshot = request.app.state.snapshot
        if snapshot is None:
            raise HTTPException(503)
        return {"estado": "listo", "snapshot": snapshot.provider.snapshot}

    app.include_router(public)
    app.include_router(operations)
    app.include_router(auth_router)
    app.include_router(admin_router)
    app.include_router(field_router)
    app.include_router(alerts_router)
    app.include_router(citizen_router)
    app.include_router(copilot_router)
    app.include_router(reports_router)
    return app


app = create_app()
