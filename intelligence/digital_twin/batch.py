"""Genera escenarios reproducibles de BAQ Twin a partir de tres snapshots verificados."""

import argparse
from dataclasses import asdict
from datetime import datetime
from pathlib import Path

from intelligence.data_processing.prepare import encoded, publish
from intelligence.prevention_planner.snapshots import load_risk
from intelligence.risk_engine.batch import digest, publish_snapshot
from intelligence.risk_engine.configuration import parse_configurations
from intelligence.risk_engine.engine import RiskEvaluator
from intelligence.risk_engine.feature_provider import Data002Provider, index
from intelligence.risk_engine.models import Context
from intelligence.risk_engine.registry import default_registry

from . import VERSION
from .effects import CONFIG, parse_effects
from .models import ScenarioContext
from .projection import project
from .sensitivity import benefit, evaluate_profiles
from .simulator import DigitalTwin
from .snapshots import load_plan

LABELS = {
    "inundacion": ("control_inundacion", "Control de inundación"),
    "deslizamiento": ("estabilidad", "Estabilidad de ladera"),
    "incendio": ("vegetacion", "Gestión de vegetación"),
    "reubicacion": ("reubicacion", "Reubicación hipotética"),
}


def prepare(data: Path, risk: Path, plan: Path, config: Path) -> tuple[DigitalTwin, dict, str, str, str]:
    provider = Data002Provider(data)
    rm, risk_hash, ranked, _, _ = load_risk(risk, provider)
    verified, plan_hash = load_plan(plan, provider, rm, risk_hash)
    config_text = (risk / "configuracion.json").read_bytes().decode("utf-8")
    if digest(config_text) != rm["archivos_sha256"]["configuracion.json"]:
        raise ValueError("La configuración RISK-001 cambió durante la lectura.")
    evaluator = RiskEvaluator(provider, default_registry(), parse_configurations(config_text))
    context = Context(provider.snapshot, provider.cutoff, datetime.fromisoformat(rm["fecha_evaluacion"]))
    baseline = index([row["evaluacion"] for row in ranked], "id_inmueble", "tipo_amenaza")
    if any(evaluator.evaluar(*pair, context).dto != row for pair, row in baseline.items()):
        raise ValueError("El evaluador RISK-001 no reproduce el baseline verificado.")
    body = config.read_bytes().decode("utf-8")
    version, profiles = parse_effects(body)
    return DigitalTwin(evaluator, baseline, verified, version, profiles), rm, risk_hash, plan_hash, body


def demonstrations(simulator: DigitalTwin) -> dict[str, tuple[str, tuple[str, ...], tuple[str, ...]]]:
    verified = simulator.verified_plan
    choices = {}
    for name, (code, label) in LABELS.items():
        rows = [row for row in verified["candidates"].values()
                if row["id_medida"] == code and row["inmuebles_objetivo"]
                and any(simulator.baseline[i, row["tipo_amenaza"]]["puntaje"] is not None
                        for i in row["inmuebles_objetivo"])
                and (name != "reubicacion" or all(
                    (simulator.provider.people[i]["num_personas"] or 0) > 0
                    for i in row["inmuebles_objetivo"]))]
        if rows:
            choice = min(rows, key=lambda row: (row["posicion_riesgo"] or float("inf"), row["id_intervencion"]))
            key = choice["id_intervencion"]
            choices[name] = (label, (verified["membership"][key]["id_plan"],), (key,))
    combined = [value for key, value in choices.items() if key != "reubicacion"]
    if len(combined) >= 2:
        choices["multiamenaza"] = ("Mitigación multiamenaza",
                                    tuple(sorted({plan for _, plans, _ in combined for plan in plans})),
                                    tuple(sorted(key for _, _, ids in combined for key in ids)))
    return choices


