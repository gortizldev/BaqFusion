"""Carga verificada de insumos DATA-002, con auditoría opcional de fuentes."""
import csv
import hashlib
import json
from pathlib import Path

from .models import Station, Threshold
from .replay import Replay
from .timeseries import hourly_instant


def fingerprint(body: bytes) -> str:
    return hashlib.sha256(body).hexdigest()


def load(processed: Path, config: Path, raw: Path | None = None) -> tuple[Replay, dict, dict]:
    config_body = config.read_bytes()
    settings = json.loads(config_body)
    if (settings["version"] != "1.0.0" or settings["zona_horaria"] is not None
            or settings["unidad_observacion"] != "mm" or settings["duracion_minutos"] != 60
            or settings["unidad_umbral"] != "mm/h" or settings["ventana_umbral_horas"] != 1):
        raise ValueError("Configuración de lluvia incompatible.")
    body = (processed / "manifiesto.json").read_bytes()
    manifest = json.loads(body)
    hashes = manifest["archivos_sha256"]
    required = {"estaciones_lluvia.json", "estaciones_zonas.json", "precipitaciones.json",
                "zonas.json", "zonas_amenaza.geojson", "eventos_historicos.json"}
    if (manifest["versión"] != 1 or manifest["datos_sintéticos"] is not True
            or manifest["crs_intercambio"] != "EPSG:4326"
            or set(hashes) != set(manifest["filas_salida"]) or not required <= hashes.keys()):
        raise ValueError("Manifiesto DATA-002 incompatible.")
    tables = {}
    for name, expected in sorted(hashes.items()):
        if Path(name).name != name:
            raise ValueError("Ruta de artefacto inválida.")
        payload = (processed / name).read_bytes()
        if fingerprint(payload) != expected:
            raise ValueError(f"Huella inválida: {name}")
        if name in required:
            data = json.loads(payload)
            rows = data["features"] if name.endswith(".geojson") else data
            if not isinstance(rows, list) or len(rows) != manifest["filas_salida"][name]:
                raise ValueError(f"Cardinalidad inválida: {name}")
            tables[name] = data
    geo = tables["zonas_amenaza.geojson"]
    version = "DATA-002-v1:" + manifest["huellas_origen_sha256"]["zonas_amenaza.geojson"]
    thresholds = [Threshold(row["id_zona"], row["tipo_amenaza"], row["umbral_lluvia_mm_h"],
                            row["estado_umbral_lluvia"], version)
                  for row in tables["zonas.json"]]
    keys = {(t.id_zona, t.amenaza, t.valor) for t in thresholds}
    original = {(p["id_zona"], p["tipo_amenaza"], p["umbral_lluvia_mm_h"])
                for feature in geo["features"] for p in [feature["properties"]]}
    if original != keys:
        raise ValueError("El catálogo y los umbrales GeoJSON difieren.")
    provenance = {"snapshot": "DATA-002-v1:" + fingerprint(body),
                  "fecha_corte": manifest["fecha_corte"], "version": settings["version"],
                  "datos_sinteticos": True, "zona_horaria": None,
                  "config_sha256": fingerprint(config_body)}
    rows = tables["precipitaciones.json"]
    links = [(row["id_estacion"], row["id_zona"]) for row in tables["estaciones_zonas.json"]]
    stations = [Station(**row) for row in tables["estaciones_lluvia.json"]]
    sources = ("estaciones_lluvia.csv", "lluvia_horaria_sep2026.csv",
               "zonas_amenaza.geojson", "eventos_historicos.csv")
    if raw is not None and any((raw / name).exists() for name in sources):
        verified = {}
        for name in sources:
            digest = fingerprint((raw / name).read_bytes())
            if digest != manifest["huellas_origen_sha256"][name]:
                raise ValueError(f"Fuente original no coincide con DATA-002: {name}")
            verified[name] = digest
        with (raw / "lluvia_horaria_sep2026.csv").open(encoding="utf-8-sig", newline="") as source:
            raw_rows = list(csv.DictReader(source))
        def observations(items):
            return sorted((row["id_estacion"], hourly_instant(row["fecha_hora"]),
                           float(row["lluvia_mm"])) for row in items)
        if observations(raw_rows) != observations(rows):
            raise ValueError("Las precipitaciones originales y procesadas difieren.")
        with (raw / "estaciones_lluvia.csv").open(encoding="utf-8-sig", newline="") as source:
            original_stations = list(csv.DictReader(source))
        raw_links = [(row["id_estacion"], zone.strip()) for row in original_stations
                     for zone in row["zonas_cubiertas"].split(",") if zone.strip()]
        raw_catalog = sorted((row["id_estacion"], row["nombre"], float(row["latitud"]),
                              float(row["longitud"])) for row in original_stations)
        catalog = sorted((station.id_estacion, station.nombre, station.latitud, station.longitud)
                         for station in stations)
        if sorted(raw_links) != sorted(links) or raw_catalog != catalog:
            raise ValueError("Las estaciones o relaciones originales y procesadas difieren.")
        dictionary = raw / "diccionario_de_datos.csv"
        provenance["fuentes_originales_verificadas"] = verified
        if dictionary.exists():
            provenance["diccionario_sha256"] = fingerprint(dictionary.read_bytes())
        # Conserva el orden original para auditar inversiones antes de indexar.
        rows = [dict(row, lluvia_mm=float(row["lluvia_mm"])) for row in raw_rows]
    replay = Replay(stations, thresholds, links, rows, hourly_instant(settings["inicio"]),
                    hourly_instant(settings["fin"]), tuple(settings["ventanas_horas"]))
    return replay, provenance, geo
