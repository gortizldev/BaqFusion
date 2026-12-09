"""Limpieza e integración reproducible de la muestra de BAQ Fusion."""

import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from .audit import (
    BOOLS, DECIMALS, DOMAINS, EVENT_TYPES, GEO, KEYS, NUMBERS, PEOPLE, TARGETS,
    keyed, load_csv, normalize, number, parsed_date, parsed_hour, population,
    split_list, valid,
)
from .audit_spatial import wgs84
from .confidence import confidence
from .prepare_spatial import CRS, METRIC_CRS, SpatialCatalog

CUTOFF = date(2026, 12, 9)
INSPECTION_DAYS = 365
POPULATION_FIELDS = ("num_hogares", *PEOPLE)
SOURCES = ("inmuebles", "hogares", "eventos_historicos", "estaciones_lluvia", "lluvia_horaria_sep2026")
APPLICABILITY = {
    "distancia_cauce_m": "inundacion",
    "distancia_vegetacion_m": "incendio_forestal",
    "tiene_muro_contencion": "deslizamiento",
}
PROPERTY_FIELDS = (
    "id_inmueble", "codigo_predial", "barrio", "localidad", "latitud", "longitud",
    "id_zona", "tipo_amenaza", "fuente_amenaza", "nivel_amenaza", "distancia_cauce_m",
    "distancia_vegetacion_m", "pendiente_terreno_pct", "uso", "estrato", "tipo_ocupacion",
    "material_predominante", "num_pisos", "anio_construccion_aprox", "estado_estructural",
    "area_construida_m2", "tiene_alcantarillado", "tiene_muro_contencion", "eventos_previos",
    "fecha_ultimo_evento", "avaluo_catastral_cop", "fecha_ultima_visita",
)
EVENT_FIELDS = ("id_evento", "fecha", "tipo_evento", "id_zona", "barrio", "latitud", "longitud",
                "lluvia_mm_24h", *TARGETS, "atendido_por")


def encoded(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True, allow_nan=False) + "\n"


def clean_value(field: str, value: str, cutoff: date) -> tuple[object, str]:
    if not value.strip():
        return None, "desconocido"
    if not valid(field, value):
        return None, "inválido"
    if field in NUMBERS:
        limits = {"estrato": (1, 3), "num_pisos": (1, float("inf")),
                  "anio_construccion_aprox": (1, cutoff.year), "latitud": (-90, 90),
                  "longitud": (-180, 180)}
        lower, upper = limits.get(field, (0, float("inf")))
        val = number(value)
        if not lower <= val <= upper:
            return None, "inválido"
        return (val if field in DECIMALS else int(val)), "disponible"
    if field in BOOLS:
        return value == "True", "disponible"
    if field == "fecha_hora":
        return parsed_hour(value).isoformat(timespec="minutes"), "disponible"
    if field.startswith("fecha"):
        return parsed_date(value).isoformat(), "disponible"
    return value, "disponible"


def typed(row: dict, fields: tuple[str, ...], cutoff: date) -> tuple[dict, dict]:
    data, states = {}, {}
    for field in fields:
        data[field], states[field] = clean_value(field, row[field], cutoff)
    return data, states


def source_records(raw: Path) -> tuple[dict, dict, list[dict], dict]:
    tables, source_positions, trace, counts = {}, {}, [], {}
    for name in SOURCES:
        _, rows = load_csv(raw / f"{name}.csv")
        table, checks = keyed(rows, KEYS[name])
        if checks["filas_sin_clave"] or checks["claves_con_conflicto"]:
            raise ValueError(f"Claves vacías o incompatibles en {name}.")
        if name != "inmuebles" and len(rows) != len(table):
            raise ValueError(f"Claves duplicadas en {name}.")
        counts[name] = len(rows)
        positions = {}
        for ordinal, row in enumerate(rows, start=1):
            key = tuple(row[k] for k in KEYS[name])
            if key in positions:
                trace.append({"operación": "eliminar_duplicado_exacto", "archivo": f"{name}.csv",
                              "registro_origen": ordinal, "registro_conservado": positions[key],
                              "id_inmueble": key[0]})
            else:
                positions[key] = ordinal
        tables[name], source_positions[name] = table, positions
    return tables, source_positions, trace, counts


