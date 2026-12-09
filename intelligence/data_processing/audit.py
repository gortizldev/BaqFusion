"""Auditoría agregada y de solo lectura del sample Territorio Previene."""

import argparse
import csv
import json
import math
import unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from statistics import median
from zipfile import BadZipFile

from openpyxl import load_workbook

from .audit_spatial import audit_spatial
from .audit_report import ASSESSMENT

KEYS = {
    "inmuebles": ("id_inmueble",),
    "hogares": ("id_hogar",),
    "estaciones_lluvia": ("id_estacion",),
    "eventos_historicos": ("id_evento",),
    "costos_referencia": ("intervencion", "unidad"),
    "diccionario_de_datos": ("archivo", "campo"),
    "lluvia_horaria_sep2026": ("id_estacion", "fecha_hora"),
}
GEO = "zonas_amenaza.geojson"
BOOK = "sample_datos_reto_prevencion.xlsx"
THREATS = ("inundacion", "deslizamiento", "incendio_forestal")
PEOPLE = ("num_personas", "menores_5", "adultos_mayores", "personas_discapacidad")
EVENT_TYPES = {
    "inundacion": {"Inundación", "Arrastre por corriente", "Encharcamiento"},
    "deslizamiento": {"Deslizamiento", "Agrietamiento de viviendas", "Caída de muro"},
    "incendio_forestal": {"Incendio de cobertura vegetal", "Incendio que alcanzó viviendas"},
}
TARGETS = ("viviendas_afectadas", "viviendas_destruidas", "personas_afectadas", "personas_heridas")
UNITS = {
    "latitud": "grados", "longitud": "grados", "distancia_cauce_m": "m",
    "distancia_vegetacion_m": "m", "pendiente_terreno_pct": "%", "area_construida_m2": "m²",
    "avaluo_catastral_cop": "COP", "costo_referencia_cop": "COP por unidad",
    "lluvia_mm_24h": "mm/24 h", "lluvia_mm": "mm/h", "umbral_lluvia_mm_h": "mm/h",
}
DOMAINS = {
    "tipo_amenaza": set(THREATS), "nivel_amenaza": {"alta", "media", "baja"},
    "uso": {"Residencial", "Mixto", "Comercial"}, "tipo_ocupacion": {"Formal", "Informal"},
    "material_predominante": {"Bloque/concreto", "Bahareque", "Madera", "Materiales recuperados", "Mixto"},
    "estado_estructural": {"Bueno", "Regular", "Malo"}, "jefe_hogar_sexo": {"F", "M"},
    "jefe_hogar_rango_edad": {"18-28", "29-45", "46-60", "60+"},
    "grupo_sisben": {"A", "B", "C", "D", "Sin encuesta"},
    "tenencia": {"Propia", "Arriendo", "Posesión sin título", "Familiar/cedida"},
    "canal_contacto_preferido": {"WhatsApp", "Llamada", "SMS", "Visita presencial"},
    "tipo_evento": set().union(*EVENT_TYPES.values()),
}
NUMBERS = set(UNITS) | set(PEOPLE) | set(TARGETS) | {
    "num_hogares", "estrato", "num_pisos", "anio_construccion_aprox", "eventos_previos",
}
DECIMALS = {"latitud", "longitud", "pendiente_terreno_pct", "lluvia_mm_24h", "lluvia_mm"}
BOOLS = {"tiene_alcantarillado", "tiene_muro_contencion", "acepta_notificaciones"}


def number(value):
    try:
        val = float(value)
        return val if math.isfinite(val) else None
    except (ValueError, TypeError):
        return None


