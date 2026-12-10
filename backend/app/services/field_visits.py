"""Lógica operativa de BAQ Field (FIELD-001), desacoplada del snapshot oficial."""

from __future__ import annotations

from collections import Counter
from typing import Any

from fastapi import HTTPException

from intelligence.risk_engine.inspection import quality_dto

from ..repositories.field_visits import FieldVisitStore
from ..repositories.snapshot import Snapshot
from ..schemas.field_visits import (
    AddObservationsRequest,
    CreateFieldVisitRequest,
    FinalizeFieldVisitRequest,
    ObservationFieldName,
    UpdateFieldVisitRequest,
)
from .territory import Filters, metadata, page

PRIORITY_ORDER = {"urgente": 0, "alta": 1, "media": 2, "baja": 3}

REASON_LABELS = {
    "construcción_reciente_sin_inspección": "Construcción reciente sin inspección válida",
    "inspección_inválida": "Registro de inspección inválido",
    "inspección_vencida": "Inspección vencida según vigencia del lote",
    "sin_inspección_previa": "Sin fecha de inspección registrada",
    "estructura_incompleta": "Información estructural incompleta",
    "coordenadas_atípicas": "Coordenadas fuera de patrón esperado",
    "múltiples_zonas_coincidentes": "Coincidencia espacial con múltiples zonas",
    "nivel_declarado_sin_coincidencia": "Discrepancia entre nivel declarado y capa",
    "temporalidad_inconsistente": "Inconsistencia cronológica entre eventos",
    "sin_coincidencia_espacial": "Sin coincidencia espacial con polígono de amenaza",
    "solo_otras_zonas": "Ubicado espacialmente en zona distinta a la declarada",
}

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pendiente": {"programada", "cancelada"},
    "programada": {"programada", "pendiente_revision", "realizada", "cancelada"},
    "pendiente_revision": {"revisada"},
    "realizada": {"pendiente_revision", "revisada"},
    "revisada": set(),
    "cancelada": {"programada"},
}


def _human_reason(quality: dict[str, Any], q_dto: dict[str, Any]) -> str:
    motivos = quality.get("motivos") or []
    parts = [REASON_LABELS.get(code, code.replace("_", " ")) for code in motivos[:3]]
    if not parts:
        if q_dto.get("reciente_pendiente_inspeccion"):
            parts.append("Construcción reciente sin inspección válida")
        elif q_dto.get("estado_inspeccion") != "vigente":
            parts.append(f"Estado de inspección: {q_dto.get('estado_inspeccion')}")
        else:
            parts.append("Verificación territorial programada")
    return " · ".join(parts)


def _highest_risk_for_property(snapshot: Snapshot, property_id: str) -> tuple[str | None, float | None, str]:
    rank_weight = {"critico": 4, "alto": 3, "moderado": 2, "bajo": 1}
    best_level: str | None = None
    best_score: float | None = None
    best_state = "no_evaluable"
    threats = snapshot.twin.threats_by_property.get(property_id, ())
    for threat in threats:
        eval_row = snapshot.twin.baseline.get((property_id, threat))
        if not eval_row:
            continue
        state = eval_row.get("estado_evaluacion") or "no_evaluable"
        level = eval_row.get("nivel")
        score = eval_row.get("puntaje")
        if state == "evaluable" and level is not None:
            current_w = rank_weight.get(best_level or "", 0)
            cand_w = rank_weight.get(level, 0)
            if best_state != "evaluable" or cand_w > current_w or (
                cand_w == current_w and (score or -1) > (best_score or -1)
            ):
                best_level = level
                best_score = score
                best_state = "evaluable"
        elif best_state != "evaluable" and state == "pendiente":
            best_state = "pendiente"
    return best_level, best_score, best_state


