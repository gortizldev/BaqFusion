"""Comando reproducible para evaluar DATA-002 y generar el paquete interno."""

import argparse
import hashlib
from collections import Counter
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from intelligence.data_processing.prepare import encoded, publish

from .configuration import parse_configurations
from .diagnostics import diagnostics
from .engine import VERSION, RiskEvaluator
from .feature_provider import Data002Provider
from .inspection import VERSION as INSPECTION_VERSION, quality_dto
from .models import Context
from .ranking import rank
from .registry import default_registry
from .reporting import indicators, markdown, sensitivity, summarize


def digest(body: str) -> str:
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def build(input_path: Path, config_path: Path, attempted_at: datetime):
    provider = Data002Provider(input_path)
    context = Context(provider.snapshot, provider.cutoff, attempted_at)
    config_text = config_path.read_text(encoding="utf-8")
    configs = parse_configurations(config_text)
    evaluator = RiskEvaluator(provider, default_registry(), configs)
    pairs = provider.pairs()
    results = [evaluator.evaluar(*pair, context) for pair in pairs]
    inspections = [dict(id_inmueble=key, **quality_dto(provider.quality[key]))
                   for key in sorted(provider.properties)]
    consolidated = indicators(results, provider)
    report = dict(
        datos_sinteticos=True, fecha_corte=context.cutoff.isoformat(),
        version_modelo=VERSION, version_reglas_inspeccion=INSPECTION_VERSION,
        versiones_configuracion={code: config.version for code, config in configs.items()},
        sha256_configuracion=digest(config_text), snapshot=context.snapshot,
        inmuebles=len(provider.properties), pares=len(pairs),
        pares_secundarios=sum(provider.properties[key]["tipo_amenaza"] != code for key, code in pairs),
        por_amenaza={code: summarize([result for result in results if result.dto["tipo_amenaza"] == code])
                    for code in sorted(configs)},
        inspeccion=dict(sorted(Counter(row["prioridad_inspeccion"] for row in inspections).items())),
        consolidado=consolidated["consolidado"],
        diagnostico=diagnostics(results, provider),
        sensibilidad=sensitivity(evaluator, provider, context, results),
    )
    dtos = [r.dto for r in results]
    explanations = [
        dict(id_inmueble=r.dto["id_inmueble"], tipo_amenaza=r.dto["tipo_amenaza"],
             explicacion=r.explanation, version_configuracion=r.dto["version_configuracion"],
             pesos_vulnerabilidad=dict(fisica=r.vulnerability_weights[0], social=r.vulnerability_weights[1]),
             factores=[dict(dto, valor_observado=f.observed if f.state == "disponible" else None,
                            unidad=f.unit, transformacion=f.transformation,
                            contribucion_componente=f.contribution)
                       for f, dto in zip(r.factors, r.dto["factores"])]) for r in results
    ]
    artifacts = dict(evaluaciones=dtos, factores_explicativos=explanations, ranking=rank(dtos),
                     prioridades_inspeccion=inspections, indicadores=consolidated)
    files = {f"{key}.json": encoded(value) for key, value in artifacts.items()}
    files["configuracion.json"] = config_text
    reports = {"RISK-001.md": markdown(report), "RISK-001.json": encoded(report)}
    manifest = dict(
        version_esquema=1, version_contrato="1.0.0", version_modelo=VERSION,
        version_reglas_inspeccion=INSPECTION_VERSION,
        versiones_configuracion=report["versiones_configuracion"],
        datos_sinteticos=True, fecha_corte=context.cutoff.isoformat(),
        fecha_evaluacion=context.attempted_at.isoformat(), snapshot=context.snapshot,
        inmuebles=len(provider.properties), pares=len(pairs),
        archivos_sha256={name: digest(body) for name, body in files.items()},
        informes_sha256={name: digest(body) for name, body in reports.items()},
    )
    files["manifiesto.json"] = encoded(manifest)
    return files, reports


def publish_snapshot(destination: Path, files: dict[str, str]) -> Path:
    destination.mkdir(parents=True, exist_ok=True)
    snapshot = destination / digest(files["manifiesto.json"])
    with TemporaryDirectory(dir=destination) as staging:
        stage = Path(staging)
        for name, body in files.items():
            (stage / name).write_text(body, encoding="utf-8")
        try:
            stage.rename(snapshot)
        except OSError:
            if not snapshot.is_dir():
                raise
            if any((snapshot / name).read_bytes() != body.encode("utf-8")
                   for name, body in files.items()):
                raise ValueError("El snapshot de resultados existente tiene contenido divergente.")
    return snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=Path("data/processed"))
    parser.add_argument("--output", type=Path, default=Path("data/processed/risk-001"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("config") / "v1.json")
    parser.add_argument("--attempted-at", required=True, type=datetime.fromisoformat)
    args = parser.parse_args()
    files, reports = build(args.input, args.config, args.attempted_at)
    snapshot = publish_snapshot(args.output, files)
    publish(args.reports, reports)
    print(f"Resultados internos en {snapshot}")


if __name__ == "__main__":
    main()