def social_data(properties: dict, households: dict) -> tuple[dict, dict]:
    audit, groups = population(properties, households)
    if any(audit[k] for k in ("hogares_sin_inmueble", "hogares_con_conteos_no_utilizables",
                              "hogares_con_subgrupo_mayor_que_población")):
        raise ValueError("Integridad poblacional inválida. Revisar antes de publicar agregados.")
    sisben = defaultdict(Counter)
    for household in households.values():
        category = household["grupo_sisben"]
        if category not in DOMAINS["grupo_sisben"]:
            category = "desconocido"
        sisben[household["id_inmueble"]][category] += 1
    results = {}
    for key, row in properties.items():
        group = groups.get(key)
        certified_commercial_zero = row["uso"] == "Comercial" and all(
            number(row[k]) == 0 for k in POPULATION_FIELDS
        )
        state = "disponible" if group else "no_aplica" if certified_commercial_zero else "desconocido"
        values = {k: group[k] if group else 0 if certified_commercial_zero else None for k in POPULATION_FIELDS}
        categories = sisben.get(key[0], {})
        state_social = state
        if group:
            missing = categories.get("Sin encuesta", 0) + categories.get("desconocido", 0)
            state_social = ("desconocido" if missing == group["num_hogares"] else
                            "parcial" if missing else "disponible")
        results[key] = {
            "id_inmueble": key[0], **values, "estado_población": state,
            "estado_social": state_social,
            "hogares_por_grupo_sisben": dict(categories) if group else None,
            "discrepa_del_inmueble": any(values[k] != number(row[k]) for k in POPULATION_FIELDS)
            if state != "desconocido" else None,
        }
    return results, audit


def prepare_properties(tables: dict, positions: dict, catalog: SpatialCatalog,
                       cutoff: date, inspection_days: int, trace: list[dict]) -> tuple[list, list, list]:
    rows, spatial_inputs = [], []
    for key, raw in sorted(tables["inmuebles"].items()):
        source_record = positions["inmuebles"][key]
        context = {"archivo": "inmuebles.csv", "registro_origen": source_record, "id_inmueble": key[0]}
        zone = catalog.zones.get(raw["id_zona"])
        if zone is None or raw["tipo_amenaza"] != zone["tipo_amenaza"]:
            raise ValueError("Inmueble con zona o amenaza referencial inválida.")
        row, point, matches, state, coordinate_evidence = catalog.reconcile(raw)
        if coordinate_evidence is not None:
            trace.append(dict(context, operación="invertir_coordenadas_verificadas", **coordinate_evidence))
        data, fields = typed(row, PROPERTY_FIELDS, cutoff)
        canonical = [name for name in zone["barrios"] if normalize(name) == normalize(row["barrio"])]
        if len(canonical) == 1 and canonical[0] != row["barrio"]:
            data["barrio"] = canonical[0]
            trace.append(dict(context, operación="normalizar_barrio", antes=row["barrio"],
                              después=canonical[0], evidencia="Coincidencia única en el catálogo de la zona declarada."))
        elif len(canonical) != 1:
            fields["barrio"] = "sin_confirmación" if row["barrio"] else "desconocido"
        for field, threat in APPLICABILITY.items():
            if row["tipo_amenaza"] != threat:
                if row[field]:
                    trace.append(dict(context, operación="excluir_valor_no_aplicable", campo=field, antes=row[field]))
                data[field], fields[field] = None, "no_aplica"
        for field in ("codigo_predial", "avaluo_catastral_cop"):
            if data["tipo_ocupacion"] == "Informal" and fields[field] == "desconocido":
                fields[field] = "no_aplica"
        if point is None:
            for field in ("latitud", "longitud"):
                data[field] = None
                fields[field] = "desconocido" if not row[field] else "inválido"
        for field, field_state in fields.items():
            if field_state == "inválido":
                trace.append(dict(context, operación="excluir_valor_inválido", campo=field))
        data["estados_campos"] = fields
        data["registro_origen"] = source_record
        rows.append(data)
        spatial_inputs.append((row, point, matches, state))
    crossings = catalog.crossings(spatial_inputs)
    quality = [
        confidence(row, tables["agregados"][(row["id_inmueble"],)], cross, spatial[3], cutoff, inspection_days)
        for row, cross, spatial in zip(rows, crossings, spatial_inputs)
    ]
    return rows, crossings, quality