def _snapshot_previous_value(prop: dict[str, Any], field_name: ObservationFieldName) -> str | None:
    if field_name == "material_predominante":
        return prop.get("material_predominante")
    if field_name == "estado_estructural":
        return prop.get("estado_estructural")
    if field_name == "tiene_alcantarillado":
        val = prop.get("tiene_alcantarillado")
        if val is True:
            return "si"
        if val is False:
            return "no"
        return None
    if field_name == "tiene_muro_contencion":
        val = prop.get("tiene_muro_contencion")
        if val is True:
            return "si"
        if val is False:
            return "no"
        return None
    if field_name == "estado_fisico_observado":
        return prop.get("estado_estructural")
    return None


def _matches_quality_filter(quality_dto: dict[str, Any], quality_filter: str | None) -> bool:
    if not quality_filter:
        return True
    if quality_filter == "reciente_sin_inspeccion":
        return bool(quality_dto.get("reciente_pendiente_inspeccion"))
    if quality_filter == "estructura_incompleta":
        return quality_dto.get("estado_estructural_datos") != "completa"
    if quality_filter == "discrepancia_geoespacial":
        return quality_dto.get("estado_geoespacial") != "zona_declarada_confirmada"
    if quality_filter == "inspeccion_no_vigente":
        return quality_dto.get("estado_inspeccion") != "vigente"
    return True


def _build_inbox_row(
    snapshot: Snapshot,
    property_id: str,
    latest_visit: dict[str, Any] | None,
) -> dict[str, Any]:
    prop = snapshot.provider.properties[property_id]
    quality_raw = snapshot.provider.quality[property_id]
    q_dto = quality_dto(quality_raw)
    risk_level, risk_score, risk_state = _highest_risk_for_property(snapshot, property_id)
    threats = list(snapshot.twin.threats_by_property.get(property_id, (prop["tipo_amenaza"],)))

    return {
        "id_inmueble": property_id,
        "barrio": prop["barrio"],
        "localidad": prop["localidad"],
        "id_zona": prop["id_zona"],
        "amenazas": threats,
        "tipo_amenaza_principal": prop["tipo_amenaza"],
        "prioridad_inspeccion": q_dto["prioridad_inspeccion"] or "baja",
        "motivo_inspeccion": _human_reason(quality_raw, q_dto),
        "motivos_codigo": list(quality_raw.get("motivos") or []),
        "nivel_riesgo": risk_level,
        "puntaje_riesgo": risk_score,
        "estado_evaluacion_riesgo": risk_state,
        "ultima_visita_conocida": prop.get("fecha_ultima_visita"),
        "estado_gestion": latest_visit["status"] if latest_visit else "pendiente",
        "visita_id": latest_visit["id"] if latest_visit else None,
        "fecha_programada": latest_visit["scheduled_at"] if latest_visit else None,
        "fecha_realizada": latest_visit["visited_at"] if latest_visit else None,
        "calidad": q_dto,
    }


def _enrich_visit(snapshot: Snapshot, visit: dict[str, Any]) -> dict[str, Any]:
    prop = snapshot.provider.properties.get(visit["property_id"])
    q_dto = (
        quality_dto(snapshot.provider.quality[visit["property_id"]])
        if visit["property_id"] in snapshot.provider.quality
        else None
    )
    risk_level, risk_score, risk_state = (
        _highest_risk_for_property(snapshot, visit["property_id"])
        if prop is not None
        else (None, None, "no_evaluable")
    )
    return {
        **visit,
        "inmueble": {
            "id_inmueble": visit["property_id"],
            "barrio": prop["barrio"] if prop else None,
            "localidad": prop["localidad"] if prop else None,
            "id_zona": prop["id_zona"] if prop else None,
            "tipo_amenaza": prop["tipo_amenaza"] if prop else None,
            "uso": prop.get("uso") if prop else None,
            "material_predominante": prop.get("material_predominante") if prop else None,
            "estado_estructural": prop.get("estado_estructural") if prop else None,
            "tiene_alcantarillado": prop.get("tiene_alcantarillado") if prop else None,
            "tiene_muro_contencion": prop.get("tiene_muro_contencion") if prop else None,
            "ultima_visita_conocida": prop.get("fecha_ultima_visita") if prop else None,
            "nivel_riesgo": risk_level,
            "puntaje_riesgo": risk_score,
            "estado_evaluacion_riesgo": risk_state,
            "calidad": q_dto,
        },
    }


