"""Rutas REST y SSE para BAQ Alerts (operativo) y BAQ Citizen (portal ciudadano)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import StreamingResponse

from ..core.config import Settings
from ..core.identity import User, revoke_user_sessions, session_active
from ..dependencies import (
    CitizenActor,
    OfficialActor,
    require_alert_permission,
    require_citizen,
)
from ..repositories.alerts import AlertsStore
from ..schemas.alerts import (
    CreateAlertRequest,
    SendAlertRequest,
    UpdateCitizenPreferencesRequest,
)
from ..services import alerts as service
from ..services.alerts_broker import AlertBroker

alerts_router = APIRouter(prefix="/api/v1/alertas", tags=["BAQ Alerts"])
citizen_router = APIRouter(prefix="/api/v1/ciudadano", tags=["BAQ Citizen"])


def get_alerts_store(request: Request) -> AlertsStore:
    store = getattr(request.app.state, "alerts_store", None)
    if store is None:
        raise HTTPException(503, detail="El almacenamiento de alertas no está inicializado.")
    return store


def get_alerts_broker(request: Request) -> AlertBroker:
    broker = getattr(request.app.state, "alerts_broker", None)
    if broker is None:
        raise HTTPException(503, detail="El broker de eventos SSE no está inicializado.")
    return broker


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


Store = Annotated[AlertsStore, Depends(get_alerts_store)]
Broker = Annotated[AlertBroker, Depends(get_alerts_broker)]
AppSettings = Annotated[Settings, Depends(get_settings)]

ReadAlerts = Annotated[OfficialActor, Depends(require_alert_permission("alerts:read"))]
CreateAlerts = Annotated[OfficialActor, Depends(require_alert_permission("alerts:create"))]
SendAlerts = Annotated[OfficialActor, Depends(require_alert_permission("alerts:send"))]
ManageAlerts = Annotated[OfficialActor, Depends(require_alert_permission("alerts:manage"))]
Citizen = Annotated[CitizenActor, Depends(require_citizen)]


@alerts_router.get("")
def list_alerts(store: Store, broker: Broker, _actor: ReadAlerts):
    return service.list_operational_alerts(store, broker)


@alerts_router.get("/destinatarios")
def list_recipients(store: Store, broker: Broker, _actor: ReadAlerts):
    return service.list_recipients(store, broker)


@alerts_router.get("/{alert_id}")
def get_alert_detail(alert_id: str, store: Store, _actor: ReadAlerts):
    return service.get_operational_alert(store, alert_id)


@alerts_router.post("", status_code=201)
async def create_alert(
    body: CreateAlertRequest,
    store: Store,
    broker: Broker,
    settings: AppSettings,
    actor: CreateAlerts,
):
    if body.confirmar_envio and "alerts:send" not in actor.permissions:
        raise HTTPException(403)
    return await service.create_and_maybe_send_alert(
        store,
        broker,
        settings,
        body,
        actor_id=actor.actor_id,
    )


@alerts_router.post("/{alert_id}/enviar")
async def send_alert(
    alert_id: str,
    body: SendAlertRequest,
    store: Store,
    broker: Broker,
    settings: AppSettings,
    actor: SendAlerts,
):
    return await service.send_existing_alert(
        store,
        broker,
        settings,
        alert_id,
        body,
        actor_id=actor.actor_id,
    )


@alerts_router.post("/sesiones/{citizen_id}/revocar")
async def revoke_citizen(
    citizen_id: str,
    request: Request,
    store: Store,
    broker: Broker,
    _actor: ManageAlerts,
):
    result = service.revoke_citizen_session(store, broker, citizen_id)
    prefix, _, user_id = citizen_id.partition(":")
    if prefix == "user" and user_id.isdecimal():
        with request.app.state.db() as db:
            user = db.get(User, int(user_id))
            if user and any(role.name == "citizen" for role in user.roles):
                revoke_user_sessions(db, user.id)
                db.commit()
    return result


@citizen_router.get("/perfil")
def citizen_profile(store: Store, citizen: Citizen):
    return service.get_citizen_profile(store, citizen.citizen_id, citizen.display_label)


@citizen_router.patch("/preferencias")
def citizen_preferences(
    body: UpdateCitizenPreferencesRequest,
    store: Store,
    citizen: Citizen,
):
    return service.update_citizen_preferences(
        store,
        citizen.citizen_id,
        citizen.display_label,
        body,
    )


@citizen_router.get("/alertas")
def citizen_alerts(store: Store, citizen: Citizen):
    return service.list_citizen_alerts(store, citizen.citizen_id)


@citizen_router.get("/alertas/stream")
async def citizen_alerts_stream(
    request: Request,
    store: Store,
    broker: Broker,
    citizen: Citizen,
    last_event_id: Annotated[str | None, Header(alias="Last-Event-ID")] = None,
):
    store.ensure_citizen_subscription(citizen.citizen_id, display_label=citizen.display_label)
    pending = [
        d
        for d in store.list_citizen_deliveries(citizen.citizen_id)
        if d["delivery_status"] == "pendiente"
    ]
    return StreamingResponse(
        broker.stream_citizen(
            citizen.citizen_id,
            pending_deliveries=pending,
            last_event_id=last_event_id,
            is_revoked_fn=lambda: store.is_session_revoked(citizen.citizen_id) or not session_active(request),
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@citizen_router.post("/alertas/{alert_id}/recibir")
def citizen_confirm_received(alert_id: str, store: Store, citizen: Citizen):
    return service.confirm_citizen_received(
        store,
        alert_id=alert_id,
        citizen_id=citizen.citizen_id,
    )


@citizen_router.post("/alertas/{alert_id}/leer")
def citizen_confirm_read(alert_id: str, store: Store, citizen: Citizen):
    return service.confirm_citizen_read(
        store,
        alert_id=alert_id,
        citizen_id=citizen.citizen_id,
    )
