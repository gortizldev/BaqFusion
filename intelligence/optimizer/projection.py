"""Proyección interna y subconjunto compatible con ARCH-001 v1."""

from intelligence.digital_twin.models import Scenario
from intelligence.digital_twin.projection import project

from . import VERSION
from .portfolio import ARCH_OBJECTIVES, PortfolioEngine, Request
from .solver import Solution


def project_portfolio(engine: PortfolioEngine, request: Request, solution: Solution,
                      scenario: Scenario, indicators: dict, meta: dict, profile: str) -> dict:
    provider = engine.twin.provider
    twin = project(scenario, provider.cutoff.isoformat())
    by_zone = {p["id_zona"]: key for key, p in engine.twin.verified_plan["plans"].items()}
    candidate_plan = by_zone.get(next(iter(request.zones))) if len(request.zones) == 1 else None
    assumptions = ["Escenario sintético de demostración con resultados hipotéticos.",
                   "La selección queda sujeta a la revisión técnica y a la verificación de costos.",
                   "El MILP optimiza una aproximación lineal del criterio solicitado."]
    dto = None
    if (candidate_plan and request.objective in ARCH_OBJECTIVES and not request.threats
            and solution.feasible and not any(k in engine.inspections for k in solution.ids)
            and not request.capacities and not request.requires
            and all(engine.plans[k]["id_plan"] == candidate_plan for k in solution.ids)):
        value = scenario.indicators[ARCH_OBJECTIVES[request.objective]]
        if value is not None:
            dto = dict(escenario_hipotetico=True,
                       solicitud=dict(id_plan=candidate_plan, presupuesto_cop=request.budget,
                                      objetivo=request.objective, version_configuracion=VERSION),
                       estado="factible", ids_intervencion=list(solution.ids), costo_total_cop=solution.cost,
                       valor_objetivo=value, supuestos=assumptions, meta=meta)
    maps = twin["mapa_operativo"]
    inspection_targets = {}
    for key in solution.ids:
        if key in engine.inspections:
            inspection_targets[engine.rows[key]["id_inmueble"]] = key
    maps["zonas_objetivo"] = sorted(set(maps["zonas_objetivo"]) |
                                    {engine.rows[k]["id_zona"] for k in inspection_targets.values()})
    for row in maps["pares"]:
        i, t = row["id_inmueble"], row["tipo_amenaza"]
        row["estado_cruce"] = provider.territory[i]["cruce"]["estado_cruce"]
        row["amenaza_secundaria"] = t != provider.properties[i]["tipo_amenaza"]
        if i in inspection_targets:
            row["id_inspeccion"] = inspection_targets[i]
    return dict(
        arch001=dto, version_operativa=VERSION, acceso="funcionario", escenario_hipotetico=True,
        autorizacion_ejecucion=False, supuestos=assumptions, presupuesto_cop=request.budget,
        objetivo=request.objective, perfil=profile,
        filtros=dict(zonas=sorted(request.zones), amenazas=sorted(request.threats)),
        ids_intervencion=list(solution.ids), costo_total_cop=solution.cost,
        estado_solver=solution.status, indicadores=indicators, mapa_operativo=maps,
    )