def get_indicators(snapshot: Snapshot, store: FieldVisitStore) -> dict[str, Any]:
    latest_by_prop = store.latest_visits_by_property()
    all_visits = store.list_visits()

    priority_counts = Counter({"urgente": 0, "alta": 0, "media": 0, "baja": 0})
    status_counts = Counter(
        {
            "pendiente": 0,
            "programada": 0,
            "realizada": 0,
            "pendiente_revision": 0,
            "revisada": 0,
            "cancelada": 0,
        }
    )
    recientes_sin_inspeccion = 0
    datos_estructurales_incompletos = 0
    discrepancias_geoespaciales = 0
    urgentes_riesgo_bajo = 0

    for pid in snapshot.provider.properties:
        q_dto = quality_dto(snapshot.provider.quality[pid])
        priority = q_dto["prioridad_inspeccion"] or "baja"
        priority_counts[priority] += 1

        if q_dto.get("reciente_pendiente_inspeccion"):
            recientes_sin_inspeccion += 1
        if q_dto.get("estado_estructural_datos") != "completa":
            datos_estructurales_incompletos += 1
        if q_dto.get("estado_geoespacial") != "zona_declarada_confirmada":
            discrepancias_geoespaciales += 1

        risk_level, _, risk_state = _highest_risk_for_property(snapshot, pid)
        if priority == "urgente" and (risk_level == "bajo" or risk_state != "evaluable"):
            urgentes_riesgo_bajo += 1

        latest = latest_by_prop.get(pid)
        current_status = latest["status"] if latest else "pendiente"
        status_counts[current_status] += 1

    total_properties = len(snapshot.provider.properties)
    pending_inbox = status_counts["pendiente"] + status_counts["cancelada"]

    return {
        "meta": metadata(snapshot, public=False),
        "snapshot_id": snapshot.provider.snapshot,
        "resumen": {
            "total_inmuebles": total_properties,
            "inmuebles_pendientes": pending_inbox,
            "visitas_programadas": status_counts["programada"],
            "visitas_realizadas": status_counts["realizada"] + status_counts["revisada"],
            "visitas_pendientes_revision": status_counts["pendiente_revision"],
            "visitas_revisadas": status_counts["revisada"],
            "visitas_canceladas": status_counts["cancelada"],
            "total_registros_visita": len(all_visits),
        },
        "prioridades": dict(priority_counts),
        "calidad_datos": {
            "recientes_sin_inspeccion": recientes_sin_inspeccion,
            "datos_estructurales_incompletos": datos_estructurales_incompletos,
            "discrepancias_geoespaciales": discrepancias_geoespaciales,
            "urgentes_con_riesgo_bajo_o_no_evaluable": urgentes_riesgo_bajo,
        },
    }


def list_pending_inbox(
    snapshot: Snapshot,
    store: FieldVisitStore,
    *,
    filters: Filters,
    prioridad: str | None = None,
    estado: str | None = None,
    calidad_datos: str | None = None,
    buscar: str | None = None,
    pagina: int = 1,
    limite: int = 25,
) -> dict[str, Any]:
    latest_by_prop = store.latest_visits_by_property()
    search_term = buscar.strip().lower() if buscar else None

    rows: list[dict[str, Any]] = []
    for pid, prop in snapshot.provider.properties.items():
        threats = snapshot.twin.threats_by_property.get(pid, (prop["tipo_amenaza"],))
        matches_threat = not filters.threats or any(t in filters.threats for t in threats)
        if not (
            filters.zone in (None, prop["id_zona"])
            and filters.locality in (None, prop["localidad"])
            and filters.neighborhood in (None, prop["barrio"])
            and matches_threat
        ):
            continue

        row = _build_inbox_row(snapshot, pid, latest_by_prop.get(pid))
        if prioridad and row["prioridad_inspeccion"] != prioridad:
            continue
        if estado and row["estado_gestion"] != estado:
            continue
        if not _matches_quality_filter(row["calidad"], calidad_datos):
            continue
        if search_term and search_term not in pid.lower() and search_term not in prop["barrio"].lower():
            continue
        rows.append(row)

    rows.sort(
        key=lambda item: (
            PRIORITY_ORDER.get(item["prioridad_inspeccion"], 99),
            item["id_inmueble"],
        )
    )
    return page(rows, snapshot, pagina, limite, public=False)