def parsed_date(value):
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def parsed_hour(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d %H:%M")
    except (TypeError, ValueError):
        return None


def column_type(field):
    if field == "fecha_hora":
        return "AAAA-MM-DD HH:MM"
    if field.startswith("fecha"):
        return "AAAA-MM-DD"
    if field in BOOLS:
        return "booleano True/False"
    if field in NUMBERS:
        return "decimal" if field in DECIMALS else "entero"
    return "categoría" if field in DOMAINS else "texto"


def valid(field, value):
    if field == "fecha_hora":
        return parsed_hour(value) is not None
    if field.startswith("fecha"):
        return parsed_date(value) is not None
    if field in NUMBERS:
        val = number(value)
        return val is not None and (field in DECIMALS or val.is_integer())
    if field in BOOLS:
        return value in {"True", "False"}
    return field not in DOMAINS or value in DOMAINS[field]


def profile(columns, rows):
    result = {}
    for field in columns:
        counts = Counter(row.get(field, "") for row in rows)
        missing = counts.pop("", 0)
        item = {
            "tipo_validado": column_type(field),
            "tipos_observados": dict(Counter(
                column_type(field) if valid(field, value) else "fuera_de_esquema"
                for value in counts.elements()
            ) + Counter({"vacío": missing})),
            "unidad": UNITS.get(field),
            "faltantes": missing,
            "valores_distintos_no_vacíos": len(counts),
            "fuera_de_esquema": sum(n for value, n in counts.items() if not valid(field, value)),
        }
        if field in DOMAINS and field not in {"jefe_hogar_sexo", "jefe_hogar_rango_edad", "grupo_sisben", "tenencia", "canal_contacto_preferido"}:
            item["frecuencias_del_dominio"] = {value: counts[value] for value in sorted(DOMAINS[field])}
        result[field] = item
    return result


def load_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source, strict=True)
        columns = next(reader)
        if len(columns) != len(set(columns)) or not all(columns):
            raise ValueError("Encabezado CSV inválido")
        rows = []
        for values in reader:
            if len(values) != len(columns):
                raise ValueError("Ancho de fila CSV inválido")
            rows.append(dict(zip(columns, values)))
    return columns, rows


def keyed(rows, keys):
    """Retiene una copia exacta, excluye claves vacías y grupos en conflicto."""
    groups = defaultdict(set)
    counts = Counter()
    missing = 0
    for row in rows:
        key = tuple(row[field] for field in keys)
        if not all(value.strip() for value in key):
            missing += 1
            continue
        counts[key] += 1
        groups[key].add(tuple(row.items()))
    return (
        {key: dict(next(iter(group))) for key, group in groups.items() if len(group) == 1},
        {
            "columnas": keys, "claves_distintas": len(groups), "filas_sin_clave": missing,
            "claves_repetidas": sum(n > 1 for n in counts.values()),
            "filas_excedentes_por_clave": sum(n - 1 for n in counts.values()),
            "claves_con_conflicto": sum(len(group) > 1 for group in groups.values()),
        },
    )


def normalize(value):
    return " ".join(unicodedata.normalize("NFC", value).casefold().split())


def workbook_report(path, tables):
    book = load_workbook(path, read_only=True, data_only=True)
    report = {}
    try:
        for sheet in book:
            cells = list(sheet.values)
            if sheet.title == "LEEME":
                report[sheet.title] = {"filas_no_vacías": sum(any(v is not None for v in row) for row in cells)}
                continue
            table = tables.get("diccionario_de_datos" if sheet.title == "diccionario" else sheet.title)
            columns = tuple(str(value) for value in cells[0]) if cells else ()
            info = {"filas": max(0, len(cells) - 1), "columnas": columns}
            if table:
                csv_columns, csv_rows = table
                info["encabezado_coincide"] = tuple(csv_columns) == columns
                if info["encabezado_coincide"]:
                    def canonical(field, value):
                        if value is None or value == "":
                            return ""
                        if field in NUMBERS and (val := number(value)) is not None:
                            return val
                        if isinstance(value, datetime):
                            return value.isoformat(sep=" ", timespec="minutes") if field == "fecha_hora" else value.date().isoformat()
                        return str(value).strip()

                    left = Counter(tuple(canonical(k, r[k]) for k in columns) for r in csv_rows)
                    right = Counter(tuple(canonical(k, v) for k, v in zip(columns, r)) for r in cells[1:])
                    info["filas_solo_csv"] = sum((left - right).values())
                    info["filas_solo_excel"] = sum((right - left).values())
                    if sheet.title == "inmuebles" and "codigo_predial" in columns:
                        predial = columns.index("codigo_predial")
                        info["celdas_codigo_predial_numéricas"] = sum(
                            isinstance(row[predial], (int, float)) for row in cells[1:]
                        )
            report[sheet.title] = info
    finally:
        book.close()
    return report


def summary(values):
    data = [v for v in values if v is not None]
    return {"n": len(data), "mín": min(data), "mediana": median(data), "máx": max(data)} if data else {"n": 0}


def split_list(value):
    return {part.strip() for part in value.split(",") if part.strip()}


