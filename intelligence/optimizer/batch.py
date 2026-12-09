"""Genera carteras ilustrativas de OPT-001 desde cuatro snapshots verificados."""

import argparse
import hashlib
import json
import platform
from dataclasses import asdict, replace
from datetime import datetime
from pathlib import Path
from time import perf_counter

import scipy

from intelligence.data_processing.prepare import encoded, publish
from intelligence.digital_twin import VERSION as TWIN_VERSION
from intelligence.digital_twin.batch import prepare
from intelligence.digital_twin.effects import PROFILES
from intelligence.digital_twin.models import ScenarioContext
from intelligence.prevention_planner.costing import summarize
from intelligence.risk_engine.batch import digest, publish_snapshot

from . import VERSION
from .portfolio import OBJECTIVES, RISK, PortfolioEngine, Request
from .projection import project_portfolio
from .solver import greedy, solve

CONFIG = Path(__file__).with_name("config") / "v1.json"


def verify_sim(path: Path) -> tuple[dict, str]:
    raw = (path / "manifiesto.json").read_bytes()
    manifest = json.loads(raw)
    files = manifest["archivos_sha256"]
    required = {"configuracion_efectos.json", *(f"baseline-{p}.json" for p in PROFILES)}
    actual = {p.name for p in path.iterdir() if p.is_file()} - {"manifiesto.json"}
    if (manifest["version_esquema"] != 1 or manifest["version_simulador"] != TWIN_VERSION
            or manifest["datos_sinteticos"] is not True or not required <= files.keys()
            or files.keys() != actual):
        raise ValueError("Manifiesto SIM-001 incompatible o incompleto.")
    for name, expected in sorted(files.items()):
        if Path(name).name != name or hashlib.sha256((path / name).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Huella SIM-001 inválida: {name}.")
    return manifest, hashlib.sha256(raw).hexdigest()


def markdown(report: dict) -> str:
    catalog = report["catalogo"]
    lines = [
        "# OPT-001 · BAQ Optimizer", "",
        f"Corte {report['fecha_corte']}. Presupuestos ilustrativos en COP y muestra sintética. "
        "Los resultados son hipótesis condicionadas para revisión humana.", "",
        f"PLAN-001 aporta {catalog['preventivas']} instancias preventivas y "
        f"{catalog['lineas_preventivas_pendientes']} líneas preventivas físicas pendientes. "
        f"La cola separada tiene {catalog['inspecciones_urgentes']} visitas urgentes.", "",
        "| Escenario | Disponible COP | Usado MILP / voraz | Selección MILP / voraz | Cobertura MILP / voraz (inmuebles·personas) | Reducción media MILP (lineal → Twin) | Reducción media voraz (lineal → Twin) | Estado MILP | s MILP / voraz |",
        "| --- | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |",
    ]
    for name, row in report["escenarios"].items():
        m, g = (row[k] for k in ("milp", "voraz"))

        def risk(result):
            a, b = result["reduccion_media_aproximada"], result["reduccion_media_reevaluada"]
            return "No aplica" if b is None else f"{a:.5f} → {b:.5f}"

        def coverage(result):
            c = result["cobertura_seleccionada"]
            return f"{c['inmuebles']}·{c['personas'] if c['personas'] is not None else '?'}"

        lines.append(f"| {name} | {m['presupuesto_cop']:,} | {m['utilizado_cop']:,} / {g['utilizado_cop']:,} | "
                     f"{m['seleccionadas']} / {g['seleccionadas']} | {coverage(m)} / {coverage(g)} | "
                     f"{risk(m)} | {risk(g)} | {m['estado_solver']} | "
                     f"{m['segundos_solver']:.3f} / {g['segundos_solver']:.3f} |")
    lines.extend([
        "", "El modo condicionado ensaya la visita verificada como supuesto y mantiene la revisión pendiente. "
        "Los casos críticos iniciales son cero. Su reducción porcentual queda como no aplicable.",
        "", "El JSON agrega exclusiones verificadas, cobertura, transiciones, altas, traslados, sensibilidad "
        "y tiempos. Los efectos se reevaluaron mediante BAQ Twin para cada cartera.", "",
    ])
    return "\n".join(lines)


def build(data: Path, risk: Path, plan: Path, sim: Path, config: Path,
          quantities: dict[str, int] | None = None, time_limit: float | None = None) -> tuple[dict, dict]:
    start = perf_counter()
    config_body = config.read_text(encoding="utf-8")
    settings = json.loads(config_body)
    if settings["version"] != VERSION:
        raise ValueError("Versión de configuración OPT-001 incompatible.")
    limit = settings["limite_segundos"] if time_limit is None else time_limit
    sm, sim_hash = verify_sim(sim)
    twin, rm, risk_hash, plan_hash, effects_body = prepare(data, risk, plan, sim / "configuracion_efectos.json")
    provider = twin.provider
    cutoff = provider.cutoff.isoformat()
    expected = dict(snapshot_data=provider.snapshot, manifiesto_risk_sha256=risk_hash,
                    manifiesto_plan_sha256=plan_hash, fecha_corte=cutoff,
                    configuracion_efectos_sha256=digest(effects_body))
    date = datetime.fromisoformat(rm["fecha_evaluacion"])
    if (any(sm.get(k) != v for k, v in expected.items())
            or datetime.fromisoformat(sm["fecha_evaluacion"]) != date):
        raise ValueError("SIM-001 no corresponde al snapshot DATA-002/RISK-001/PLAN-001.")
    visits_body = (plan / "cola_inspecciones.json").read_text(encoding="utf-8")
    pm = (plan / "manifiesto.json").read_bytes()
    if (hashlib.sha256(pm).hexdigest() != plan_hash
            or digest(visits_body) != json.loads(pm)["archivos_sha256"]["cola_inspecciones.json"]):
        raise ValueError("La cola PLAN-001 cambió durante la lectura.")
    visits = json.loads(visits_body)
    context = ScenarioContext("opt-001", "Demostración OPT-001", "Ensayo presupuestario sintético.",
                              provider.snapshot, date)
    strict = PortfolioEngine(twin, context, visits)
    conditioned = PortfolioEngine(twin, replace(
        context, aceptar_revision_condicionada=True,
        dependencias_hipoteticas=frozenset(settings["dependencias_hipoteticas"]),
        reubicacion_realizada_hipoteticamente=settings["traslado_hipotetico"],
    ), visits, quantities)
    profile = settings["perfil_base"]
    requests = {}
    for budget in settings["presupuestos_cop"]:
        requests[f"multi-{budget}"] = (conditioned, Request(budget))
    budget = max(settings["presupuestos_cop"])
    for threat in sorted(twin.evaluator.configurations):
        requests[threat] = (conditioned, Request(budget, threats=frozenset({threat})))
    zone = settings["zona_demostracion"]
    if zone in provider.zones:
        requests["zona"] = (conditioned, Request(budget, zones=frozenset({zone})))
        requests["zona-arch001"] = (conditioned, Request(
            budget, "maximizar_inmuebles_bajan_nivel", zones=frozenset({zone})))
    for objective in sorted(OBJECTIVES - {RISK, "inspecciones", "maximizar_inmuebles_bajan_nivel"}):
        requests[objective] = (conditioned, Request(budget, objective))
    requests["estricto-riesgo"] = (strict, Request(budget))
    requests["estricto-inspecciones"] = (strict, Request(100_000_000, "inspecciones"))
    manifests = dict(**expected, manifiesto_sim_sha256=sim_hash)
    meta = dict(version_contrato="1.0.0", datos_sinteticos=True, fecha_corte=cutoff,
                fuentes=[dict(conjunto=name, version=version, fecha_corte=cutoff)
                         for name, version in (("DATA-002", provider.snapshot), ("RISK-001", risk_hash),
                                               ("PLAN-001", plan_hash), ("SIM-001", sim_hash), ("OPT-001", VERSION))])
    files, summaries = {}, {}
    catalog = dict(
        preventivas=len(twin.verified_plan["candidates"]),
        lineas_preventivas_pendientes=summarize(twin.verified_plan["candidates"].values())["lineas_pendientes"],
        inspecciones=len(visits), inspecciones_urgentes=sum(row["prioridad"] == "urgente" for row in visits),
        preventivas_evaluables_estrictas=len(set(strict.eligible) - strict.inspections.keys()),
        preventivas_evaluables_condicionadas=len(set(conditioned.eligible) - conditioned.inspections.keys()),
        inspecciones_con_costo=len(set(strict.eligible) & strict.inspections.keys()),
    )
    files["catalogo.json"] = encoded(conditioned.rows)
    for name, (engine, request) in sorted(requests.items()):
        prepared = engine.prepare(request, profile)
        comparison, details = {}, {}
        for algorithm, solution in (("milp", solve(prepared.problem, limit)), ("voraz", greedy(prepared.problem))):
            metrics, scenario = engine.evaluate(solution, request, prepared, profile)
            projection = project_portfolio(engine, request, solution, scenario, metrics, meta, profile)
            comparison[algorithm] = metrics
            details[algorithm] = dict(
                resultado=asdict(solution), proyeccion=projection, escenario=asdict(scenario),
                seleccion=[dict(engine.rows[k], reduccion_sumada_pares_aislada=sum(engine.singleton(k, profile)["risk"].values()),
                               contribucion_lineal_aislada=sum(engine.benefits(k, request.objective, profile).values()),
                               dependencias_cartera=sorted(request.requires.get(k, ())),
                               autorizacion_ejecucion=False) for k in solution.ids],
                sin_seleccion_sin_motivo_verificado=sorted({c.key for c in prepared.problem.choices} - set(solution.ids)),
            )
            if algorithm == "milp":
                central = solution
        fixed, reoptimized, sensitivity_details = {}, {}, {}
        for alternative in PROFILES:
            fixed_scenario = engine.simulate(central.ids, alternative, request.budget)
            fixed[alternative] = fixed_scenario.indicators["indice"]["reduccion_absoluta"]
            other = central if alternative == profile else solve(engine.prepare(request, alternative).problem, limit)
            other_scenario = fixed_scenario if other.ids == central.ids else engine.simulate(other.ids, alternative, request.budget)
            reoptimized[alternative] = dict(
                cambio_cartera=other.ids != central.ids, medidas=len(other.ids), utilizado_cop=other.cost,
                solver=other.status, segundos=other.seconds,
                reduccion_media=other_scenario.indicators["indice"]["reduccion_absoluta"])
            sensitivity_details[alternative] = dict(fija=asdict(fixed_scenario), reoptimizada=asdict(other_scenario),
                                                    resultado_reoptimizado=asdict(other))
        m, g = comparison["milp"], comparison["voraz"]
        difference = {}
        for key in ("utilizado_cop", "objetivo_lineal", "reduccion_media_reevaluada", "segundos_solver"):
            difference[key] = None if m[key] is None or g[key] is None else m[key] - g[key]
        for key in ("inmuebles", "personas"):
            m_cov, g_cov = (item["cobertura_seleccionada"][key] for item in (m, g))
            difference[key] = None if m_cov is None or g_cov is None else m_cov - g_cov
        values = [v for v in fixed.values() if v is not None]
        summaries[name] = dict(**comparison, diferencia_milp_menos_voraz=difference,
                               sensibilidad=dict(cartera_fija=fixed, rango_condicionado=[min(values), max(values)] if values else None,
                                                  reoptimizacion=reoptimized))
        files[f"{name}.json"] = encoded(dict(**details, exclusiones=prepared.excluded,
                                             sensibilidad=sensitivity_details))
    report = dict(version=VERSION, fecha_corte=cutoff, datos_sinteticos=True, presupuestos_ilustrativos=True,
                  perfil=profile, escenarios=summaries, catalogo=catalog, limite_segundos=limit,
                  modo_cantidades="exploratorio" if quantities else "estricto",
                  versiones=dict(python=platform.python_version(), scipy=scipy.__version__),
                  segundos_lote=perf_counter() - start)
    reports = {"OPT-001.md": markdown(report), "OPT-001.json": encoded(report)}
    files["configuracion.json"] = config_body
    files["manifiesto.json"] = encoded(dict(
        **manifests, version_esquema=1, version_optimizador=VERSION, datos_sinteticos=True,
        fecha_evaluacion=date.isoformat(), versiones=report["versiones"], limite_segundos=limit,
        cantidades_hipoteticas=quantities or {}, configuracion_sha256=digest(config_body),
        archivos_sha256={name: digest(body) for name, body in files.items()},
        informes_sha256={name: digest(body) for name, body in reports.items()},
    ))
    return files, reports


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/processed"))
    for source in ("risk", "plan", "sim"):
        parser.add_argument(f"--{source}", type=Path, required=True)
    parser.add_argument("--config", type=Path, default=CONFIG)
    parser.add_argument("--cantidades", type=Path)
    parser.add_argument("--time-limit", type=float)
    parser.add_argument("--output", type=Path, default=Path("data/processed/opt-001"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    args = parser.parse_args()
    destinations = (args.output.resolve(), args.reports.resolve())
    if (destinations[0] == destinations[1]
            or any(target.is_relative_to(source.resolve()) for target in destinations
                   for source in (Path("data/raw"), args.risk, args.plan, args.sim))
            or args.data.resolve() in destinations):
        parser.error("Las salidas deben ser distintas y quedar fuera de las entradas protegidas.")
    quantities = json.loads(args.cantidades.read_text(encoding="utf-8")) if args.cantidades else None
    files, reports = build(args.data, args.risk, args.plan, args.sim, args.config, quantities, args.time_limit)
    print(publish_snapshot(args.output, files))
    publish(args.reports, reports)


if __name__ == "__main__":
    main()
