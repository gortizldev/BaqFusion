"""Lectura y comprobación de integridad del snapshot DATA-002."""

import hashlib
import json
from datetime import date
from pathlib import Path
from types import MappingProxyType

from intelligence.data_processing.prepare_spatial import SpatialCatalog

from .models import Features


ARTIFACTS = frozenset({
    "inmuebles.json", "hogares_agregados.json", "zonas.json", "zonas_amenaza.geojson",
    "eventos_historicos.json", "eventos_excluidos.json", "eventos_ml.json",
    "estaciones_lluvia.json", "estaciones_zonas.json", "precipitaciones.json",
    "calidad_información.json", "integración_territorial.json", "trazabilidad.json",
})


def index(rows, *fields):
    result = {}
    for row in rows:
        key = tuple(row[field] for field in fields)
        if key in result or any(not isinstance(part, str) or not part.strip() for part in key):
            raise ValueError(f"Clave inválida o repetida en {', '.join(fields)}.")
        result[key[0] if len(fields) == 1 else key] = row
    return result


class Data002Provider:
    def __init__(self, path: Path):
        raw = (path / "manifiesto.json").read_bytes()
        manifest = json.loads(raw)
        self.snapshot = "DATA-002-v1:" + hashlib.sha256(raw).hexdigest()
        self.cutoff = date.fromisoformat(manifest["fecha_corte"])
        if (type(manifest["versión"]) is not int or manifest["versión"] != 1
                or manifest["crs_intercambio"] != "EPSG:4326"
                or manifest["crs_métrico"] != "EPSG:32618"
                or manifest["datos_sintéticos"] is not True
                or set(manifest["archivos_sha256"]) != ARTIFACTS
                or set(manifest["filas_salida"]) != ARTIFACTS):
            raise ValueError("Manifiesto DATA-002 incompatible.")
        tables = {}
        for name in sorted(ARTIFACTS):
            body = (path / name).read_bytes()
            if hashlib.sha256(body).hexdigest() != manifest["archivos_sha256"][name]:
                raise ValueError(f"Huella inválida en {name}.")
            table = json.loads(body)
            rows = table["features"] if name.endswith(".geojson") else table
            if not isinstance(rows, list) or len(rows) != manifest["filas_salida"][name]:
                raise ValueError(f"Cardinalidad inválida en {name}.")
            tables[name] = table

        self.properties = index(tables["inmuebles.json"], "id_inmueble")
        self.people = index(tables["hogares_agregados.json"], "id_inmueble")
        self.quality = index(tables["calidad_información.json"], "id_inmueble")
        self.territory = index(tables["integración_territorial.json"], "id_inmueble")
        self.zones = index(tables["zonas.json"], "id_zona")
        catalog = SpatialCatalog(tables["zonas_amenaza.geojson"])
        if catalog.zones != self.zones:
            raise ValueError("La geometría y el catálogo de zonas no corresponden.")
        self._validate_links(tables, catalog)
        self._pairs = {}
        for identifier, row in self.properties.items():
            territory = self.territory[identifier]
            zone, threat = row["id_zona"], row["tipo_amenaza"]
            cross = territory["cruce"]
            if (
                zone not in self.zones or threat != self.zones[zone]["tipo_amenaza"]
                or territory["tipo_amenaza"] != threat or territory["id_zona_declarada"] != zone
                or cross["id_zona_declarada"] != zone or cross["id_inmueble"] != identifier
                or territory["población"] != self.people[identifier]
            ):
                raise ValueError("Referencia territorial o agregado por inmueble inconsistente.")
            matches = [dict(part) for part in cross["polígonos_coincidentes"]]
            polygons = self._polygon_keys
            if any((m["id_zona"], m["nivel_amenaza"]) not in polygons for m in matches):
                raise ValueError("Cruce sin referencia válida al catálogo geográfico.")
            spatial = {}
            for match in matches:
                matched_zone = match["id_zona"]
                matched_threat = self.zones[matched_zone]["tipo_amenaza"]
                if matched_zone == zone or matched_threat != threat:
                    spatial.setdefault(matched_threat, []).append(match["nivel_amenaza"])
            spatial.setdefault(threat, [])
            for code, levels in spatial.items():
                self._pairs[identifier, code] = tuple(sorted(levels))

    def _validate_links(self, tables, catalog):
        if not self.properties.keys() == self.people.keys() == self.quality.keys() == self.territory.keys():
            raise ValueError("Las tablas por inmueble deben compartir exactamente las mismas claves.")
        self._polygon_keys = {(attributes["id_zona"], attributes["nivel_amenaza"])
                              for attributes, _ in catalog.polygons}
        events = index(tables["eventos_historicos.json"], "id_evento")
        excluded = index(tables["eventos_excluidos.json"], "id_evento")
        experimental = index(tables["eventos_ml.json"], "id_evento")
        if (events.keys() != experimental.keys() or events.keys() & excluded.keys()
                or any(event["id_zona"] not in self.zones for event in (*events.values(), *excluded.values()))
                or any(event["id_zona"] != events[key]["id_zona"] for key, event in experimental.items())):
            raise ValueError("Referencias históricas inconsistentes.")
        stations = index(tables["estaciones_lluvia.json"], "id_estacion")
        links = index(tables["estaciones_zonas.json"], "id_estacion", "id_zona")
        hours = index(tables["precipitaciones.json"], "id_estacion", "fecha_hora")
        if (any(station not in stations or zone not in self.zones for station, zone in links)
                or any(station not in stations for station, _ in hours)):
            raise ValueError("Referencias meteorológicas inconsistentes.")
        if any(row.get("id_inmueble") not in self.properties
               for row in tables["trazabilidad.json"]):
            raise ValueError("Trazabilidad sin referencia válida a inmueble.")

    def pairs(self) -> list[tuple[str, str]]:
        return sorted(self._pairs)

    def obtener(self, id_inmueble: str, amenaza: str, snapshot: str) -> Features:
        if snapshot != self.snapshot:
            raise ValueError("El contexto no corresponde al snapshot validado.")
        levels = self._pairs[id_inmueble, amenaza]
        return Features(
            MappingProxyType(self.properties[id_inmueble]),
            MappingProxyType(self.people[id_inmueble]),
            MappingProxyType(self.territory[id_inmueble]["cruce"]),
            MappingProxyType(self.quality[id_inmueble]),
            levels,
        )