def historical_data(events: dict, positions: dict, catalog: SpatialCatalog,
                    cutoff: date) -> tuple[list, list, list]:
    history, experimental, excluded = [], [], []
    for key, row in sorted(events.items()):
        event, states = typed(row, EVENT_FIELDS, cutoff)
        zone = catalog.zones.get(event["id_zona"])
        if zone is None or event["tipo_evento"] not in EVENT_TYPES[zone["tipo_amenaza"]]:
            raise ValueError("Evento con zona o categoría referencial inválida.")
        if event["fecha"] is None or parsed_date(event["fecha"]) > cutoff:
            excluded.append(dict(id_evento=key[0], id_zona=event["id_zona"], fecha=event["fecha"],
                                 registro_origen=positions[key],
                                 motivo="posterior_al_corte" if event["fecha"] else "fecha_no_utilizable"))
            continue
        if any(event[k] is None for k in TARGETS) or (
            event["viviendas_destruidas"] > event["viviendas_afectadas"] or
            event["personas_heridas"] > event["personas_afectadas"]
        ):
            raise ValueError("El histórico contiene etiquetas inválidas.")
        history.append(dict(event, estados_campos=states))
        experimental.append({
            "id_evento": key[0], "fecha": event["fecha"], "id_zona": event["id_zona"],
            "predictoras_calendario": {"mes": parsed_date(event["fecha"]).month},
            "etiquetas": {k: event[k] for k in TARGETS},
            "variables_restringidas": {k: event[k] for k in (
                "lluvia_mm_24h", "tipo_evento", "atendido_por", "barrio", "latitud", "longitud"
            )},
        })
    return history, experimental, excluded


def rainfall_data(tables: dict, catalog: SpatialCatalog, cutoff: date) -> tuple[list, list, list]:
    stations, links = [], []
    for (key,), row in sorted(tables["estaciones_lluvia"].items()):
        station, _ = typed(row, ("id_estacion", "nombre", "latitud", "longitud"), cutoff)
        x, y = station["longitud"], station["latitud"]
        if x is None or y is None or not wgs84(x, y):
            raise ValueError("Estación con coordenadas inválidas.")
        stations.append(station)
        for zone in sorted(split_list(row["zonas_cubiertas"])):
            if zone not in catalog.zones:
                raise ValueError("Estación con zona referencial inválida.")
            links.append({"id_estacion": key, "id_zona": zone})
    observations = []
    for (station, _), row in sorted(tables["lluvia_horaria_sep2026"].items()):
        if (station,) not in tables["estaciones_lluvia"]:
            raise ValueError("Observación sin estación válida.")
        observation, _ = typed(row, ("id_estacion", "fecha_hora", "lluvia_mm"), cutoff)
        timestamp = parsed_hour(row["fecha_hora"])
        if observation["lluvia_mm"] is None or timestamp is None or timestamp.minute != 0:
            raise ValueError("Observación de lluvia con valor u hora inválida.")
        observations.append(observation)
    keys = {(r["id_estacion"], r["fecha_hora"]) for r in observations}
    if len(keys) != len(observations):
        raise ValueError("Horas de lluvia duplicadas tras normalización.")
    return stations, links, observations