def population(properties, households):
    totals = Counter()
    per_property = defaultdict(Counter)
    orphans = invalid = 0
    for row in households.values():
        key = (row["id_inmueble"],)
        orphans += key not in properties
        values = {field: number(row[field]) for field in PEOPLE}
        if any(v is None or v < 0 or not v.is_integer() for v in values.values()):
            invalid += 1
            continue
        totals.update({k: int(v) for k, v in values.items()})
        if key in properties:
            per_property[key].update({k: int(v) for k, v in values.items()})
            per_property[key]["num_hogares"] += 1
    return {
        "hogares_con_clave_utilizable": len(households), "hogares_sin_inmueble": orphans,
        "hogares_con_conteos_no_utilizables": invalid,
        "totales_hogares": dict(totals),
        "totales_hogares_vinculados": {field: sum(group[field] for group in per_property.values()) for field in PEOPLE},
        "inmuebles_sin_hogares_utilizables": len(properties.keys() - per_property.keys()),
        "inmuebles_residenciales_o_mixtos_sin_hogares_utilizables": sum(
            r["uso"] in {"Residencial", "Mixto"} and key not in per_property
            for key, r in properties.items()
        ),
        "inmuebles_con_discrepancia": {
            field: sum(number(r[field]) != per_property[k][field] for k, r in properties.items())
            for field in (*PEOPLE, "num_hogares")
        },
        "hogares_con_subgrupo_mayor_que_población": sum(
            any((number(r[k]) or 0) > (number(r["num_personas"]) or 0) for k in PEOPLE[1:])
            for r in households.values()
        ),
    }, per_property


def historical(events, zones, cutoff):
    observed = [parsed_date(row["fecha"]) for row in events]
    known_dates = [d for d in observed if d is not None]
    return {
        "fecha_mín": min(known_dates).isoformat() if known_dates else None,
        "fecha_máx": max(known_dates).isoformat() if known_dates else None,
        "filas_posteriores_al_corte": sum(d > cutoff for d in known_dates),
        "filas_por_año": dict(Counter(d.year for d in known_dates)),
        "zonas_con_eventos": len({row["id_zona"] for row in events if row["id_zona"] in zones}),
        "combinaciones_zona_día": len({(row["id_zona"], row["fecha"]) for row in events if parsed_date(row["fecha"])}),
        "combinaciones_día": len(set(known_dates)),
        "tipos": dict(Counter(row["tipo_evento"] for row in events if row["tipo_evento"] in DOMAINS["tipo_evento"])),
        "impactos": {
            field: {
                **summary(number(row[field]) for row in events),
                "ceros": sum(number(row[field]) == 0 for row in events),
                "distintos": len({v for row in events if (v := number(row[field])) is not None}),
            }
            for field in TARGETS
        },
        "destruidas_superan_afectadas": sum(
            (number(r["viviendas_destruidas"]) or 0) > (number(r["viviendas_afectadas"]) or 0) for r in events
        ),
        "heridos_superan_personas_afectadas": sum(
            (number(r["personas_heridas"]) or 0) > (number(r["personas_afectadas"]) or 0) for r in events
        ),
    }


def rainfall(rows, stations):
    start = datetime(2026, 9, 1)
    expected = {start + timedelta(hours=h) for h in range(30 * 24)}
    observed = defaultdict(set)
    for row in rows:
        observed[row["id_estacion"]].add(parsed_hour(row["fecha_hora"]))
    return {
        "horas_esperadas_por_estación": len(expected),
        "horas_faltantes": sum(len(expected - observed[station]) for station, in stations),
        "filas_fuera_de_calendario_horario": sum(parsed_hour(row["fecha_hora"]) not in expected for row in rows),
        "lluvia": summary(number(row["lluvia_mm"]) for row in rows),
    }


