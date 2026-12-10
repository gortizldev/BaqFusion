"""Comprueba las relaciones entre los artefactos recién generados."""

from hashlib import sha256
import json

from .risk_engine.feature_provider import Data002Provider, index

REFERENCE = {
    "inmuebles": 910, "personas": 4560, "zonas": 14, "pares": 929,
    "evaluables": 891, "no_evaluables": 38, "altas": 28, "criticas": 0,
    "candidatas": 1252, "variantes": 18, "escenarios_opt": 17,
    "eventos": 139, "modelos": 4, "registros_horarios": 2880, "episodios": 23,
}


def read(path):
    return json.loads(path.read_bytes())


def require(condition, description):
    if not condition:
        raise ValueError(f"Verificación de integración: {description}.")


def provenance(paths, manifests, raw):
    fingerprints = {label: sha256((path / "manifiesto.json").read_bytes()).hexdigest()
                    for label, path in paths.items()}
    data = manifests["DATA-002"]
    snapshot = "DATA-002-v1:" + fingerprints["DATA-002"]
    require(all(raw.get(name) == hash_ for name, hash_ in data["huellas_origen_sha256"].items()),
            "DATA-002 debe referenciar los archivos originales auditados")
    for label in ("RISK-001", "RAIN-001"):
        if label in paths:
            require(manifests[label]["snapshot"] == snapshot, f"linaje DATA-002 → {label}")
    for label, dependencies in (
        ("PLAN-001", ("RISK-001",)),
        ("SIM-001", ("RISK-001", "PLAN-001")),
        ("OPT-001", ("RISK-001", "PLAN-001", "SIM-001")),
    ):
        manifest = manifests[label]
        require(manifest["snapshot_data"] == snapshot, f"linaje DATA-002 → {label}")
        for dependency in dependencies:
            short = dependency.split("-")[0].lower()
            require(manifest[f"manifiesto_{short}_sha256"] == fingerprints[dependency],
                    f"linaje {dependency} → {label}")
    require(manifests["PLAN-001"]["entradas_sha256"]["costos_referencia.csv"]
            == raw["costos_referencia.csv"], "PLAN-001 debe referenciar los costos originales")
    if "ML-001" in paths:
        require(manifests["ML-001"]["dataset"]["manifiesto_sha256"] == fingerprints["DATA-002"],
                "linaje DATA-002 → ML-001")


def verify_baseline(scenario, risk, population, label, *, control=False):
    rows = index(scenario["comparisons"], "id_inmueble", "tipo_amenaza")
    require(rows.keys() == risk.keys(), f"{label} debe evaluar el mismo universo de pares")
    for key, row in rows.items():
        original = risk[key]
        fields = ("puntaje", "nivel", "estado")
        initial = (original["puntaje"], original["nivel"], original["estado_evaluacion"])
        require(tuple(row[f"{field}_antes"] for field in fields) == initial,
                f"{label} debe reproducir el baseline de RISK-001")
        if control:
            require(tuple(row[f"{field}_despues"] for field in fields) == initial,
                    f"{label} debe conservar el baseline sin medidas")
    people = scenario["indicators"]["poblacion"]
    require(people["antes"] == population == people["restante_en_origen"] + people["trasladada"],
            f"{label} debe conservar la población")