def prepare(raw: Path, cutoff: date, inspection_days: int) -> tuple[dict, dict]:
    needed = {GEO, *(f"{name}.csv" for name in SOURCES)}
    if missing := sorted(name for name in needed if not (raw / name).is_file()):
        raise ValueError("Insumos faltantes: " + ", ".join(missing))
    fingerprints = {name: hashlib.sha256((raw / name).read_bytes()).hexdigest() for name in sorted(needed)}
    tables, positions, trace, counts = source_records(raw)
    catalog = SpatialCatalog(json.loads((raw / GEO).read_text(encoding="utf-8-sig")))
    aggregates, audit_population = social_data(tables["inmuebles"], tables["hogares"])
    tables["agregados"] = aggregates
    properties, crossings, quality = prepare_properties(tables, positions, catalog, cutoff, inspection_days, trace)
    history, experimental, excluded = historical_data(
        tables["eventos_historicos"], positions["eventos_historicos"], catalog, cutoff
    )
    stations, links, observations = rainfall_data(tables, catalog, cutoff)
    integration = [
        {"id_inmueble": row["id_inmueble"], "id_zona_declarada": row["id_zona"],
         "tipo_amenaza": row["tipo_amenaza"], "localidad": row["localidad"], "barrio": row["barrio"],
         "población": aggregates[(row["id_inmueble"],)], "cruce": cross}
        for row, cross in zip(properties, crossings)
    ]
    artifacts = {
        "inmuebles.json": properties, "hogares_agregados.json": list(dict(sorted(aggregates.items())).values()),
        "zonas.json": list(catalog.zones.values()),
        "zonas_amenaza.geojson": {"type": "FeatureCollection", "features": catalog.features},
        "eventos_historicos.json": history, "eventos_excluidos.json": excluded,
        "eventos_ml.json": experimental, "estaciones_lluvia.json": stations,
        "estaciones_zonas.json": links, "precipitaciones.json": observations,
        "calidad_información.json": quality, "integración_territorial.json": integration,
        "trazabilidad.json": trace,
    }
    stats = {
        "versión": 1, "fecha_corte": cutoff.isoformat(), "vigencia_inspección_días": inspection_days,
        "reciente_desde_año": cutoff.year, "crs_intercambio": f"EPSG:{CRS}", "crs_métrico": f"EPSG:{METRIC_CRS}",
        "filas_entrada": counts,
        "filas_salida": {name: len(rows["features"]) if name.endswith(".geojson") else len(rows)
                         for name, rows in artifacts.items()},
        "transformaciones": dict(Counter(t["operación"] for t in trace)),
        "población": {"totales": dict(num_hogares=counts["hogares"], **audit_population["totales_hogares_vinculados"]),
                      "discrepancias": audit_population["inmuebles_con_discrepancia"],
                      "estados": dict(Counter(a["estado_población"] for a in aggregates.values()))},
        "calidad": {field: dict(Counter(r[field] for r in quality)) for field in (
            "estado_coordenadas", "estado_estructural_datos", "estado_social",
            "estado_inspección", "estado_temporal", "estado_geoespacial"
        )},
        "motivos_calidad": dict(Counter(reason for r in quality for reason in r["motivos"])),
        "construcciones_recientes": sum(r["construcción_reciente"] for r in quality),
        "recientes_pendientes_inspección": sum(r["reciente_pendiente_inspección"] for r in quality),
        "cruce": {"fuera_de_zona_declarada": sum(r["estado_cruce"] in {"sin_coincidencia", "solo_otras_zonas"} for r in crossings),
                  "múltiples_zonas": sum(r["múltiples_zonas"] for r in crossings),
                  "múltiples_polígonos": sum(r["múltiples_polígonos"] for r in crossings),
                  "nivel_sin_coincidencia": sum(r["nivel_declarado_coincide"] is False for r in crossings)},
        "eventos_excluidos": dict(Counter(r["motivo"] for r in excluded)),
        "inmuebles_por_amenaza": dict(Counter(r["tipo_amenaza"] for r in properties)),
        "datos_sintéticos": True,
        "huellas_origen_sha256": fingerprints,
    }
    if any(hashlib.sha256((raw / name).read_bytes()).hexdigest() != digest
           for name, digest in fingerprints.items()):
        raise ValueError("Un insumo cambió durante la preparación.")
    return artifacts, stats


def publish(directory: Path, files: dict[str, str]) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=directory) as staging:
        for name, body in files.items():
            (Path(staging) / name).write_text(body, encoding="utf-8")
        for name in files:
            (Path(staging) / name).replace(directory / name)


def main() -> None:
    from .prepare_report import reports

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=Path("data/raw"))
    parser.add_argument("--output", type=Path, default=Path("data/processed"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    parser.add_argument("--cutoff", type=date.fromisoformat, default=CUTOFF)
    parser.add_argument("--inspection-days", type=int, default=INSPECTION_DAYS)
    args = parser.parse_args()
    raw_dir, output, report_dir = (p.resolve() for p in (args.raw, args.output, args.reports))
    if output == report_dir or any(p.is_relative_to(raw_dir) for p in (output, report_dir)):
        parser.error("Usa directorios de salida distintos y fuera de los originales.")
    if args.inspection_days < 0:
        parser.error("La vigencia de inspección debe ser no negativa.")
    try:
        artifacts, stats = prepare(raw_dir, args.cutoff, args.inspection_days)
    except (KeyError, TypeError, ValueError, OSError, csv.Error) as exc:
        if isinstance(exc, ValueError) and str(exc).startswith("Insumos faltantes:"):
            parser.exit(2, str(exc) + "\n")
        parser.exit(2, "Preparación detenida. Revisa el formato y la integridad de los insumos.\n")
    files = {name: encoded(rows) for name, rows in artifacts.items()}
    manifest = dict(stats, archivos_sha256={k: hashlib.sha256(v.encode("utf-8")).hexdigest() for k, v in files.items()})
    files["manifiesto.json"] = encoded(manifest)
    publish(output, files)
    publish(report_dir, reports(stats))
    print("DATA-002 completada. Se generaron los conjuntos y los informes agregados.")


if __name__ == "__main__":
    main()
