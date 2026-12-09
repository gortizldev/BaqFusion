"""Generar PLAN-001 a partir de snapshots verificados de DATA-002 y RISK-001."""

import argparse
import json
from collections import defaultdict
from pathlib import Path

from intelligence.data_processing.prepare import encoded, publish
from intelligence.risk_engine.batch import digest, publish_snapshot
from intelligence.risk_engine.feature_provider import Data002Provider

from .catalog import VERSION, load_catalog, load_priorities, references
from .planner import plan
from .projection import plans_v1
from .snapshots import load_risk

CONFIG = Path(__file__).with_name("config")


def markdown(report: dict) -> str:
    cov = report["cobertura"]
    cost = report["costos"]["total"]
    lines = [
        "# PLAN-001 · BAQ Planner", "",
        f"Corte {report['fecha_corte']}. Lote sintético de {report['universo']['inmuebles']} inmuebles y "
        f"{report['pares']} pares, incluidos {report['pares_secundarios']} pares secundarios.", "",
        f"- {report['zonas_con_plan']} zonas con plan y {report['discrepancias']} discrepancias conservadas.",
        f"- {cov['inmuebles']} inmuebles y {cov['personas']} personas con cobertura potencial.",
        f"- {report['inspecciones']['urgente']} inspecciones urgentes y "
        f"{report['no_evaluables_con_verificacion']} pares sin puntaje con verificación asignada.",
        f"- {report['medidas_candidatas']} instancias preventivas y "
        f"{report['intervenciones_pendientes_revision']} con revisión técnica.",
        f"- Referencias con cantidad: COP {cost['subtotal_conocido_cop']:,}. "
        f"Líneas pendientes: {cost['lineas_pendientes']}. Estado: {cost['estado']}.", "",
        "El subtotal reúne referencias de alternativas candidatas y visitas; no representa un presupuesto.",
        "La cobertura incluye casos sujetos a revisión. Los grupos vulnerables pueden solaparse.",
        "La meta porcentual de reducción de críticos es no aplicable cuando el denominador inicial es cero.", "",
        "## Amenazas", "",
        "| Amenaza | Pares | Candidatas | Inmuebles | Personas |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for threat, row in report["por_amenaza"].items():
        lines.append(f"| {threat} | {row['pares']} | {row['medidas_candidatas']} | "
                     f"{row['cobertura']['inmuebles']} | {row['cobertura']['personas']} |")
    lines.extend(["", "## Planes por zona declarada", "",
                  "| Orden | Zona | Amenaza | Pares | Inmuebles | Personas | Visitas urgentes | COP conocido | Pendientes |",
                  "| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |"])
    for row in report["por_zona"]:
        cov, cost = row["cobertura"], row["costos"]
        lines.append(f"| {row['orden']} | {row['id_zona']} | {row['tipo_amenaza']} | {row['pares']} | "
                     f"{cov['inmuebles']} | {cov['personas']} | {row['inspecciones_urgentes']} | "
                     f"{cost['subtotal_conocido_cop']:,} | {cost['lineas_pendientes']} |")
    lines.extend(["", "Las vistas por amenaza pueden solaparse. El total general deduplica por inmueble.", "",
                  "Agregados para revisión interna. La política de publicación y supresión requiere acuerdo.", ""])
    return "\n".join(lines)


def build(data: Path, risk: Path, costs: Path, config: Path = CONFIG) -> tuple[dict[str, str], dict[str, str]]:
    provider = Data002Provider(data)
    rm, risk_digest, ranked, factors, inspections = load_risk(risk, provider)
    inputs = {name: (config / name).read_bytes().decode("utf-8")
              for name in ("interventions_v1.json", "prioritization_v1.json")}
    inputs["costos_referencia.csv"] = costs.read_bytes().decode("utf-8")
    price_list = references(inputs["costos_referencia.csv"].removeprefix("\ufeff"))
    catalog = load_catalog(inputs["interventions_v1.json"], price_list)
    priorities = load_priorities(inputs["prioritization_v1.json"])
    visit = price_list["Visita técnica de evaluación"]
    if visit.unidad != "visita":
        raise ValueError("Unidad incompatible con una visita individual.")
    station_body = (data / "estaciones_zonas.json").read_bytes().decode("utf-8")
    data_manifest = (data / "manifiesto.json").read_bytes().decode("utf-8")
    if ("DATA-002-v1:" + digest(data_manifest) != provider.snapshot
            or digest(station_body) != json.loads(data_manifest)["archivos_sha256"]["estaciones_zonas.json"]):
        raise ValueError("El snapshot DATA-002 cambió durante la lectura.")
    stations = defaultdict(list)
    for link in json.loads(station_body):
        stations[link["id_zona"]].append(link["id_estacion"])
    artifacts, indicators = plan(provider, ranked, factors, inspections,
                                 {k: tuple(sorted(v)) for k, v in stations.items()}, catalog, priorities, visit)
    cutoff = provider.cutoff.isoformat()
    meta = dict(version_contrato="1.0.0", datos_sinteticos=True, fecha_corte=cutoff, fuentes=[
        dict(conjunto=source, version=version, fecha_corte=cutoff)
        for source, version in (("DATA-002", "1"), ("RISK-001", rm["version_modelo"]), ("PLAN-001", VERSION))
    ])
    artifacts["planes_arch001"] = plans_v1(artifacts["planes"], provider.people,
                                          {m["id"]: m for m in artifacts["catalogo"]}, meta)
    report = dict(indicators, fecha_corte=cutoff, datos_sinteticos=True, version_plan=VERSION)
    reports = {"PLAN-001.md": markdown(report), "PLAN-001.json": encoded(report)}
    files = {f"{name}.json": encoded(value) for name, value in artifacts.items()}
    files["manifiesto.json"] = encoded(dict(
        version_esquema=1, version_plan=VERSION, version_contrato="1.0.0", datos_sinteticos=True,
        fecha_corte=cutoff, snapshot_data=provider.snapshot, manifiesto_risk_sha256=risk_digest,
        version_risk=rm["version_modelo"], versiones_configuracion_risk=rm["versiones_configuracion"],
        cardinalidad=dict(inmuebles=len(provider.properties), pares=len(ranked), zonas=len(provider.zones)),
        entradas_sha256={name: digest(body) for name, body in inputs.items()},
        archivos_sha256={name: digest(body) for name, body in files.items()},
        informes_sha256={name: digest(body) for name, body in reports.items()},
    ))
    return files, reports


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/processed"))
    parser.add_argument("--risk", type=Path, required=True)
    parser.add_argument("--costs", type=Path, default=Path("data/raw/costos_referencia.csv"))
    parser.add_argument("--config", type=Path, default=CONFIG)
    parser.add_argument("--output", type=Path, default=Path("data/processed/plan-001"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    args = parser.parse_args()
    raw = Path("data/raw").resolve()
    if any(path.resolve().is_relative_to(raw) for path in (args.output, args.reports)):
        parser.error("Los directorios de salida deben quedar fuera de data/raw.")
    files, reports = build(args.data, args.risk, args.costs, args.config)
    snapshot = publish_snapshot(args.output, files)
    publish(args.reports, reports)
    print(f"Resultados internos en {snapshot}")


if __name__ == "__main__":
    main()