def markdown(report: dict) -> str:
    lines = [
        "# SIM-001 · BAQ Twin", "",
        f"Corte {report['fecha_corte']}. Lote sintético. Los resultados comparan índices de priorización "
        "condicionados a hipótesis editables y revisión técnica.", "",
        "| Escenario intermedio | Pares B/M/A/C/NE | Inmuebles bajan | Cobertura inmuebles/personas | COP conocido | Pendientes | Reducción media | Rango condicionado |",
        "| --- | --- | ---: | --- | ---: | ---: | ---: | --- |",
    ]
    for name, entry in report["escenarios"].items():
        value = entry["indicadores"]
        after = value["despues"]["pares"]
        levels = "/".join(str(after[key]) for key in ("bajo", "moderado", "alto", "critico", "no_evaluable"))
        cov, cost = value["cobertura_potencial"], value["costos"]
        bounds = entry["sensibilidad"]["rangos_condicionados"]["reduccion_indice"]
        reduction = value["indice"]["reduccion_absoluta"]
        range_text = f"{bounds[0]:.4f} a {bounds[1]:.4f}" if bounds else "No aplica"
        reduction_text = f"{reduction:.4f}" if reduction is not None else "No aplica"
        lines.append(f"| {name} | {levels} | {value['inmuebles_bajan']} | {cov['inmuebles']}/{cov['personas']} | "
                     f"{cost['subtotal_conocido_cop']:,} | {cost['lineas_pendientes']} | "
                     f"{reduction_text} | {range_text} |")
    lines.extend(["", "| Escenario | Amenaza | Alto → moderado | Moderado → bajo | Altas menos |",
                  "| --- | --- | ---: | ---: | ---: |"])
    for name, entry in report["escenarios"].items():
        for threat, indicators in entry["indicadores"]["por_amenaza"].items():
            matrix = indicators["matriz_pares"]
            lines.append(f"| {name} | {threat} | {matrix['alto']['moderado']} | {matrix['moderado']['bajo']} | "
                         f"{indicators['reduccion_altas']['absoluta']} |")
    lines.extend(["", "La reducción porcentual de críticos es no aplicable porque el baseline tiene cero.",
                  "Los costos son referencias de PLAN-001. Las cantidades desconocidas quedan pendientes.",
                  "Los rangos corresponden a perfiles de ensayo, sin interpretación probabilística.",
                  "Las personas trasladadas conservan un destino de riesgo desconocido.", ""])
    return "\n".join(lines)


def build(data: Path, risk: Path, plan: Path, config: Path = CONFIG) -> tuple[dict, dict]:
    simulator, rm, risk_hash, plan_hash, body = prepare(data, risk, plan, config)
    provider = simulator.provider
    cutoff = provider.cutoff.isoformat()
    date = datetime.fromisoformat(rm["fecha_evaluacion"])
    demos = {"baseline": ("Control sin intervenciones", (), ()), **demonstrations(simulator)}
    files, summaries = {}, {}
    for name, (label, plans, ids) in demos.items():
        dependencies = frozenset(dep for identifier in ids
                                 for dep in simulator.verified_plan["candidates"][identifier]["dependencias"])
        context = ScenarioContext(
            name, label, "Ensayo reproducible sobre candidatas de PLAN-001.", provider.snapshot, date,
            aceptar_revision_condicionada=True, dependencias_hipoteticas=dependencies,
            reubicacion_realizada_hipoteticamente=name == "reubicacion",
        )
        scenarios = evaluate_profiles(simulator, plans, ids, context)
        aggregate = benefit(scenarios)
        for scenario in scenarios.values():
            filename = scenario.metadata["id_escenario"]
            files[f"{filename}.json"] = encoded(asdict(scenario))
            files[f"{filename}-mapa.json"] = encoded(project(scenario, cutoff))
        aggregate.pop("intervenciones")
        central = scenarios["intermedio"]
        aggregate.pop("id_escenario")
        summaries[name] = dict(indicadores=central.indicators, sensibilidad=aggregate)
    report = dict(fecha_corte=cutoff, version_simulador=VERSION, datos_sinteticos=True, escenarios=summaries)
    reports = {"SIM-001.md": markdown(report), "SIM-001.json": encoded(report)}
    files["configuracion_efectos.json"] = body
    files["manifiesto.json"] = encoded(dict(
        version_esquema=1, version_simulador=VERSION, datos_sinteticos=True, fecha_corte=cutoff,
        fecha_evaluacion=date.isoformat(), snapshot_data=provider.snapshot,
        manifiesto_risk_sha256=risk_hash, manifiesto_plan_sha256=plan_hash,
        configuracion_efectos_sha256=digest(body),
        archivos_sha256={name: digest(value) for name, value in files.items()},
        informes_sha256={name: digest(value) for name, value in reports.items()},
    ))
    return files, reports


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/processed"))
    parser.add_argument("--risk", type=Path, required=True)
    parser.add_argument("--plan", type=Path, required=True)
    parser.add_argument("--config", type=Path, default=CONFIG)
    parser.add_argument("--output", type=Path, default=Path("data/processed/sim-001"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    args = parser.parse_args()
    protected = [Path("data/raw"), args.risk, args.plan]
    if any(output.resolve().is_relative_to(source.resolve())
           for output in (args.output, args.reports) for source in protected):
        parser.error("Las salidas deben quedar fuera de los directorios de entrada protegidos.")
    if args.reports.resolve() == args.data.resolve():
        parser.error("Los informes deben quedar fuera del directorio raíz de DATA-002.")
    files, reports = build(args.data, args.risk, args.plan, args.config)
    print(publish_snapshot(args.output, files))
    publish(args.reports, reports)


if __name__ == "__main__":
    main()
