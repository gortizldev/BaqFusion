"""Adaptación de PLAN-001, beneficios marginales y reevaluación de carteras."""

from collections import Counter, defaultdict
from dataclasses import dataclass, field, replace
from itertools import combinations
from time import perf_counter

from intelligence.digital_twin.compatibility import eligibility_issues, select
from intelligence.digital_twin.indicators import STATES
from intelligence.digital_twin.models import Scenario, ScenarioContext
from intelligence.digital_twin.simulator import DigitalTwin
from intelligence.prevention_planner.costing import summarize
from intelligence.prevention_planner.coverage import population
from intelligence.risk_engine.components import SOCIAL_GROUPS

from .solver import Choice, Problem, Solution

RISK = "reducir_indice"
RISK_SCALE = 100_000
ARCH_OBJECTIVES = {
    "maximizar_inmuebles_bajan_nivel": "inmuebles_bajan",
    "maximizar_personas_bajan_nivel": "personas_bajan",
}
OBJECTIVES = frozenset({RISK, "inmuebles", "personas", "altas", "vulnerabilidad", "inspecciones", *ARCH_OBJECTIVES})
LEVELS = {level: rank for rank, level in enumerate(STATES)}
INSPECTION_WEIGHTS = {"urgente": 4, "alta": 3, "media": 2, "baja": 1}


@dataclass(frozen=True)
class Request:
    budget: int
    objective: str = RISK
    threats: frozenset[str] = frozenset()
    zones: frozenset[str] = frozenset()
    capacities: dict[str, int] = field(default_factory=dict)  # por id_medida
    requires: dict[str, frozenset[str]] = field(default_factory=dict)  # por instancia


@dataclass(frozen=True)
class Prepared:
    problem: Problem
    excluded: dict[str, tuple[str, ...]]
    available_coverage: dict


