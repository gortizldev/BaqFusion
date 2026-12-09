"""Cruces espaciales agregados, con límites explícitos para el sample."""

from collections import Counter
from statistics import median

import geopandas as gpd
from shapely.geometry import Point, shape


def wgs84(x, y):
    return -180 <= x <= 180 and -90 <= y <= 90


def coordinates(row, extent):
    """Una inversión se sospecha si solo el orden alternativo cae en la envolvente."""
    try:
        x, y = float(row["longitud"]), float(row["latitud"])
    except (TypeError, ValueError):
        return "inválida", None
    west, south, east, north = extent

    def local(lon, lat):
        return west <= lon <= east and south <= lat <= north

    if not wgs84(x, y):
        status = "inválida_con_inversión_plausible" if local(y, x) else "inválida"
        return status, None
    if not local(x, y):
        return ("inversión_plausible", None) if local(y, x) else ("fuera_de_envolvente", Point(x, y))
    return "normal", Point(x, y)


def zone_geometries(document):
    if document["type"] != "FeatureCollection":
        raise ValueError("Formato geográfico inesperado")
    declared = document.get("crs", {}).get("properties", {}).get("name")
    if declared not in {None, "EPSG:4326", "urn:ogc:def:crs:OGC:1.3:CRS84"}:
        raise ValueError("CRS incompatible con el sample")
    types = Counter()
    issues = Counter(dict.fromkeys(("vacías_o_ausentes", "inválidas", "tipo_incompatible", "fuera_de_wgs84"), 0))
    valid_features = []
    for feat in document["features"]:
        props = feat["properties"]
        geom = shape(feat["geometry"]) if feat["geometry"] else None
        types[geom.geom_type if geom is not None else "ausente"] += 1
        if geom is None or geom.is_empty:
            issues["vacías_o_ausentes"] += 1
            continue
        expected = {"zona": {"Polygon", "MultiPolygon"}, "cauce": {"LineString", "MultiLineString"}}
        checks = {
            "inválidas": not geom.is_valid,
            "tipo_incompatible": geom.geom_type not in expected.get(props["elemento"], ()),
            "fuera_de_wgs84": not (wgs84(*geom.bounds[:2]) and wgs84(*geom.bounds[2:])),
        }
        for key, issue in checks.items():
            issues[key] += issue
        if not any(checks.values()):
            valid_features.append((props, geom))
    polygons = [(a, g) for a, g in valid_features if a["elemento"] == "zona"]
    lines = [(a, g) for a, g in valid_features if a["elemento"] == "cauce"]
    if not polygons:
        raise ValueError("No hay polígonos válidos para evaluar cobertura")
    extent = gpd.GeoSeries([g for _, g in polygons], crs=4326).total_bounds
    # Zona UTM 18N para las geometrías de esta muestra sintética.
    if not (-78 <= extent[0] <= extent[2] <= -72 and 0 <= extent[1] <= extent[3] <= 84):
        raise ValueError("La extensión no corresponde a UTM 18N")
    return declared, types, issues, polygons, lines, extent


def covering_polygons(point, polygons):
    return [attrs for attrs, geom in polygons if geom.covers(point)]


def audit_spatial(document, properties, events, stations):
    declared, types, issues, polygons, lines, extent = zone_geometries(document)
    projected_lines = gpd.GeoSeries([g for _, g in lines], crs=4326).to_crs(32618)
    point_status = [coordinates(row, extent) for row in properties]
    projected_points = gpd.GeoSeries([p for _, p in point_status], crs=4326).to_crs(32618)
    distance = []
    errors = []
    by_threat = {}
    matches = Counter()
    for idx, (row, (_, point)) in enumerate(zip(properties, point_status)):
        result = by_threat.setdefault(row["tipo_amenaza"] if row["tipo_amenaza"] in {"inundacion", "deslizamiento", "incendio_forestal"} else "otra", Counter())
        result["evaluables"] += point is not None
        if point is None:
            continue
        covering = covering_polygons(point, polygons)
        own = {attrs["nivel_amenaza"] for attrs in covering if attrs["id_zona"] == row["id_zona"]}
        result["en_polígono_de_su_zona"] += bool(own)
        result["fuera_de_su_zona"] += not own
        result["fuera_de_todos_los_polígonos"] += not covering
        result["en_polígonos_de_zonas_distintas"] += len({a["id_zona"] for a in covering}) > 1
        result["en_alta_y_media_de_su_zona"] += {"alta", "media"} <= own
        if row["nivel_amenaza"] in {"alta", "media"}:
            result["nivel_alta_media_sin_polígono_coincidente"] += row["nivel_amenaza"] not in own
        if row["tipo_amenaza"] == "inundacion":
            local_lines = [i for i, (a, _) in enumerate(lines) if a["id_zona"] == row["id_zona"]]
            if local_lines:
                minimum = min(projected_points.iloc[idx].distance(projected_lines.iloc[i]) for i in local_lines)
                distance.append(minimum)
                try:
                    declared_distance = float(row["distancia_cauce_m"])
                    if 0 <= declared_distance < float("inf"):
                        errors.append(abs(minimum - declared_distance))
                except (TypeError, ValueError):
                    pass
    for attrs, _ in polygons:
        matches[(attrs["id_zona"], attrs["nivel_amenaza"])] += 1
    high_nested = sum(
        any(
            a["id_zona"] == b["id_zona"] and b["nivel_amenaza"] == "media" and h.covers(g)
            for b, h in polygons
        )
        for a, g in polygons if a["nivel_amenaza"] == "alta"
    )

    def distribution(values):
        return {"n": len(values), "mín_m": round(min(values), 2), "mediana_m": round(median(values), 2), "máx_m": round(max(values), 2)} if values else {"n": 0}

    return {
        "crs_declarado": declared, "crs_usado": "EPSG:4326", "crs_distancias": "EPSG:32618",
        "tipos_de_geometría": dict(types), "problemas_de_geometría": dict(issues),
        "polígonos_altos_contenidos_en_medio_misma_zona": high_nested,
        "repeticiones_zona_nivel_entre_polígonos_válidos": sum(n - 1 for n in matches.values()),
        "coordenadas_inmuebles": dict(Counter(status for status, _ in point_status)),
        "coordenadas_eventos": dict(Counter(coordinates(r, extent)[0] for r in events)),
        "coordenadas_estaciones": dict(Counter(coordinates(r, extent)[0] for r in stations)),
        "cruce_por_amenaza": {k: dict(v) for k, v in by_threat.items()},
        "distancia_al_cauce_lineal_de_su_zona": distribution(distance),
        "diferencia_absoluta_con_distancia_reportada": distribution(errors),
    }, [status for status, _ in point_status]
