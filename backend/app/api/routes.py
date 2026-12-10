from datetime import date
from threading import BoundedSemaphore
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse

from ..dependencies import active_snapshot, operational_filters, require_official, territorial_filters
from ..core.identity import require_permission
from ..repositories.snapshot import Snapshot
from ..schemas.ml_lab import MLReport
from ..schemas.twin import DynamicResult, DynamicSimulation, LegacyResult, LegacySimulation, OptimizeRequest, StrategyResolution, TwinCatalogResult
from ..services import ml_lab, optimization, replay, territory, twin
from ..services.territory import Filters

operations = APIRouter(prefix="/api/v1", dependencies=[Depends(require_official)])
public = APIRouter(prefix="/api/v1/public")
Data = Annotated[Snapshot, Depends(active_snapshot)]
Territorial = Annotated[Filters, Depends(territorial_filters)]
Operational = Annotated[Filters, Depends(operational_filters)]
Page = Annotated[int, Query(ge=1)]
Limit = Annotated[int, Query(ge=1, le=100)]
Level = Literal["bajo", "moderado", "alto", "critico"]
State = Literal["evaluable", "no_evaluable", "pendiente"]
simulation_slots = BoundedSemaphore(2)
optimizer_slot = BoundedSemaphore(1)


class GeoJSONResponse(JSONResponse):
    media_type = "application/geo+json"


@public.get("/indicadores", operation_id="consultarIndicadoresPublicos")
def public_indicators(data: Data, filters: Territorial, pagina: Page = 1, limite: Limit = 25):
    return territory.page(territory.indicators(data, filters, public=True), data, pagina, limite, public=True)


@public.get("/zonas", response_class=GeoJSONResponse)
def public_zones(data: Data, filters: Territorial):
    return territory.zones(data, filters, public=True)


@operations.get("/zonas", response_class=GeoJSONResponse, dependencies=[Depends(require_permission('territory:read'))])
def zones(data: Data, filters: Operational):
    return territory.zones(data, filters, public=False)


@operations.get("/indicadores", dependencies=[Depends(require_permission('territory:read'))])
def indicators(data: Data, filters: Operational, pagina: Page = 1, limite: Limit = 25,
               incluir_resumen: bool = False):
    ranked = territory.ranking(data, filters)
    result = territory.page(territory.indicators(data, filters, public=False, ranked=ranked), data, pagina, limite)
    if incluir_resumen:
        result["resumen"] = territory.summary(data, ranked)
    return result


@operations.get("/riesgos", dependencies=[Depends(require_permission('risk:read'))])
def risks(data: Data, filters: Operational, nivel: Level | None = None, estado_evaluacion: State | None = None,
          pagina: Page = 1, limite: Limit = 25):
    return territory.page(territory.ranking(data, filters, nivel, estado_evaluacion), data, pagina, limite)


@operations.get("/inmuebles", dependencies=[Depends(require_permission('properties:read'))])
def properties(data: Data, filters: Operational, pagina: Page = 1, limite: Limit = 25,
               incluir_evaluaciones: bool = False):
    ranked = territory.ranking(data, filters)
    identifiers = list(dict.fromkeys(row["evaluacion"]["id_inmueble"] for row in ranked))
    result = territory.page(identifiers, data, pagina, limite)
    result["items"] = [territory.property_dto(data, key) for key in result["items"]]
    if incluir_evaluaciones:
        for item in result["items"]:
            key = item["id_inmueble"]
            item["evaluaciones"] = [data.twin.baseline[key, threat]
                                    for threat in data.twin.threats_by_property[key]]
    return result


@operations.get("/inmuebles/{id}", dependencies=[Depends(require_permission('properties:read'))])
def property_detail(id: str, data: Data):
    if id not in data.provider.properties:
        raise HTTPException(404)
    return dict(inmueble=territory.property_dto(data, id),
                evaluaciones=[data.twin.baseline[id, threat] for threat in data.twin.threats_by_property[id]],
                meta=data.meta)


@operations.get("/plan", dependencies=[Depends(require_permission('plans:read'))])
def plans(data: Data, filters: Territorial, pagina: Page = 1, limite: Limit = 25,
          incluir_detalle: bool = False):
    return territory.plans(data, filters, pagina, limite, details=incluir_detalle)


