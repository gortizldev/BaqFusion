from threading import BoundedSemaphore
from time import perf_counter
from uuid import uuid4

from intelligence.digital_twin.models import ScenarioContext
from intelligence.digital_twin.projection import project
from intelligence.digital_twin.sensitivity import benefit, evaluate_profiles

from ..repositories.snapshot import Snapshot
from ..schemas.twin import DynamicSimulation, LegacySimulation
from . import strategies


simulation_slots = BoundedSemaphore(2)

MEASURE_FIELDS = (
    "id_intervencion", "id_medida", "id_zona", "tipo_amenaza", "alcance", "estado",
    "incompatible_con", "inmuebles_objetivo", "informacion_para_ejecucion", "costo",
)


def catalog(snapshot: Snapshot, zones: dict) -> dict:
    twin = snapshot.twin
    comparisons = [
        dict(id_inmueble=identifier, tipo_amenaza=threat,
             id_zona=twin.provider.properties[identifier]["id_zona"],
             puntaje_antes=row["puntaje"], puntaje_despues=row["puntaje"],
             nivel_antes=row["nivel"], nivel_despues=row["nivel"],
             motivo_evaluacion=row["motivo_evaluacion"], componentes_modificados={},
             intervenciones=[], supuestos_aplicados=[])
        for (identifier, threat), row in twin.baseline.items()
    ]
    candidates = [
        {**{key: row[key] for key in MEASURE_FIELDS},
         "id_plan": twin.verified_plan["membership"][row["id_intervencion"]]["id_plan"]}
        for row in twin.verified_plan["candidates"].values()
        if row["inmuebles_objetivo"] and row["estado"] in {"aplicable", "requiere_revision_tecnica"}
    ]
    coordinates = {
        identifier: [row["longitud"], row["latitud"]]
        for identifier, row in twin.provider.properties.items()
        if row["longitud"] is not None and row["latitud"] is not None
    }
    return dict(snapshot=twin.provider.snapshot, cutoff=twin.provider.cutoff.isoformat(),
                baseline=comparisons, candidates=candidates, coordinates=coordinates, zones=zones,
                estrategias=strategies.catalog(twin))


def simulate(snapshot: Snapshot, request: LegacySimulation | DynamicSimulation, *, preview_only: bool = False) -> dict:
    started = perf_counter()
    twin = snapshot.twin
    picked = {}
    selected = tuple(request.ids_intervencion)
    if isinstance(request, DynamicSimulation) and request.ids_estrategia:
        selected, picked = strategies.resolve(twin, request)
    if len(selected) != len(set(selected)):
        raise ValueError("Las medidas deben ser únicas.")
    candidates = twin.verified_plan["candidates"]
    if any(key not in candidates for key in selected):
        raise ValueError("Medida desconocida.")
    rows = [candidates[key] for key in selected]
    if isinstance(request, LegacySimulation):
        if request.version_configuracion != twin.effect_version:
            raise ValueError("Versión de efectos incompatible.")
        plans, profile = (request.id_plan,), "intermedio"
    else:
        if request.snapshot != twin.provider.snapshot:
            raise ValueError("Snapshot incompatible.")
        if request.id_zona and request.id_zona not in twin.provider.zones:
            raise ValueError("Zona desconocida.")
        scoped = {threat for identifier, threat in twin.baseline
                  if request.id_zona in (None, twin.provider.properties[identifier]["id_zona"])}
        if set(request.amenazas) - scoped:
            raise ValueError("Amenaza fuera del ámbito.")
        if any(row["tipo_amenaza"] not in request.amenazas
               or request.id_zona not in (None, row["id_zona"]) for row in rows):
            raise ValueError("Medida fuera del ámbito.")
        plans = tuple(request.ids_plan) or tuple(sorted({
            twin.verified_plan["membership"][key]["id_plan"] for key in selected
        }))
        if any(plan not in twin.verified_plan["plans"] or request.id_zona not in (
            None, twin.verified_plan["plans"][plan]["id_zona"]
        ) for plan in plans):
            raise ValueError("Plan fuera del ámbito.")
        profile = request.perfil

    context = ScenarioContext(
        uuid4().hex, "Simulación territorial", "Ensayo hipotético de candidatas PLAN-001.",
        twin.provider.snapshot, snapshot.attempted_at, perfil=profile,
        aceptar_revision_condicionada=True,
        dependencias_hipoteticas=frozenset(dep for row in rows for dep in row["dependencias"]),
        reubicacion_realizada_hipoteticamente=any(row["id_medida"] == "reubicacion" for row in rows),
    )
    if isinstance(request, LegacySimulation):
        scenario = twin.simular(plans, selected, context)
        return project(scenario, snapshot.meta["fecha_corte"])["arch001"]
    resolution = None
    strict_review = bool(picked) or "aceptar_validacion_condicionada" in request.model_fields_set
    if strict_review or preview_only:
        resolution = strategies.preview(
            twin, plans, selected, picked, context, request.aceptar_validacion_condicionada, strict_review,
        )
        if preview_only:
            return resolution
        if resolution["bloqueos"]:
            raise ValueError(resolution["bloqueos"][0])
    scenarios = evaluate_profiles(twin, plans, selected, context)
    scenario = scenarios[profile]
    return dict(
        escenario_hipotetico=True, solicitud=request.model_dump(), meta=snapshot.meta,
        resolucion=resolution,
        metadata=scenario.metadata, indicators=scenario.indicators,
        comparisons=scenario.comparisons, movements=scenario.movements,
        sensitivity=benefit(scenarios)["resultados_por_perfil"],
        advertencias=[
            "Escenario hipotético sujeto a revisión técnica y validación de viabilidad.",
            "El traslado retira la exposición en origen. El destino y su riesgo se desconocen.",
        ],
        tiempo_motor_ms=round((perf_counter() - started) * 1000, 2),
    )