def verify_results(paths, manifests, reports, raw, source):
    from jsonschema import Draft202012Validator, FormatChecker

    provenance(paths, manifests, raw)
    schema = read(source / "contracts/schemas/v1/catalogo.schema.json")
    dto_counts = {}

    def dto(name, instance):
        validator = Draft202012Validator(dict(schema, **{"$ref": f"#/$defs/{name}"}),
                                         format_checker=FormatChecker())
        error = next(validator.iter_errors(instance), None)
        if error is not None:
            raise ValueError(f"DTO {name} inválido en {error.json_path} ({error.validator}).")
        dto_counts[name] = dto_counts.get(name, 0) + 1

    data = paths["DATA-002"]
    manifest = manifests["DATA-002"]
    provider = Data002Provider(data)
    zones, properties, population = provider.zones, provider.properties, provider.people
    audit_population = read(reports / "DATA-001.json")["población"]["totales_hogares_vinculados"]
    for field in ("num_personas", "menores_5", "adultos_mayores", "personas_discapacidad"):
        require(sum(row[field] or 0 for row in population.values()) == audit_population[field]
                == manifest["población"]["totales"][field], f"conservación de {field} desde DATA-001")
    people = audit_population["num_personas"]
    events = index(read(data / "eventos_historicos.json"), "id_evento")
    observations = index(read(data / "precipitaciones.json"), "id_estacion", "fecha_hora")

    risk_path = paths["RISK-001"]
    risk = index(read(risk_path / "evaluaciones.json"), "id_inmueble", "tipo_amenaza")
    require(risk.keys() == set(provider.pairs()), "pares de riesgo y universo de DATA-002")
    for row in risk.values():
        dto("EvaluacionRiesgo", row)
    for row in read(risk_path / "ranking.json"):
        dto("EntradaRanking", row)
    plan = paths["PLAN-001"]
    dto("Planes", read(plan / "planes_arch001.json"))
    plan_report = read(reports / "PLAN-001.json")
    require(plan_report["cobertura"]["personas"] == people
            and plan_report["cobertura"]["inmuebles"] == len(properties),
            "cobertura del lote de referencia deduplicada por inmueble")

    sim = paths["SIM-001"]
    maps = sorted(sim.glob("*-mapa.json"))
    for path in maps:
        name = path.name.removesuffix("-mapa.json")
        verify_baseline(read(sim / f"{name}.json"), risk, people, name, control=name.startswith("baseline-"))
        projected = read(path)["arch001"]
        if projected is not None:
            dto("Simulacion", projected)

    opt = paths["OPT-001"]
    catalog = read(opt / "catalogo.json")
    candidates = index(read(plan / "ranking_preventivo.json"), "id_intervencion")
    inspections = index(read(plan / "cola_inspecciones.json"), "clave_costo")
    require(catalog.keys() == candidates.keys() | inspections.keys(),
            "Optimizer debe conservar el catálogo de candidatas e inspecciones del Planner")
    scenarios = read(reports / "OPT-001.json")["escenarios"]
    for name in scenarios:
        portfolio = read(opt / f"{name}.json")
        for algorithm in ("milp", "voraz"):
            details = portfolio[algorithm]
            result = details["resultado"]
            projected = details["proyeccion"]
            ids = result["ids"]
            require(result["feasible"] and len(set(ids)) == len(ids) and set(ids) <= catalog.keys()
                    and result["cost"] <= projected["presupuesto_cop"]
                    and set(ids) == {row["id_intervencion"] for row in details["seleccion"]},
                    f"cartera factible y deduplicada de {name}/{algorithm}")
            verify_baseline(details["escenario"], risk, people, f"{name}/{algorithm}")
            if projected["arch001"] is not None:
                dto("Optimizacion", projected["arch001"])

    observed = dict(inmuebles=len(properties), personas=people, zonas=len(zones), pares=len(risk),
                    evaluables=sum(row["puntaje"] is not None for row in risk.values()),
                    no_evaluables=sum(row["puntaje"] is None for row in risk.values()),
                    altas=sum(row["nivel"] == "alto" for row in risk.values()),
                    criticas=sum(row["nivel"] == "critico" for row in risk.values()),
                    candidatas=len(candidates), variantes=len(maps),
                    escenarios_opt=len(scenarios), eventos=len(events), registros_horarios=len(observations))
    if "RAIN-001" in paths:
        rain = paths["RAIN-001"]
        monitoring = read(rain / "monitoreo_arch001.json")
        dto("Monitoreo", monitoring)
        observed["episodios"] = len(read(rain / "alertas.json")["episodios_al_corte"])
        require(monitoring["paginacion"]["total"] == len(observations), "cardinalidad del replay")
    if "ML-001" in paths:
        observed["modelos"] = len(manifests["ML-001"]["models"])
    comparison = {name: dict(referencia=expected, observado=observed.get(name))
                  for name, expected in REFERENCE.items()}
    differences = [name for name, actual in observed.items() if actual != REFERENCE[name]]
    return dict(comparacion=comparison, diferencias=differences, dto_validados=dto_counts)