def audit(raw, cutoff):
    required = {GEO, BOOK, *(f"{name}.csv" for name in KEYS)}
    available = {p.name for p in raw.iterdir() if p.is_file()} if raw.is_dir() else set()
    if missing := required - available:
        raise ValueError("Insumos faltantes: " + ", ".join(sorted(missing)))
    tables = {name: load_csv(raw / f"{name}.csv") for name in KEYS}
    inventory = {}
    unique = {}
    for name, (columns, rows) in tables.items():
        unique[name], key_info = keyed(rows, KEYS[name])
        inventory[f"{name}.csv"] = {
            "formato": "CSV UTF-8", "filas": len(rows), "columnas": profile(columns, rows),
            "clave": key_info, "duplicados_exactos_excedentes": len(rows) - len({tuple(r.values()) for r in rows}),
        }
    document = json.loads((raw / GEO).read_text(encoding="utf-8-sig"))
    attributes = [f["properties"] for f in document["features"]]
    geo_rows = [{k: "" if v is None else str(v) for k, v in row.items()} for row in attributes]
    fields = sorted({k for r in geo_rows for k in r})
    _, feature_keys = keyed([{f: r.get(f, "") for f in fields} for r in geo_rows], ("id_zona", "elemento"))
    feature_keys["interpretación"] = "Par diagnóstico, no PK; distingue cauce y zona, pero la zona tiene dos niveles"
    inventory[GEO] = {
        "formato": "GeoJSON FeatureCollection", "filas": len(attributes),
        "columnas": profile(fields, geo_rows), "repetición_id_zona_elemento": feature_keys,
        "duplicados_exactos_excedentes": len(attributes) - len({
            json.dumps(f, sort_keys=True) for f in document["features"]
        }),
    }
    inventory[BOOK] = {"formato": "XLSX", "hojas": workbook_report(raw / BOOK, tables)}
    props = unique["inmuebles"]
    rows = list(props.values())
    zones = defaultdict(set)
    zone_neighborhoods = defaultdict(set)
    zone_localities = defaultdict(set)
    for row in attributes:
        if row["elemento"] == "zona":
            zones[row["id_zona"]].add(row["tipo_amenaza"])
            zone_neighborhoods[row["id_zona"]].update(split_list(row["barrios"]))
            zone_localities[row["id_zona"]].add(row["localidad"])

    events = list(unique["eventos_historicos"].values())
    stations = unique["estaciones_lluvia"]
    rain = tables["lluvia_horaria_sep2026"][1]
    spatial, point_status = audit_spatial(document, rows, events, list(stations.values()))
    pop, by_property = population(props, unique["hogares"])
    quality = Counter()
    for idx, row in enumerate(rows):
        year = number(row["anio_construccion_aprox"])
        last_visit = parsed_date(row["fecha_ultima_visita"])
        last_event = parsed_date(row["fecha_ultimo_evento"])
        key = row["id_zona"]
        neighborhoods = zone_neighborhoods.get(key, set())
        quality["barrio_distinto_al_catálogo"] += bool(neighborhoods) and row["barrio"] not in neighborhoods
        quality["barrio_resoluble_por_normalización"] += row["barrio"] not in neighborhoods and normalize(row["barrio"]) in {normalize(v) for v in neighborhoods}
        quality["localidad_distinta_al_catálogo"] += key in zones and row["localidad"] not in zone_localities[key]
        quality["sin_material_o_estado"] += not row["material_predominante"] or not row["estado_estructural"]
        quality["construcción_del_año_de_corte"] += year == cutoff.year
        quality["construcción_del_año_de_corte_sin_fecha_de_visita"] += (
            year == cutoff.year and not row["fecha_ultima_visita"]
        )
        quality["construcción_del_año_de_corte_sin_visita_válida"] += year == cutoff.year and (
            last_visit is None or last_visit > cutoff or last_visit.year < year
        )
        quality["visita_anterior_al_año_de_construcción"] += last_visit is not None and year is not None and last_visit.year < year
        quality["evento_anterior_al_año_de_construcción"] += last_event is not None and year is not None and last_event.year < year
        quality["visita_posterior_al_corte"] += last_visit is not None and last_visit > cutoff
        quality["último_evento_posterior_al_corte"] += last_event is not None and last_event > cutoff
        quality["conteo_y_fecha_de_evento_incompatibles"] += (bool(number(row["eventos_previos"])) != bool(last_event))
        spatial_field = {"inundacion": "distancia_cauce_m", "deslizamiento": "pendiente_terreno_pct", "incendio_forestal": "distancia_vegetacion_m"}.get(row["tipo_amenaza"])
        quality["variable_espacial_aplicable_faltante_o_inválida"] += spatial_field is None or (number(row[spatial_field]) is None or number(row[spatial_field]) < 0)
        quality["información_mínima_incompleta"] += (
            not row["material_predominante"] or not row["estado_estructural"]
            or point_status[idx] != "normal" or key not in zones or spatial_field is None
            or number(row[spatial_field]) is None or number(row[spatial_field]) < 0
            or (row["uso"] in {"Residencial", "Mixto"} and (row["id_inmueble"],) not in by_property)
        )
    ranges = {}
    for name, (_, table_rows) in tables.items():
        numeric_fields = NUMBERS.intersection(tables[name][0]) - {"latitud", "longitud"}
        limits = {"estrato": (1, 3), "num_pisos": (1, math.inf),
                  "anio_construccion_aprox": (1, cutoff.year)}
        ranges[name] = {
            field: sum(not low <= val <= high for row in table_rows if (val := number(row[field])) is not None)
            for field in sorted(numeric_fields)
            for low, high in [limits.get(field, (0, math.inf))]
        }

    threat_results = {}
    for threat in THREATS:
        members = [r for r in rows if r["tipo_amenaza"] == threat]
        threat_events = [r for r in events if r["tipo_evento"] in EVENT_TYPES[threat]]
        threat_results[threat] = {
            "zonas": sum(threat in values for values in zones.values()),
            "inmuebles": len(members),
            "niveles_de_amenaza": {level: sum(r["nivel_amenaza"] == level for r in members) for level in ("alta", "media", "baja")},
            "población_vinculada": {field: sum(by_property.get((r["id_inmueble"],), {}).get(field, 0) for r in members) for field in PEOPLE},
            "variables_espaciales": {field: summary(number(r[field]) for r in members) for field in ("distancia_cauce_m", "distancia_vegetacion_m", "pendiente_terreno_pct")},
            "eventos_e_impactos": historical(threat_events, zones, cutoff),
        }
    dict_docs = defaultdict(set)
    for row in tables["diccionario_de_datos"][1]:
        dict_docs[row["archivo"]].update(field.strip() for field in row["campo"].replace("/", ",").split(","))
    dictionary = {
        filename: sorted(set(item["columnas"]) - dict_docs[filename])
        for filename, item in inventory.items()
        if "columnas" in item and filename != "diccionario_de_datos.csv"
    }
    return {
        "versión": 1, "fecha_de_corte": cutoff.isoformat(), "datos_sintéticos": True,
        "inventario": inventory, "otros_archivos_en_raw": sorted(available - required),
        "columnas_sin_documentación_por_campo_o_grupo": dictionary,
        "calidad_inmuebles": dict(quality),
        "rangos_fuera_de_límites_filas_csv": ranges, "geoespacial": spatial,
        "distribución": {
            "inmuebles_por_localidad": dict(Counter(r["localidad"] for r in rows if r["localidad"] in {loc for group in zone_localities.values() for loc in group})),
            "barrios_normalizados_distintos": len({normalize(r["barrio"]) for r in rows if r["barrio"]}),
            "zonas_distintas": len(zones), "zonas_con_múltiples_amenazas": sum(len(v) > 1 for v in zones.values()),
        },
        "relaciones": {
            "inmuebles_sin_zona": sum(r["id_zona"] not in zones for r in rows),
            "inmuebles_con_amenaza_inconsistente": sum(r["id_zona"] in zones and r["tipo_amenaza"] not in zones[r["id_zona"]] for r in rows),
            "eventos_sin_zona": sum(r["id_zona"] not in zones for r in events),
            "eventos_tipo_inconsistente_con_zona": sum(
                r["id_zona"] in zones and not any(r["tipo_evento"] in EVENT_TYPES.get(t, ()) for t in zones[r["id_zona"]]) for r in events
            ),
            "referencias_estación_zona_inválidas": sum(len(split_list(r["zonas_cubiertas"]) - zones.keys()) for r in stations.values()),
            "zonas_sin_estación_asignada": len(zones.keys() - set().union(*(split_list(r["zonas_cubiertas"]) for r in stations.values()))),
            "lluvia_sin_estación": sum((r["id_estacion"],) not in stations for r in rain),
        },
        "población": pop, "lluvia": rainfall(rain, stations), "por_amenaza": threat_results,
        "histórico": historical(events, zones, cutoff),
        "evaluación_y_requisitos": ASSESSMENT,
    }


