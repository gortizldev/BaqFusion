"""Servicios operativos y ciudadanos de BAQ Citizen + BAQ Alerts."""

from __future__ import annotations

from collections import deque
from time import monotonic
from typing import Any

from fastapi import HTTPException

from ..core.config import Settings
from ..repositories.alerts import AlertsStore
from ..schemas.alerts import (
    DRILL_LABEL,
    CreateAlertRequest,
    SendAlertRequest,
    UpdateCitizenPreferencesRequest,
)
from .alerts_broker import AlertBroker

# Mapeo explícito entre las 5 localidades de Barranquilla y los nombres sintéticos de DATA-002.
LOCALITY_SNAPSHOT_MAP = {
    "Riomar": "Localidad Norte",
    "Norte-Centro Histórico": "Localidad Centro",
    "Suroriente": "Localidad Suroriente",
    "Suroccidente": "Localidad Suroccidente",
    "Metropolitana": "Localidad Occidente",
}

_SEND_TIMESTAMPS: deque[float] = deque()


def _enforce_rate_limit(limit_per_min: int) -> None:
    now = monotonic()
    while _SEND_TIMESTAMPS and (now - _SEND_TIMESTAMPS[0]) > 60.0:
        _SEND_TIMESTAMPS.popleft()
    if len(_SEND_TIMESTAMPS) >= limit_per_min:
        raise HTTPException(
            429,
            detail="Límite de frecuencia de envío alcanzado. Espera unos segundos.",
            headers={"Retry-After": "10"},
        )
    _SEND_TIMESTAMPS.append(now)


def sync_configured_recipients(store: AlertsStore, settings: Settings) -> list[dict[str, Any]]:
    default_localities = (
        "Riomar",
        "Riomar",
        "Suroriente",
        "Suroccidente",
        "Metropolitana",
    )
    for idx, (cid, _tok) in enumerate(settings.citizen_tokens):
        store.ensure_citizen_subscription(
            cid,
            display_label=f"Dispositivo {cid}",
            default_locality=default_localities[idx % len(default_localities)],
        )
    configured_ids = {cid for cid, _tok in settings.citizen_tokens}
    subs = store.list_subscriptions()
    if configured_ids:
        return [s for s in subs if s["citizen_id"] in configured_ids]
    return subs


def list_recipients(
    store: AlertsStore,
    broker: AlertBroker,
    settings: Settings,
) -> dict[str, Any]:
    subs = sync_configured_recipients(store, settings)
    counts = broker.active_counts()
    items = [
        {
            **sub,
            "conexiones_activas": counts.get(sub["citizen_id"], 0),
            "conectado_sse": counts.get(sub["citizen_id"], 0) > 0,
        }
        for sub in subs
    ]
    return {
        "items": items,
        "conexiones_activas_totales": broker.total_active_connections(),
    }


def list_operational_alerts(store: AlertsStore, broker: AlertBroker) -> dict[str, Any]:
    alerts = store.list_alerts()
    total_recibidas = sum(a["resumen_entregas"]["recibidas"] for a in alerts)
    total_leidas = sum(a["resumen_entregas"]["leidas"] for a in alerts)
    total_entregas = sum(a["resumen_entregas"]["total"] for a in alerts)
    return {
        "items": alerts,
        "resumen": {
            "total_alertas": len(alerts),
            "total_entregas": total_entregas,
            "recepciones_confirmadas": total_recibidas,
            "lecturas_confirmadas": total_leidas,
            "conexiones_activas": broker.total_active_connections(),
        },
        "etiqueta_simulacro_obligatoria": DRILL_LABEL,
    }


def get_operational_alert(store: AlertsStore, alert_id: str) -> dict[str, Any]:
    alert = store.get_alert(alert_id)
    if alert is None:
        raise HTTPException(404, detail="La alerta solicitada no existe.")
    return {"alerta": alert}


def _resolve_eligible_recipients(
    store: AlertsStore,
    settings: Settings,
    *,
    locality: str,
    requested_ids: list[str],
) -> list[str]:
    subs = sync_configured_recipients(store, settings)
    requested_set = set(requested_ids) if requested_ids else None
    eligible: list[str] = []
    for sub in subs:
        if not sub["consent_enabled"] or sub["session_revoked"]:
            continue
        if requested_set is not None and sub["citizen_id"] not in requested_set:
            continue
        if locality != "Todas" and sub["locality"] != locality:
            continue
        eligible.append(sub["citizen_id"])
    return eligible


