"""Verificación de integridad y correspondencia con el lote RISK-001."""

import hashlib
import json
from datetime import datetime
from pathlib import Path

from intelligence.risk_engine.configuration import parse_configurations
from intelligence.risk_engine.engine import VERSION as MODEL
from intelligence.risk_engine.feature_provider import Data002Provider, index
from intelligence.risk_engine.inspection import VERSION as INSPECTION, quality_dto
from intelligence.risk_engine.ranking import rank

FILES = {
    "evaluaciones.json", "factores_explicativos.json", "ranking.json",
    "prioridades_inspeccion.json", "indicadores.json", "configuracion.json",
}


def load_risk(path: Path, provider: Data002Provider) -> tuple[dict, str, list[dict], dict, dict]:
    raw = (path / "manifiesto.json").read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    manifest = json.loads(raw)
    pairs = set(provider.pairs())
    if (type(manifest["version_esquema"]) is not int or manifest["version_esquema"] != 1
            or manifest["version_contrato"] != "1.0.0" or manifest["version_modelo"] != MODEL
            or manifest["version_reglas_inspeccion"] != INSPECTION or manifest["datos_sinteticos"] is not True
            or manifest["snapshot"] != provider.snapshot or manifest["fecha_corte"] != provider.cutoff.isoformat()
            or manifest["inmuebles"] != len(provider.properties) or manifest["pares"] != len(pairs)
            or manifest["archivos_sha256"].keys() != FILES
            or datetime.fromisoformat(manifest["fecha_evaluacion"]).utcoffset() is None):
        raise ValueError("Manifiesto RISK-001 incompatible con DATA-002.")
    tables = {}
    for name, expected in sorted(manifest["archivos_sha256"].items()):
        body = (path / name).read_bytes()
        if hashlib.sha256(body).hexdigest() != expected:
            raise ValueError(f"Huella RISK-001 inválida: {name}.")
        tables[name] = body
    config = parse_configurations(tables.pop("configuracion.json").decode("utf-8"))
    versions = manifest["versiones_configuracion"]
    if {key: value.version for key, value in config.items()} != versions:
        raise ValueError("Versiones de configuración RISK-001 inconsistentes.")
    tables = {name: json.loads(body) for name, body in tables.items()}
    evaluated = index(tables["evaluaciones.json"], "id_inmueble", "tipo_amenaza")
    factors = index(tables["factores_explicativos.json"], "id_inmueble", "tipo_amenaza")
    inspections = index(tables["prioridades_inspeccion.json"], "id_inmueble")
    ranked = tables["ranking.json"]
    if (evaluated.keys() != pairs or factors.keys() != pairs or inspections.keys() != provider.properties.keys()
            or ranked != rank(evaluated.values())):
        raise ValueError("Claves, cardinalidad u orden de RISK-001 inconsistentes.")
    for identifier, row in inspections.items():
        if row != dict(id_inmueble=identifier, **quality_dto(provider.quality[identifier])):
            raise ValueError("Prioridad de inspección incompatible con DATA-002.")
    for key, row in evaluated.items():
        score, level, state = row["puntaje"], row["nivel"], row["estado_evaluacion"]
        if state == "evaluable":
            valid = (type(score) in (int, float) and 0 <= score <= 100
                     and level == config[key[1]].classify(score) and row["motivo_evaluacion"] is None)
        else:
            valid = state == "no_evaluable" and score is None and level is None and bool(row["motivo_evaluacion"])
        originals = factors[key]["factores"]
        factor_dtos = [{k: v for k, v in f.items()
                        if k not in {"valor_observado", "unidad", "transformacion", "contribucion_componente"}}
                       for f in originals]
        if (not valid or row["version_modelo"] != MODEL or row["version_configuracion"] != versions[key[1]]
                or factors[key]["version_configuracion"] != versions[key[1]]
                or row["fecha_evaluacion"] != manifest["fecha_evaluacion"] or row["factores"] != factor_dtos
                or row["calidad"] != quality_dto(provider.quality[key[0]])):
            raise ValueError("Evaluación o factores RISK-001 inconsistentes.")
    return manifest, digest, ranked, factors, inspections
