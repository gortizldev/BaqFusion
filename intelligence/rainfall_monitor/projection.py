"""Proyecciones operativas de lista cerrada para consumo futuro."""

from collections.abc import Iterable
from dataclasses import fields, is_dataclass
from datetime import date, datetime

from .models import Observation
from .replay import Replay

PALETTE = {
    "alcanzado": "#7041a4", "sin_superacion": "#17766f",
    "informacion_insuficiente": "#915e20", "sin_cobertura": "#636974",
    "no_evaluable": "#526887",
}


def serial(value):
    if isinstance(value, datetime):
        return value.isoformat(timespec="minutes")
    if is_dataclass(value):
        return {field.name: serial(getattr(value, field.name)) for field in fields(value)}
    if isinstance(value, dict):
        return {key: serial(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [serial(item) for item in value]
    return value


def monitoring_dto(observations: Iterable[Observation], cutoff: date, page: int = 1,
                   limit: int = 25) -> dict:
    if page < 1 or not 1 <= limit <= 100:
        raise ValueError("Paginación ARCH-001 inválida.")
    rows = [obs for obs in observations if obs.calidad != "faltante"]
    return {
        "items": [{
            "id_estacion": obs.id_estacion, "fecha_hora": serial(obs.fecha_hora),
            "zona_horaria": None, "duracion_minutos": 60,
            "lluvia_mm": obs.lluvia_mm, "estado_lluvia": obs.calidad,
        } for obs in rows[(page - 1) * limit: page * limit]],
        "paginacion": {"pagina": page, "limite": limit, "total": len(rows)},
        "meta": {"version_contrato": "1.0.0", "datos_sinteticos": True,
                 "fecha_corte": cutoff.isoformat(), "fuentes": [{
                     "conjunto": "DATA-002", "version": "1", "fecha_corte": cutoff.isoformat(),
                 }]},
    }


def map_layers(replay: Replay, geo: dict) -> dict:
    def collection(features):
        return {"type": "FeatureCollection", "features": features}

    return {
        "estaciones": collection([{
            "type": "Feature", "id": station.id_estacion,
            "geometry": {"type": "Point", "coordinates": [station.longitud, station.latitud]},
            "properties": {"id_estacion": station.id_estacion, "nombre": station.nombre},
        } for station in sorted(replay.stations.values(), key=lambda item: item.id_estacion)]),
        "zonas": collection([{
            "type": "Feature", "id": index, "geometry": feature["geometry"],
            "properties": {"id_zona": zone, "amenaza": replay.zones[zone].amenaza,
                           "estaciones": list(replay.coverage[zone]),
                           "cubierta": bool(replay.coverage[zone])},
        } for index, feature in enumerate(geo["features"])
            for zone in [feature["properties"]["id_zona"]]
            if feature["geometry"]["type"] in {"Polygon", "MultiPolygon"}]),
        "paleta_monitoreo": PALETTE,
        "datos_sinteticos": True,
    }
