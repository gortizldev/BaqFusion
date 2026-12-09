"""Carga de PLAN-001 y verificación de referencias con DATA-002 y RISK-001."""

import hashlib
import json
from pathlib import Path

from intelligence.prevention_planner.catalog import VERSION
from intelligence.risk_engine.feature_provider import Data002Provider, index

FILES = {
    "catalogo.json", "cola_inspecciones.json", "decisiones.json", "indicadores.json",
    "planes.json", "planes_arch001.json", "ranking_preventivo.json", "resumen_costos.json",
}


def load_plan(path: Path, provider: Data002Provider, risk: dict, risk_hash: str) -> tuple[dict, str]:
    raw = (path / "manifiesto.json").read_bytes()
    manifest = json.loads(raw)
    expected = dict(version_esquema=1, version_contrato="1.0.0", version_plan=VERSION,
                    datos_sinteticos=True, fecha_corte=provider.cutoff.isoformat(),
                    snapshot_data=provider.snapshot, manifiesto_risk_sha256=risk_hash,
                    version_risk=risk["version_modelo"],
                    versiones_configuracion_risk=risk["versiones_configuracion"],
                    cardinalidad=dict(inmuebles=len(provider.properties), pares=len(provider.pairs()),
                                     zonas=len(provider.zones)))
    if (any(manifest.get(key) != value for key, value in expected.items())
            or manifest["archivos_sha256"].keys() != FILES):
        raise ValueError("Manifiesto PLAN-001 incompatible con DATA-002 o RISK-001.")
    tables = {}
    for name in sorted(FILES):
        body = (path / name).read_bytes()
        if hashlib.sha256(body).hexdigest() != manifest["archivos_sha256"][name]:
            raise ValueError(f"Huella PLAN-001 inválida: {name}.")
        tables[name.removesuffix(".json")] = json.loads(body)

    plans = index(tables["planes"], "id_plan")
    candidates = index(tables["ranking_preventivo"], "id_intervencion")
    catalog = index(tables["catalogo"], "id")
    decisions = index(tables["decisiones"], "id_inmueble", "tipo_amenaza", "id_medida")
    pairs = set(provider.pairs())
    expected_decisions = {(identifier, threat, code) for identifier, threat in pairs
                          for code, measure in catalog.items()
                          if measure["cola"] == "preventiva" and threat in measure["amenazas"]}
    if decisions.keys() != expected_decisions:
        raise ValueError("Decisiones de elegibilidad PLAN-001 incompletas.")
    membership = index(
        [dict(id_intervencion=row["id_intervencion"], id_plan=key, candidata=row)
         for key, plan in plans.items() for row in plan["intervenciones"]], "id_intervencion")
    if (membership.keys() != candidates.keys()
            or sorted(plan["id_zona"] for plan in plans.values()) != sorted(provider.zones)):
        raise ValueError("Planes y candidatas PLAN-001 inconsistentes.")
    eligible = {}
    reviews = set()
    for (identifier, threat, code), decision in decisions.items():
        zone = provider.properties[identifier]["id_zona"]
        measure = catalog[code]
        target = identifier if measure["alcance"] == "individual" else zone
        candidate_id = f"{zone}:{threat}:{code}:{target}"
        if decision["id_zona"] != zone:
            raise ValueError("Decisión fuera de la zona declarada.")
        if decision["estado"] in {"aplicable", "requiere_revision_tecnica"}:
            eligible.setdefault(candidate_id, set()).add(identifier)
        if decision["estado"] == "requiere_revision_tecnica":
            reviews.add(candidate_id)
    if eligible.keys() - candidates.keys():
        raise ValueError("Decisiones elegibles sin candidata PLAN-001.")
    for identifier, row in candidates.items():
        measure = catalog[row["id_medida"]]
        zone, threat, code, target = (row[k] for k in ("id_zona", "tipo_amenaza", "id_medida", "objetivo"))
        local_fields = {"dependencias", "compatible_con", "incompatible_con", "restricciones",
                        "informacion_para_ejecucion", "categoria", "version", "estado_validacion"}
        plan_row = membership[identifier]["candidata"]
        if (identifier != f"{zone}:{threat}:{code}:{target}"
                or row["clave_costo"] != f"{zone}:{code}:{target}"
                or zone != plans[membership[identifier]["id_plan"]]["id_zona"]
                or threat not in measure["amenazas"]
                or row["alcance"] != measure["alcance"]
                or row["componente_potencial"] != measure["componente"]
                or row["condiciones_previas"] != measure["condiciones"]
                or any(row[field] != measure[field] for field in local_fields)
                or ((measure["revision_profesional"] or identifier in reviews)
                    and not row["revision_profesional"])
                or any(row[field] != value for field, value in plan_row.items())
                or (row["alcance"] != "individual" and target != zone)
                or sorted(row["inmuebles_objetivo"]) != sorted(eligible.get(identifier, ()))):
            raise ValueError("Candidata PLAN-001 incompatible con sus decisiones y alcance.")
    return dict(plans=plans, catalog=catalog, candidates=candidates, membership=membership), hashlib.sha256(raw).hexdigest()