@operations.get("/simular/catalogo", response_model=TwinCatalogResult, dependencies=[Depends(require_permission('plans:read'))])
def simulation_catalog(data: Data):
    return twin.catalog(data, territory.zones(data, Filters(), public=True))


@operations.post("/simular/previsualizar", response_model=StrategyResolution, dependencies=[Depends(require_permission('simulation:execute'))])
def preview_simulation(body: DynamicSimulation, data: Data):
    try:
        return twin.simulate(data, body, preview_only=True)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None


@operations.post("/simular", response_model=DynamicResult | LegacyResult, dependencies=[Depends(require_permission('simulation:execute'))])
def simulate(body: DynamicSimulation | LegacySimulation, data: Data):
    if not simulation_slots.acquire(blocking=False):
        raise HTTPException(429, headers={"Retry-After": "1"})
    try:
        return twin.simulate(data, body)
    except ValueError:
        raise HTTPException(422, "La selección, el ámbito o las precondiciones de las medidas son incompatibles.") from None
    finally:
        simulation_slots.release()


def replay_data(request: Request) -> replay.ReplayData:
    data = request.app.state.replay
    if data is None:
        raise HTTPException(503)
    return data


Replay = Annotated[replay.ReplayData, Depends(replay_data)]


@operations.get("/historico", dependencies=[Depends(require_permission('history:read'))])
def history(data: Data, source: Replay, filters: Operational, desde: date | None = None,
            hasta: date | None = None, pagina: Page = 1, limite: Limit = 25):
    if desde and hasta and desde > hasta:
        raise HTTPException(422)
    return replay.history(data, source, filters, desde, hasta, pagina, limite)


@operations.get("/monitoreo", dependencies=[Depends(require_permission('monitoring:read'))])
def monitoring(data: Data, source: Replay, id_estacion: str | None = None,
               id_zona: str | None = None, desde: date | None = None, hasta: date | None = None,
               pagina: Page = 1, limite: Limit = 25, incluir_replay: bool = False,
               incluir_fotogramas: Annotated[bool, Query(description=(
                   "Incluye la proyección RAIN-001 del intervalo completo, independiente de la "
                   "página de observaciones. El lote cubre septiembre de 2026."
               ))] = False):
    if desde and hasta and desde > hasta:
        raise HTTPException(422)
    try:
        return replay.monitoring(data, source, id_estacion, id_zona, desde, hasta, pagina, limite, incluir_replay, incluir_fotogramas)
    except LookupError:
        raise HTTPException(404) from None


@operations.post("/optimizar", dependencies=[Depends(require_permission('optimization:execute'))])
def optimize(body: OptimizeRequest, data: Data, incluir_detalle: bool = False):
    if not optimizer_slot.acquire(blocking=False):
        raise HTTPException(429, headers={"Retry-After": "1"})
    try:
        return optimization.optimize(data, body, incluir_detalle)
    except optimization.SolverUnavailable as error:
        message = f"El solucionador no entregó un resultado representable ({error})."
        raise HTTPException(503, message) from None
    except ValueError:
        raise HTTPException(422, "El plan, presupuesto o versión de optimización son incompatibles.") from None
    finally:
        optimizer_slot.release()


@operations.get("/laboratorio-ml", response_model=MLReport, dependencies=[Depends(require_permission('ml_lab:read'))])
def ml_lab_report(request: Request):
    try:
        return ml_lab.load(request.app.state.settings)
    except ml_lab.Unavailable:
        raise HTTPException(503, "El informe experimental ML-001 no está disponible.") from None


@operations.get("/laboratorio-ml/graficas/{plot_id}", response_class=FileResponse, dependencies=[Depends(require_permission('ml_lab:read'))])
def ml_lab_plot(plot_id: str, request: Request):
    try:
        path = ml_lab.plot_path(request.app.state.settings, plot_id)
    except ml_lab.Unavailable:
        raise HTTPException(404) from None
    return FileResponse(path, media_type="image/png", headers={"Cache-Control": "private, max-age=300"})
