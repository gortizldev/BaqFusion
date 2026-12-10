from dataclasses import dataclass
from datetime import date, datetime, time
from hashlib import sha256
import json
from pathlib import Path

from intelligence.rainfall_monitor import stations
from intelligence.rainfall_monitor.indicators import summarize
from intelligence.rainfall_monitor.projection import monitoring_dto, serial
from intelligence.rainfall_monitor.replay import Frame, Replay, Selection
from intelligence.rainfall_monitor.timeseries import HOUR

from ..repositories.snapshot import Snapshot
from .territory import Filters, page


CONFIG = Path(stations.__file__).with_name("config") / "v1.json"

HISTORY_FIELDS = (
    "id_evento", "id_zona", "tipo_evento", "fecha", "barrio", "lluvia_mm_24h",
    "viviendas_afectadas", "viviendas_destruidas", "personas_afectadas", "personas_heridas",
)


@dataclass(frozen=True)
class ReplayData:
    weather: Replay
    events: tuple[dict, ...]

    @classmethod
    def load(cls, path: Path, snapshot: Snapshot):
        weather, provenance, _ = stations.load(path, CONFIG)
        manifest = (path / "manifiesto.json").read_bytes()
        events = (path / "eventos_historicos.json").read_bytes()
        if (snapshot.provider.snapshot != provenance["snapshot"]
                or provenance["snapshot"] != "DATA-002-v1:" + sha256(manifest).hexdigest()
                or sha256(events).hexdigest() != json.loads(manifest)["archivos_sha256"]["eventos_historicos.json"]):
            raise ValueError("El replay no corresponde al lote activado.")
        return cls(weather, tuple(sorted(json.loads(events), key=lambda row: (row["fecha"], row["id_evento"]))))


def history(snapshot: Snapshot, replay: ReplayData, filters: Filters, start: date | None,
            end: date | None, number: int, limit: int) -> dict:
    items = []
    for event in replay.events:
        when = date.fromisoformat(event["fecha"])
        zone = snapshot.provider.zones[event["id_zona"]]
        if (start and when < start or end and when > end
                or not filters.matches(dict(zone, barrio=event["barrio"]))):
            continue
        items.append(dict({key: event[key] for key in HISTORY_FIELDS}, tipo_amenaza=zone["tipo_amenaza"]))
    return page(items, snapshot, number, limit)


def monitoring(snapshot: Snapshot, replay: ReplayData, station: str | None, zone: str | None,
               start: date | None, end: date | None, number: int, limit: int, details: bool, include_frames: bool = False) -> dict:
    weather = replay.weather
    if station and station not in weather.stations or zone and zone not in weather.zones:
        raise LookupError
    start_time = max(weather.hours[0], datetime.combine(start, time.min)) if start else weather.hours[0]
    end_time = min(weather.hours[-1], datetime.combine(end, time(23))) if end else weather.hours[-1]
    selection = Selection(frozenset((station,)) if station else None, frozenset((zone,)) if zone else None)
    frames = tuple(weather.interval(start_time, end_time, selection)) if start_time <= end_time else ()
    result = monitoring_dto((obs for frame in frames for obs in frame.observaciones),
                            snapshot.provider.cutoff, number, limit)
    meta = snapshot.meta
    result["meta"] = dict(meta, fuentes=[*meta["fuentes"], dict(
        conjunto="RAIN-001 · reproducción histórica de septiembre de 2026",
        version="1.0.0", fecha_corte=snapshot.provider.cutoff.isoformat(),
    )])
    if details:
        references = {datetime.fromisoformat(row["fecha_hora"]) for row in result["items"]}
        stations = {row["id_estacion"] for row in result["items"]}
        result["replay"] = dict(
            modo="reproduccion_historica", inicio=serial(weather.hours[0]), fin=serial(weather.hours[-1]),
            zona_horaria=None, ventanas_horas=list(weather.windows),
            estaciones=[serial(weather.stations[key]) for key in sorted(stations)],
            zonas_cubiertas={key: list(ids) for key, ids in weather.coverage.items()
                            if zone in (None, key) and stations.intersection(ids)},
            acumulaciones=[serial(entry) for frame in frames if frame.referencia in references
                           for entry in frame.acumulaciones if entry.id_estacion in stations],
            umbrales=[serial(threshold) for key, threshold in weather.zones.items()
                      if zone in (None, key) and stations.intersection(weather.coverage[key])],
            episodios=[serial(episode) for episode in weather.history(end_time, selection)
                       if episode.fin is None or episode.fin >= start_time] if frames else [],
        )
    if include_frames:
        result["fotogramas"] = replay_frames(weather, frames, selection, start_time, end_time)
    return result


def replay_frames(weather: Replay, frames: tuple[Frame, ...], selection: Selection,
                  start: datetime, end: datetime) -> dict:
    episodes = tuple(episode for episode in weather.history(end, selection)
                     if episode.fin is None or episode.fin >= start) if frames else ()
    return {
        "inicio": serial(weather.hours[0]),
        "fin": serial(weather.hours[-1]),
        "zona_horaria": None,
        "ventanas_horas": list(weather.windows),
        "estaciones": serial(tuple(weather.stations.values())),
        "zonas_cubiertas": serial(weather.coverage),
        "umbrales": serial(tuple(weather.zones.values())),
        "indicadores": summarize(weather, frames, episodes, end),
        "episodios": [
            dict(serial(episode),
                 apertura=serial(next(
                     movement.evaluacion for movement in weather.at(episode.inicio).movimientos
                     if movement.id_alerta == episode.id_alerta
                 )),
                 horas_transcurridas=((episode.fin or end) - episode.inicio) / HOUR)
            for episode in episodes
        ],
        "items": [
            dict(referencia=serial(frame.referencia),
                 observaciones=[dict(id_estacion=row.id_estacion, lluvia_mm=row.lluvia_mm,
                                    calidad=row.calidad) for row in frame.observaciones],
                 acumulaciones=[dict(id_estacion=row.id_estacion, ventana_horas=row.ventana_horas,
                                     lluvia_mm=row.lluvia_mm, calidad=row.calidad,
                                     disponibles=row.disponibles, esperados=row.esperados)
                                for row in frame.acumulaciones],
                 zonas=[dict(id_zona=row.umbral.id_zona, estado=row.estado,
                             lluvia_mm=row.lluvia_mm, explicacion=row.explicacion)
                        for row in frame.evaluaciones],
                 episodios_abiertos={row.id_alerta: row.estado for row in frame.condiciones_abiertas})
            for frame in frames
        ],
    }