def list_visits(
    snapshot: Snapshot,
    store: FieldVisitStore,
    *,
    property_id: str | None = None,
    status: str | None = None,
    prioridad: str | None = None,
    pagina: int = 1,
    limite: int = 25,
) -> dict[str, Any]:
    visits = store.list_visits(property_id=property_id, status=status)
    if prioridad:
        visits = [v for v in visits if v["inspection_priority"] == prioridad]
    enriched = [_enrich_visit(snapshot, visit) for visit in visits]
    return page(enriched, snapshot, pagina, limite, public=False)


def get_visit_detail(snapshot: Snapshot, store: FieldVisitStore, visit_id: str) -> dict[str, Any]:
    visit = store.get_visit(visit_id)
    if visit is None:
        raise HTTPException(404, detail="La visita de campo solicitada no existe.")
    return {
        "visita": _enrich_visit(snapshot, visit),
        "meta": metadata(snapshot, public=False),
    }


def create_visit(
    snapshot: Snapshot,
    store: FieldVisitStore,
    body: CreateFieldVisitRequest,
    *,
    actor_id: str,
) -> dict[str, Any]:
    if body.property_id not in snapshot.provider.properties:
        raise HTTPException(404, detail="El inmueble especificado no existe en el snapshot.")

    active_statuses = {"pendiente", "programada", "pendiente_revision"}
    existing_active = [
        v
        for v in store.list_visits(property_id=body.property_id)
        if v["status"] in active_statuses
    ]
    if existing_active:
        raise HTTPException(
            422,
            detail="El inmueble ya tiene una visita activa o pendiente de revisión. Reprograma o finaliza la existente.",
        )

    quality_raw = snapshot.provider.quality[body.property_id]
    q_dto = quality_dto(quality_raw)
    priority = q_dto["prioridad_inspeccion"] or "baja"
    reason = _human_reason(quality_raw, q_dto)

    created = store.create_visit(
        property_id=body.property_id,
        scheduled_at=body.scheduled_at,
        status="programada",
        inspection_priority=priority,
        inspection_reason=reason,
        objective=body.objective.strip(),
        planning_notes=body.planning_notes.strip(),
        actor_id=actor_id,
        snapshot_id=snapshot.provider.snapshot,
    )
    return {
        "visita": _enrich_visit(snapshot, created),
        "meta": metadata(snapshot, public=False),
    }


def update_visit(
    snapshot: Snapshot,
    store: FieldVisitStore,
    visit_id: str,
    body: UpdateFieldVisitRequest,
    *,
    actor_id: str,
    can_review: bool,
) -> dict[str, Any]:
    current = store.get_visit(visit_id)
    if current is None:
        raise HTTPException(404, detail="La visita de campo solicitada no existe.")

    target_status = body.status or current["status"]
    if body.status is not None and body.status not in ALLOWED_TRANSITIONS[current["status"]]:
        raise HTTPException(
            422,
            detail=f"Transición de estado no permitida: {current['status']} -> {body.status}.",
        )

    if target_status == "cancelada" and not body.reason.strip():
        raise HTTPException(422, detail="Debe registrar un motivo al cancelar una visita.")

    if target_status == "revisada" and not can_review:
        raise HTTPException(403, detail="Se requiere permiso field_visits:review para aprobar la revisión.")

    if target_status == "cancelada":
        event_type = "cancelada"
    elif target_status == "revisada":
        event_type = "revisada"
    elif body.scheduled_at and body.scheduled_at != current["scheduled_at"]:
        event_type = "reprogramada"
    else:
        event_type = "actualizada"

    updated = store.update_visit(
        visit_id,
        status=target_status if body.status is not None else None,
        scheduled_at=body.scheduled_at,
        objective=body.objective.strip() if body.objective is not None else None,
        planning_notes=body.planning_notes.strip() if body.planning_notes is not None else None,
        event_type=event_type,
        actor_id=actor_id,
        reason=body.reason.strip() or (f"Nueva fecha: {body.scheduled_at}" if body.scheduled_at else event_type),
    )
    assert updated is not None
    return {
        "visita": _enrich_visit(snapshot, updated),
        "meta": metadata(snapshot, public=False),
    }