class PortfolioEngine:
    def __init__(self, twin: DigitalTwin, context: ScenarioContext, inspections: list[dict],
                 quantities: dict[str, int] | None = None):
        original = twin.verified_plan["candidates"]
        quantities = {} if quantities is None else quantities
        potential = {row["clave_costo"] for row in original.values()
                     if row["costo"]["estado"] == "pendiente"
                     and row["costo"]["costo_unitario_cop"] is not None}
        verified_costs = {row["clave_costo"] for row in original.values() if row["costo"]["estado"] == "conocido"}
        if (quantities.keys() - potential or quantities.keys() & verified_costs
                or any(type(n) is not int or n <= 0 for n in quantities.values())):
            raise ValueError("Cantidad exploratoria inválida o sin tarifa de referencia.")
        rows = {}
        for key, row in original.items():
            if row["clave_costo"] in quantities:
                cost = row["costo"]
                quantity = quantities[row["clave_costo"]]
                row = dict(row, costo=dict(cost, estado="conocido", cantidad=quantity,
                                           costo_estimado_cop=quantity * cost["costo_unitario_cop"],
                                           origen_cantidad="hipotetica", cantidad_original=cost["cantidad"]))
            rows[key] = row
        self.twin = DigitalTwin(twin.evaluator, twin.baseline, dict(twin.verified_plan, candidates=rows),
                                twin.effect_version, twin.profiles)
        self.context = replace(context, presupuesto_cop=None)
        self.rows = dict(rows)
        self.inspections = {row["clave_costo"]: row for row in inspections}
        if (len(self.inspections) != len(inspections)
                or any(key in rows or row["id_inmueble"] not in twin.provider.properties
                       or row["id_zona"] != twin.provider.properties[row["id_inmueble"]]["id_zona"]
                       or any((row["id_inmueble"], task["tipo_amenaza"]) not in twin.baseline
                              for task in row["tareas"])
                       for key, row in self.inspections.items())):
            raise ValueError("Cola de inspecciones incompatible con el baseline.")
        for key, row in self.inspections.items():
            self.rows[key] = dict(row, id_intervencion=key, id_medida="inspeccion", alcance="individual",
                                  estado="aplicable", dependencias=[], restricciones=[], compatible_con=[],
                                  incompatible_con=[], inmuebles_objetivo=[row["id_inmueble"]],
                                  supuestos=["Visita hipotética para obtener información de campo."],
                                  informacion_para_ejecucion=[])
        self.plans = self.twin.verified_plan["membership"]
        self.people = twin.provider.people
        self.candidates = tuple(sorted(self.rows))
        self.exclusions = {}
        self.actions = defaultdict(set)
        self.cache = {}
        self.high = {i for (i, _), row in twin.baseline.items() if row["nivel"] == "alto"}
        self.potential_coverage = population(
            (i for row in rows.values() for i in row["inmuebles_objetivo"]), self.people)
        eligible = []
        for key in self.candidates:
            row = self.rows[key]
            reasons = []
            if row["costo"]["estado"] != "conocido" or row["costo"]["costo_estimado_cop"] is None:
                reasons.append("costo_pendiente" if row["costo"]["estado"] == "pendiente" else "costo_no_aplicable")
            if key not in self.inspections:
                reasons.extend(eligibility_issues(row, context))
                if row["id_medida"] == "reubicacion" and (
                    not context.reubicacion_realizada_hipoteticamente
                    or any(not population([i], self.people)["personas"] for i in row["inmuebles_objetivo"])
                ):
                    reasons.append("traslado_sin_supuesto_o_poblacion")
            if reasons:
                self.exclusions[key] = tuple(reasons)
                continue
            eligible.append(key)
            if key in self.inspections:
                continue
            code, threat = row["id_medida"], row["tipo_amenaza"]
            effect = self.twin.effect_for(code, context.perfil)
            if effect is not None:
                for i in row["inmuebles_objetivo"]:
                    for t in self.twin.target_threats(code, i, threat):
                        self.actions[i, t, effect.componente].add(key)
        self.eligible = tuple(eligible)
        self.conflicts = self._conflicts()

    def _conflicts(self) -> frozenset[tuple[str, str]]:
        properties, zones = defaultdict(list), defaultdict(list)
        for key in self.eligible:
            if key in self.inspections:
                continue
            row = self.rows[key]
            for i in row["inmuebles_objetivo"]:
                properties[i].append(key)
            if row["alcance"] != "individual":
                zones[row["id_zona"]].append(key)
        pairs = {pair for group in (*properties.values(), *zones.values())
                 for pair in combinations(group, 2)}
        conflicts = set()
        for a, b in sorted(pairs):
            try:
                select(tuple(self.plans[k]["id_plan"] for k in (a, b)), (a, b),
                       self.context, self.twin.verified_plan)
            except ValueError:
                # Las condiciones individuales ya fueron comprobadas.
                conflicts.add((a, b))
        for keys in self.actions.values():
            conflicts.update((a, b) for a, b in combinations(sorted(keys), 2)
                             if self.rows[a]["clave_costo"] != self.rows[b]["clave_costo"])
        return frozenset(conflicts)

    def simulate(self, ids: tuple[str, ...], profile: str, budget: int | None = None) -> Scenario:
        measures = tuple(key for key in ids if key not in self.inspections)
        plans = tuple(sorted({self.plans[key]["id_plan"] for key in measures}))
        return self.twin.simular(plans, measures, replace(self.context, perfil=profile, presupuesto_cop=budget))

    def singleton(self, key: str, profile: str) -> dict:
        if (key, profile) not in self.cache:
            if key in self.inspections or self.twin.effect_for(self.rows[key]["id_medida"], profile) is None:
                result = dict(risk={}, down=set(), moved=set())
            else:
                scenario = self.simulate((key,), profile)
                scores = {(row["id_inmueble"], row["tipo_amenaza"]): row["reduccion_absoluta"]
                          for row in scenario.comparisons if row["reduccion_absoluta"]}
                before, after = defaultdict(int), defaultdict(int)
                for row in scenario.comparisons:
                    i = row["id_inmueble"]
                    if row["nivel_antes"] in LEVELS:
                        before[i] = max(before[i], LEVELS[row["nivel_antes"]])
                        after[i] = max(after[i], LEVELS[row["nivel_despues"]])
                moved = {row["id_inmueble_origen"] for row in scenario.movements}
                result = dict(risk=scores, down={i for i in before if before[i] > after[i]}, moved=moved)
            self.cache[key, profile] = result
        return self.cache[key, profile]

    def benefits(self, key: str, objective: str, profile: str) -> dict[str, int]:
        row = self.rows[key]
        ids = row["inmuebles_objetivo"]
        if objective == "inspecciones":
            return {key: INSPECTION_WEIGHTS[row["prioridad"]]} if key in self.inspections else {}
        if objective == RISK:
            return {f"{row['clave_costo']}|{i}|{t}": round(value * RISK_SCALE)
                    for (i, t), value in self.singleton(key, profile)["risk"].items() if value > 0}
        if objective in ARCH_OBJECTIVES:
            single = self.singleton(key, profile)
            ids = single["down"] - single["moved"] if ARCH_OBJECTIVES[objective] == "personas_bajan" else single["down"]
        if objective == "altas":
            ids = sorted(set(ids) & self.high)
        if objective in {"personas", "maximizar_personas_bajan_nivel"}:
            return {i: population([i], self.people)["personas_conocidas"] for i in ids}
        if objective == "vulnerabilidad":
            return {i: min(population([i], self.people)["personas_conocidas"],
                           max((self.people[i].get(k) or 0 for k in SOCIAL_GROUPS)))
                    for i in ids}
        return dict.fromkeys(ids, 1)

    def prepare(self, request: Request, profile: str) -> Prepared:
        threats = set(self.twin.evaluator.configurations)
        if (request.objective not in OBJECTIVES or profile not in self.twin.profiles
                or request.threats - threats or request.zones - self.twin.provider.zones.keys()
                or request.capacities.keys() - {row["id_medida"] for row in self.rows.values()}
                or request.requires.keys() - self.rows.keys()
                or any(deps - self.rows.keys() for deps in request.requires.values())):
            raise ValueError("Objetivo, perfil, filtro o dependencia desconocida.")
        excluded = dict(self.exclusions)
        active = set()
        for key in self.eligible:
            row = self.rows[key]
            row_threats = ({task["tipo_amenaza"] for task in row["tareas"]} if key in self.inspections
                           else {row["tipo_amenaza"]})
            if ((request.threats and not request.threats & row_threats)
                    or (request.zones and row["id_zona"] not in request.zones)):
                excluded[key] = ("filtro_territorial_o_amenaza",)
            elif row["costo"]["costo_estimado_cop"] > request.budget:
                excluded[key] = ("costo_individual_supera_presupuesto",)
            else:
                active.add(key)
        while unavailable := {k for k in active if request.requires.get(k, frozenset()) - active}:
            active -= unavailable
            excluded.update(dict.fromkeys(unavailable, ("dependencia_no_disponible",)))
        choices = tuple(Choice(k, self.rows[k]["clave_costo"], self.rows[k]["costo"]["costo_estimado_cop"],
                               self.benefits(k, request.objective, profile), request.requires.get(k, frozenset()))
                        for k in sorted(active))
        capacities = {code: (frozenset(k for k in active if self.rows[k]["id_medida"] == code), limit)
                      for code, limit in sorted(request.capacities.items())}
        problem = Problem(choices, request.budget,
                          frozenset((a, b) for a, b in self.conflicts if a in active and b in active), capacities)
        coverage = population((i for k in active for i in self.rows[k]["inmuebles_objetivo"]), self.people)
        return Prepared(problem, excluded, coverage)

    def evaluate(self, solution: Solution, request: Request, prepared: Prepared, profile: str) -> tuple[dict, Scenario]:
        start = perf_counter()
        ids = set(solution.ids)
        if not prepared.problem.feasible(ids):
            raise ValueError("La selección incumple restricciones.")
        scenario = self.simulate(solution.ids, profile, request.budget)
        rows = [self.rows[key] for key in solution.ids]
        costs = summarize(rows)
        if costs["lineas_pendientes"] or costs["subtotal_conocido_cop"] != solution.cost:
            raise ValueError("Costos discrepantes entre cartera y PLAN-001.")
        known = {i for row in rows for i in row["inmuebles_objetivo"]}
        risk_problem = Problem(tuple(Choice(k, self.rows[k]["clave_costo"], self.rows[k]["costo"]["costo_estimado_cop"],
                                            self.benefits(k, RISK, profile)) for k in solution.ids), request.budget)
        approximate = risk_problem.metrics(ids)[1] / RISK_SCALE
        joint = scenario.indicators["indice"]["reduccion_absoluta"]
        count = scenario.indicators["indice"]["pares_comparables"]
        approximate_mean = approximate / count if count else None
        distribution = {}
        for field in ("id_zona", "tipo_amenaza"):
            groups = defaultdict(list)
            for row in rows:
                keys = ({task["tipo_amenaza"] for task in row["tareas"]}
                        if field == "tipo_amenaza" and row["id_intervencion"] in self.inspections else {row[field]})
                for key in sorted(keys):
                    groups[key].append(row)
            distribution[field] = {k: dict(medidas=len(group), **population(
                (i for row in group for i in row["inmuebles_objetivo"]), self.people))
                for k, group in sorted(groups.items())}
        return dict(
            presupuesto_cop=request.budget, utilizado_cop=solution.cost, restante_cop=request.budget - solution.cost,
            seleccionadas=len(ids), lineas_fisicas_seleccionadas=costs["lineas_conocidas"], excluidas=len(self.rows) - len(ids), evaluables=len(prepared.problem.choices),
            motivos_exclusion=dict(sorted(Counter(reason for reasons in prepared.excluded.values()
                                                  for reason in reasons).items())),
            sin_motivo_verificado=len(prepared.problem.choices) - len(ids),
            costos_pendientes_catalogo=summarize(self.rows.values())["lineas_pendientes"],
            cobertura_potencial_catalogo=self.potential_coverage, cobertura_evaluable=prepared.available_coverage,
            cobertura_seleccionada=population(known, self.people), distribucion=distribution,
            inspecciones=sum(k in self.inspections for k in ids), objetivo=request.objective,
            objetivo_lineal=solution.score / RISK_SCALE if request.objective == RISK else solution.score,
            reduccion_media_aproximada=approximate_mean, reduccion_media_reevaluada=joint,
            diferencia_por_interaccion=None if joint is None else approximate_mean - joint,
            evaluacion=scenario.indicators, estado_solver=solution.status, brecha_milp=solution.mip_gap,
            restricciones_satisfechas=True if solution.feasible else None,
            segundos_solver=solution.seconds, segundos_reevaluacion=perf_counter() - start,
        ), scenario
