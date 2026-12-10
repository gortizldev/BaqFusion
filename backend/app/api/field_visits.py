"""Rutas operativas de BAQ Field (FIELD-001) en FastAPI."""

from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from ..dependencies import (
    OfficialActor,
    active_snapshot,
    operational_filters,
    require_field_permission,
)
from ..repositories.field_visits import FieldVisitStore
from ..repositories.snapshot import Snapshot
from ..schemas.field_visits import (
    AddObservationsRequest,
    CreateFieldVisitRequest,
    FinalizeFieldVisitRequest,
    InspectionPriority,
    UpdateFieldVisitRequest,
    VisitStatus,
)
from ..services import field_visits as service
from ..services.territory import Filters

QualityFilter = Literal[
    "reciente_sin_inspeccion",
    "estructura_incompleta",
    "discrepancia_geoespacial",
    "inspeccion_no_vigente",
]

Data = Annotated[Snapshot, Depends(active_snapshot)]
Operational = Annotated[Filters, Depends(operational_filters)]
ReadActor = Annotated[OfficialActor, Depends(require_field_permission("field_visits:read"))]
WriteActor = Annotated[OfficialActor, Depends(require_field_permission("field_visits:write"))]
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=100)]

router = APIRouter(prefix="/api/v1/visitas", tags=["BAQ Field"])


def get_field_store(request: Request) -> FieldVisitStore:
    store = getattr(request.app.state, "field_store", None)
    if store is None:
        raise HTTPException(503, detail="El almacenamiento de visitas de campo no está inicializado.")
    return store


Store = Annotated[FieldVisitStore, Depends(get_field_store)]


@router.get("/indicadores")
def field_indicators(data: Data, store: Store, _actor: ReadActor):
    return service.get_indicators(data, store)


@router.get("/pendientes")
def field_pending_inbox(
    data: Data,
    store: Store,
    filters: Operational,
    _actor: ReadActor,
    prioridad: InspectionPriority | None = None,
    estado: VisitStatus | None = None,
    calidad_datos: QualityFilter | None = None,
    buscar: Annotated[str | None, Query(max_length=80)] = None,
    pagina: Page = 1,
    limite: Limit = 25,
):
    return service.list_pending_inbox(
        data,
        store,
        filters=filters,
        prioridad=prioridad,
        estado=estado,
        calidad_datos=calidad_datos,
        buscar=buscar,
        pagina=pagina,
        limite=limite,
    )


@router.get("")
def field_visits_list(
    data: Data,
    store: Store,
    _actor: ReadActor,
    id_inmueble: Annotated[str | None, Query(max_length=64)] = None,
    estado: VisitStatus | None = None,
    prioridad: InspectionPriority | None = None,
    pagina: Page = 1,
    limite: Limit = 25,
):
    return service.list_visits(
        data,
        store,
        property_id=id_inmueble,
        status=estado,
        prioridad=prioridad,
        pagina=pagina,
        limite=limite,
    )


@router.get("/{visit_id}")
def field_visit_detail(visit_id: str, data: Data, store: Store, _actor: ReadActor):
    return service.get_visit_detail(data, store, visit_id)


@router.post("", status_code=201)
def field_visit_create(
    body: CreateFieldVisitRequest,
    data: Data,
    store: Store,
    actor: WriteActor,
):
    return service.create_visit(data, store, body, actor_id=actor.actor_id)


@router.patch("/{visit_id}")
def field_visit_update(
    visit_id: str,
    body: UpdateFieldVisitRequest,
    data: Data,
    store: Store,
    actor: WriteActor,
):
    return service.update_visit(
        data,
        store,
        visit_id,
        body,
        actor_id=actor.actor_id,
        can_review="field_visits:review" in actor.permissions,
    )


@router.post("/{visit_id}/observaciones")
def field_visit_add_observations(
    visit_id: str,
    body: AddObservationsRequest,
    data: Data,
    store: Store,
    actor: WriteActor,
):
    return service.add_observations(data, store, visit_id, body, actor_id=actor.actor_id)


@router.post("/{visit_id}/finalizar")
def field_visit_finalize(
    visit_id: str,
    body: FinalizeFieldVisitRequest,
    data: Data,
    store: Store,
    actor: WriteActor,
):
    return service.finalize_visit(data, store, visit_id, body, actor_id=actor.actor_id)
