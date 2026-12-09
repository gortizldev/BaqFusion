"""Normalización y relación espacial de inmuebles con la cartografía de origen."""

from collections import defaultdict

import geopandas as gpd
from shapely.geometry import Point

from .audit import THREATS, split_list
from .audit_spatial import coordinates, covering_polygons, zone_geometries

CRS = 4326
METRIC_CRS = 32618
ZONE_FIELDS = ("id_zona", "nombre_zona", "tipo_amenaza", "fuente", "localidad",
               "barrios", "umbral_lluvia_mm_h", "nivel_amenaza", "elemento")


class SpatialCatalog:
    def __init__(self, document: dict):
        _, _, issues, self.polygons, lines, self.extent = zone_geometries(document)
        if any(issues.values()):
            raise ValueError("La capa de zonas contiene geometrías no utilizables.")
        self.zones = {}
        self.features = []
        self.lines = defaultdict(list)
        by_zone = defaultdict(list)
        keys = set()
        for a, _ in self.polygons:
            if a["tipo_amenaza"] not in THREATS or a["nivel_amenaza"] not in {"alta", "media"}:
                raise ValueError("Categoría de zona inválida.")
            by_zone[a["id_zona"]].append(a)
        for zone, parts in sorted(by_zone.items()):
            if not zone.strip():
                raise ValueError("Identificador de zona vacío.")
            stable = ("nombre_zona", "tipo_amenaza", "fuente", "localidad", "umbral_lluvia_mm_h")
            item = {field: parts[0][field] for field in stable}
            if any(a[field] != item[field] for a in parts for field in stable):
                raise ValueError("Los polígonos de una zona tienen atributos incompatibles.")
            threshold = item["umbral_lluvia_mm_h"]
            if threshold is not None and (type(threshold) is not int or threshold < 0):
                raise ValueError("Umbral de precipitación inválido.")
            item["estado_umbral_lluvia"] = (
                "disponible" if threshold is not None else
                "no_aplica" if item["tipo_amenaza"] == "incendio_forestal" else "desconocido"
            )
            self.zones[zone] = dict(id_zona=zone, **item,
                                    barrios=sorted(set().union(*(split_list(a["barrios"]) for a in parts))))
        for feature in document["features"]:
            attrs = {field: feature["properties"][field] for field in ZONE_FIELDS}
            zone, element, level = (attrs[field] for field in ("id_zona", "elemento", "nivel_amenaza"))
            key = (zone, element, level)
            if (key in keys or zone not in self.zones or
                    attrs["tipo_amenaza"] != self.zones[zone]["tipo_amenaza"]):
                raise ValueError("Clave geográfica repetida o referencia de zona inconsistente.")
            keys.add(key)
            self.features.append({"type": "Feature", "geometry": feature["geometry"], "properties": attrs})
        projected = gpd.GeoSeries([g for _, g in lines], crs=CRS).to_crs(METRIC_CRS)
        for (attrs, _), geom in zip(lines, projected):
            self.lines[attrs["id_zona"]].append(geom)

    def reconcile(self, row: dict) -> tuple[dict, Point | None, list[dict], str, dict | None]:
        status, point = coordinates(row, self.extent)
        if "inversión" in status:
            alternate = dict(row, longitud=row["latitud"], latitud=row["longitud"])
            alternative_status, candidate = coordinates(alternate, self.extent)
            if alternative_status == "normal":
                matches = covering_polygons(candidate, self.polygons)
                if any(a["id_zona"] == row["id_zona"] and a["nivel_amenaza"] == row["nivel_amenaza"]
                       for a in matches):
                    evidence = {
                        "antes": {k: row[k] for k in ("latitud", "longitud")},
                        "después": {k: alternate[k] for k in ("latitud", "longitud")},
                        "evidencia": "El orden alternativo cae en un polígono de la zona y el nivel declarados.",
                    }
                    return alternate, candidate, matches, "corregida", evidence
            status = "inversión_sin_confirmar"
        matches = covering_polygons(point, self.polygons) if point is not None else []
        return row, point, matches, status, None

    def crossings(self, inputs: list[tuple]) -> list[dict]:
        projected = gpd.GeoSeries(
            [point if state in {"normal", "corregida"} else None for _, point, _, state in inputs],
            crs=CRS,
        ).to_crs(METRIC_CRS)
        results = []
        for (row, point, matches, state), metric in zip(inputs, projected):
            zone = row["id_zona"]
            own = [a for a in matches if a["id_zona"] == zone]
            zones = sorted({a["id_zona"] for a in matches})
            applies = row["tipo_amenaza"] == "inundacion"
            distance = (round(min(metric.distance(line) for line in self.lines[zone]), 2)
                        if applies and metric is not None and zone in self.lines else None)
            results.append({
                "id_inmueble": row["id_inmueble"],
                "id_zona_declarada": zone,
                "polígonos_coincidentes": sorted(
                    ({"id_zona": a["id_zona"], "nivel_amenaza": a["nivel_amenaza"]} for a in matches),
                    key=lambda a: (a["id_zona"], a["nivel_amenaza"]),
                ),
                "estado_cruce": ("no_evaluable" if point is None else
                                 "sin_coincidencia" if not matches else
                                 "zona_declarada_confirmada" if own else "solo_otras_zonas"),
                "múltiples_polígonos": len(matches) > 1,
                "múltiples_zonas": len(zones) > 1,
                "nivel_declarado_coincide": (
                    any(a["nivel_amenaza"] == row["nivel_amenaza"] for a in own)
                    if point is not None and row["nivel_amenaza"] in {"alta", "media"} else None
                ),
                "distancia_cauce_calculada_m": distance,
                "estado_distancia_cauce_calculada": (
                    "no_aplica" if not applies else "disponible" if distance is not None else "desconocido"
                ),
            })
        return results