async def create_and_maybe_send_alert(
    store: AlertsStore,
    broker: AlertBroker,
    settings: Settings,
    body: CreateAlertRequest,
    *,
    actor_id: str,
) -> dict[str, Any]:
    alert = store.create_alert(
        title=body.title,
        message=body.message,
        level=body.level,
        locality=body.locality,
        zone_id=body.zone_id.strip() if body.zone_id else None,
        drill_label=DRILL_LABEL,
        source_context=body.source_context.model_dump(),
        created_by=actor_id,
    )

    if not body.confirmar_envio:
        return {"alerta": alert, "enviadas": 0}

    _enforce_rate_limit(settings.alerts_rate_limit_per_min)
    recipients = _resolve_eligible_recipients(
        store,
        settings,
        locality=body.locality,
        requested_ids=body.recipient_ids,
    )
    if not recipients:
        raise HTTPException(
            422,
            detail="No hay destinatarios autorizados con consentimiento activo para esa localidad.",
        )

    sent_alert, created_deliveries = store.send_alert(
        alert["id"],
        recipient_ids=recipients,
        actor_id=actor_id,
    )
    for d in created_deliveries:
        await broker.publish_to_citizen(
            d["citizen_id"],
            {
                "delivery_id": d["delivery_id"],
                "delivery_status": "pendiente",
                "delivery_created_at": d["created_at"],
                "received_at": None,
                "read_at": None,
                "alert": {k: v for k, v in sent_alert.items() if k not in ("entregas", "eventos", "resumen_entregas")},
            },
        )
    return {"alerta": sent_alert, "enviadas": len(created_deliveries)}


async def send_existing_alert(
    store: AlertsStore,
    broker: AlertBroker,
    settings: Settings,
    alert_id: str,
    body: SendAlertRequest,
    *,
    actor_id: str,
) -> dict[str, Any]:
    if not body.confirmar_envio:
        raise HTTPException(422, detail="Debe confirmar explícitamente el envío del simulacro.")
    alert = store.get_alert(alert_id)
    if alert is None:
        raise HTTPException(404, detail="La alerta solicitada no existe.")

    _enforce_rate_limit(settings.alerts_rate_limit_per_min)
    recipients = _resolve_eligible_recipients(
        store,
        settings,
        locality=alert["locality"],
        requested_ids=body.recipient_ids,
    )
    if not recipients:
        raise HTTPException(
            422,
            detail="No hay destinatarios autorizados con consentimiento activo para esa localidad.",
        )

    sent_alert, created_deliveries = store.send_alert(
        alert_id,
        recipient_ids=recipients,
        actor_id=actor_id,
    )
    for d in created_deliveries:
        await broker.publish_to_citizen(
            d["citizen_id"],
            {
                "delivery_id": d["delivery_id"],
                "delivery_status": "pendiente",
                "delivery_created_at": d["created_at"],
                "received_at": None,
                "read_at": None,
                "alert": {k: v for k, v in sent_alert.items() if k not in ("entregas", "eventos", "resumen_entregas")},
            },
        )
    return {"alerta": sent_alert, "enviadas": len(created_deliveries)}


def revoke_citizen_session(
    store: AlertsStore,
    broker: AlertBroker,
    citizen_id: str,
) -> dict[str, Any]:
    updated = store.set_session_revoked(citizen_id, True)
    if updated is None:
        raise HTTPException(404, detail="La suscripción ciudadana solicitada no existe.")
    broker.revoke_citizen_streams(citizen_id)
    return {"destinatario": updated, "sesiones_cerradas": True}


def get_citizen_profile(store: AlertsStore, citizen_id: str, display_label: str) -> dict[str, Any]:
    sub = store.ensure_citizen_subscription(citizen_id, display_label=display_label)
    return {
        "perfil": sub,
        "localidad_snapshot": LOCALITY_SNAPSHOT_MAP.get(sub["locality"], sub["locality"]),
    }


def update_citizen_preferences(
    store: AlertsStore,
    citizen_id: str,
    display_label: str,
    body: UpdateCitizenPreferencesRequest,
) -> dict[str, Any]:
    updated = store.update_preferences(
        citizen_id,
        display_label=display_label,
        locality=body.locality,
        zone_id=body.zone_id.strip() if body.zone_id else None,
        clear_zone=body.clear_zone,
        consent_enabled=body.consent_enabled,
    )
    return {
        "perfil": updated,
        "localidad_snapshot": LOCALITY_SNAPSHOT_MAP.get(updated["locality"], updated["locality"]),
    }


def list_citizen_alerts(store: AlertsStore, citizen_id: str) -> dict[str, Any]:
    deliveries = store.list_citizen_deliveries(citizen_id)
    unread = sum(1 for d in deliveries if d["delivery_status"] != "leida")
    return {
        "items": deliveries,
        "no_leidas": unread,
        "etiqueta_simulacro_obligatoria": DRILL_LABEL,
    }


def confirm_citizen_received(store: AlertsStore, *, alert_id: str, citizen_id: str) -> dict[str, Any]:
    updated = store.mark_delivery_received(alert_id=alert_id, citizen_id=citizen_id)
    if updated is None:
        raise HTTPException(404, detail="Entrega no encontrada para este destinatario autorizado.")
    return {"entrega": updated}


def confirm_citizen_read(store: AlertsStore, *, alert_id: str, citizen_id: str) -> dict[str, Any]:
    updated = store.mark_delivery_read(alert_id=alert_id, citizen_id=citizen_id)
    if updated is None:
        raise HTTPException(404, detail="Entrega no encontrada para este destinatario autorizado.")
    return {"entrega": updated}