def add_observations(
    snapshot: Snapshot,
    store: FieldVisitStore,
    visit_id: str,
    body: AddObservationsRequest,
    *,
    actor_id: str,
) -> dict[str, Any]:
    current = store.get_visit(visit_id)
    if current is None:
        raise HTTPException(404, detail="La visita de campo solicitada no existe.")
    if current["status"] in {"cancelada", "revisada"}:
        raise HTTPException(
            422,
            detail=f"No es posible agregar observaciones a una visita en estado {current['status']}.",
        )

    prop = snapshot.provider.properties.get(current["property_id"], {})
    items = [
        {
            "field_name": obs.field_name,
            "previous_value": _snapshot_previous_value(prop, obs.field_name),
            "observed_value": obs.observed_value,
            "observation": obs.observation.strip(),
        }
        for obs in body.observations
    ]
    updated = store.add_observations(
        visit_id,
        items,
        actor_id=actor_id,
        reason=body.reason.strip(),
    )
    assert updated is not None
    return {
        "visita": _enrich_visit(snapshot, updated),
        "meta": metadata(snapshot, public=False),
    }


def finalize_visit(
    snapshot: Snapshot,
    store: FieldVisitStore,
    visit_id: str,
    body: FinalizeFieldVisitRequest,
    *,
    actor_id: str,
) -> dict[str, Any]:
    current = store.get_visit(visit_id)
    if current is None:
        raise HTTPException(404, detail="La visita de campo solicitada no existe.")
    if current["status"] not in {"programada", "pendiente"}:
        raise HTTPException(
            422,
            detail=f"Solo se pueden finalizar visitas pendientes o programadas (estado actual: {current['status']}).",
        )

    prop = snapshot.provider.properties.get(current["property_id"], {})
    if body.observations:
        items = [
            {
                "field_name": obs.field_name,
                "previous_value": _snapshot_previous_value(prop, obs.field_name),
                "observed_value": obs.observed_value,
                "observation": obs.observation.strip(),
            }
            for obs in body.observations
        ]
        store.add_observations(
            visit_id,
            items,
            actor_id=actor_id,
            reason="Observaciones capturadas al finalizar visita",
        )

    latest_state = store.get_visit(visit_id)
    has_observations = bool(latest_state and latest_state.get("observations"))
    # Toda nueva observación o solicitud especializada pasa a revisión técnica antes de alterar catálogos.
    final_status = (
        "pendiente_revision"
        if (body.needs_specialist_review or has_observations)
        else "realizada"
    )
    updated = store.update_visit(
        visit_id,
        status=final_status,
        visited_at=body.visited_at,
        technical_notes=body.technical_notes.strip(),
        recommendations=body.recommendations.strip(),
        needs_specialist_review=body.needs_specialist_review,
        hazard_signals=list(body.hazard_signals),
        event_type="finalizada",
        actor_id=actor_id,
        reason=(
            "Visita finalizada y enviada a revisión técnica"
            if final_status == "pendiente_revision"
            else "Visita finalizada sin cambios estructurales"
        ),
    )
    assert updated is not None
    return {
        "visita": _enrich_visit(snapshot, updated),
        "meta": metadata(snapshot, public=False),
    }