def main():
    from .audit_report import render

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=Path("data/raw"))
    parser.add_argument("--output", type=Path, default=Path("data/reports"))
    parser.add_argument("--cutoff", type=date.fromisoformat, default=date(2026, 12, 9))
    args = parser.parse_args()
    if args.output.resolve().is_relative_to(args.raw.resolve()):
        parser.error("La salida debe estar fuera del directorio de originales.")
    try:
        result = audit(args.raw, args.cutoff)
    except ValueError as exc:
        if str(exc).startswith("Insumos faltantes:"):
            parser.exit(2, str(exc) + "\n")
        parser.exit(2, "No se pudo interpretar el esquema o formato de un insumo.\n")
    except (KeyError, TypeError, IndexError, OSError, BadZipFile, csv.Error):
        parser.exit(2, "No se pudo leer un insumo con el esquema esperado.\n")
    args.output.mkdir(parents=True, exist_ok=True)
    outputs = {
        "DATA-001.json": json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        "DATA-001.md": render(result),
    }
    for name in outputs:
        path = args.output / name
        if path.is_symlink() or (path.exists() and path.stat().st_nlink > 1):
            parser.error("La salida debe ser un archivo sin enlaces.")
    for name, content in outputs.items():
        (args.output / name).write_text(content, encoding="utf-8")
    print("Auditoría completada. Se generaron DATA-001.md y DATA-001.json.")


if __name__ == "__main__":
    main()
