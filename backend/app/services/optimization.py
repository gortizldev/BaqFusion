from threading import BoundedSemaphore
from dataclasses import asdict
from uuid import uuid4

from intelligence.digital_twin.indicators import compare
from intelligence.digital_twin.models import ScenarioContext
from intelligence.digital_twin.sensitivity import benefit, evaluate_profiles
from intelligence.optimizer import VERSION
from intelligence.optimizer.portfolio import PortfolioEngine, Request
from intelligence.optimizer.projection import project_portfolio
from intelligence.optimizer.solver import greedy, solve

from ..repositories.snapshot import Snapshot
from ..schemas.twin import OptimizeRequest

optimizer_slot = BoundedSemaphore(1)

SOLVER_LIMIT_SECONDS = 3.0


class SolverUnavailable(Exception):
    pass


def evaluate_zone(scenario, snapshot: Snapshot, zone: str) -> dict:
    rows = [row for row in scenario.comparisons if row["id_zona"] == zone]
    remaining = {row["id_inmueble_origen"]: row["personas_restantes"] for row in scenario.movements}
    return compare(rows, snapshot.provider.people, remaining)


def optimize(snapshot: Snapshot, body: OptimizeRequest, details: bool, *, zone_comparison: bool = False) -> dict:
    twin = snapshot.twin
    plan = twin.verified_plan["plans"].get(body.id_plan)
    if plan is None or body.version_configuracion != VERSION:
        raise ValueError("Plan o versión inválida.")
    context = ScenarioContext(
        uuid4().hex, "Cartera preventiva", "Ensayo presupuestario hipotético.",
        twin.provider.snapshot, snapshot.attempted_at,
        aceptar_revision_condicionada=True,
        dependencias_hipoteticas=frozenset({"visita_verificada"}),
        reubicacion_realizada_hipoteticamente=True,
    )
    engine = PortfolioEngine(twin, context, [])
    request = Request(body.presupuesto_cop, body.objetivo, zones=frozenset((plan["id_zona"],)))
    prepared = engine.prepare(request, context.perfil)
    milp = solve(prepared.problem, SOLVER_LIMIT_SECONDS)
    if not milp.feasible:
        # ARCH-001 cannot distinguish a time limit without incumbent from infeasibility.
        raise SolverUnavailable(milp.status)
    metrics, scenario = engine.evaluate(milp, request, prepared, context.perfil)
    projected = project_portfolio(engine, request, milp, scenario, metrics, snapshot.meta, context.perfil)
    result = projected["arch001"]
    if result is None:
        raise SolverUnavailable("objetivo_no_disponible")
    result["supuestos"].extend([
        "La visita verificada se ensaya como supuesto condicionado.",
        "El traslado retira exposición en origen y conserva un destino de riesgo desconocido.",
    ])
    if details:
        baseline = greedy(prepared.problem)
        baseline_metrics, baseline_scenario = engine.evaluate(baseline, request, prepared, context.perfil)
        sensitivity = benefit(evaluate_profiles(
            twin, tuple(scenario.metadata["planes"]), milp.ids, context,
        ))
        portfolio = dict(
            cartera=scenario.metadata["intervenciones"],
            cambios=[row for row in projected["mapa_operativo"]["pares"] if row["intervenciones"]],
            evaluaciones_mejoran=sum(
                row["reduccion_absoluta"] is not None and row["reduccion_absoluta"] > 0
                for row in scenario.comparisons
            ),
        )
        result["detalle_solver"] = dict(
            milp=dict(solucion=asdict(milp), indicadores=metrics, **portfolio),
            voraz=dict(solucion=asdict(baseline), indicadores=baseline_metrics),
            sensibilidad=sensitivity["resultados_por_perfil"],
            restricciones=scenario.metadata["restricciones"],
            limite_solver_segundos=SOLVER_LIMIT_SECONDS,
        )
        if zone_comparison:
            result["comparacion_zonal"] = {
                "milp": evaluate_zone(scenario, snapshot, plan["id_zona"]),
                "voraz": evaluate_zone(baseline_scenario, snapshot, plan["id_zona"]),
            }
    return result
