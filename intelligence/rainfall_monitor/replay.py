from bisect import bisect_right
from collections import defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime
from time import perf_counter

from .alerts import advance
from .models import Accumulation, Alert, Evaluation, Observation, Station, Threshold
from .thresholds import evaluate
from .timeseries import accumulate, hourly_instant, normalize, timeline


@dataclass(frozen=True, slots=True)
class Selection:
    estaciones: frozenset[str] | None = None
    zonas: frozenset[str] | None = None
    amenazas: frozenset[str] | None = None


@dataclass(frozen=True, slots=True)
class Frame:
    referencia: datetime
    observaciones: tuple[Observation, ...]
    acumulaciones: tuple[Accumulation, ...]
    evaluaciones: tuple[Evaluation, ...]
    condiciones_abiertas: tuple[Alert, ...]
    movimientos: tuple[Alert, ...]


class Replay:
    def __init__(self, stations: Iterable[Station], thresholds: Iterable[Threshold],
                 links: Iterable[tuple[str, str]], rows: Iterable[Mapping],
                 start: datetime, end: datetime, windows: tuple[int, ...]):
        self.hours = timeline(start, end)
        self.windows = windows
        if not windows or len(set(windows)) != len(windows) or any(
            type(width) is not int or width < 1 for width in windows
        ):
            raise ValueError("Ventanas duplicadas o incompatibles.")
        station_list = tuple(stations)
        threshold_list = tuple(thresholds)
        self.stations = {s.id_estacion: s for s in station_list}
        self.zones = {t.id_zona: t for t in threshold_list}
        if (len(self.stations) != len(station_list) or len(self.zones) != len(threshold_list)
                or any(not isinstance(key, str) or not key.strip()
                       for key in (*self.stations, *self.zones))):
            raise ValueError("Claves territoriales inválidas o duplicadas.")
        coverage = {zone: set() for zone in self.zones}
        for station, zone in links:
            if station not in self.stations or zone not in self.zones or station in coverage[zone]:
                raise ValueError(f"Relación territorial inválida o duplicada: {station}, {zone}")
            coverage[zone].add(station)
        self.coverage = {zone: tuple(sorted(ids)) for zone, ids in coverage.items()}

        series, self.audit = normalize(rows, self.stations, self.hours)
        started = perf_counter()
        accumulations = accumulate(series, windows)
        self.accumulation_seconds = perf_counter() - started
        self.evaluation_seconds = 0.0
        self._frames: dict[datetime, Frame] = {}
        self._episodes: dict[str, list[Alert]] = defaultdict(list)
        self._episode_dates: dict[str, list[datetime]] = defaultdict(list)
        opened: dict[str, Alert] = {}
        size = len(self.stations)
        for index, when in enumerate(self.hours):
            accum = accumulations.get(when, ())
            lookup = {(entry.id_estacion, entry.ventana_horas): entry for entry in accum}
            started = perf_counter()
            evaluations = tuple(evaluate(when, self.zones[zone], self.coverage[zone], lookup)
                                for zone in sorted(self.zones))
            self.evaluation_seconds += perf_counter() - started
            movements = []
            for evaluation in evaluations:
                zone = evaluation.umbral.id_zona
                alert = advance(opened.get(zone), evaluation)
                if alert is None:
                    continue
                if alert.fin is None:
                    opened[zone] = alert
                else:
                    del opened[zone]
                self._episodes[alert.id_alerta].append(alert)
                self._episode_dates[alert.id_alerta].append(when)
                movements.append(alert)
            self._frames[when] = Frame(
                when, series[index * size:(index + 1) * size], accum, evaluations,
                tuple(opened[zone] for zone in sorted(opened)), tuple(movements),
            )

    def _scope(self, selection: Selection) -> tuple[set[str], set[str]]:
        zones = {zone for zone, threshold in self.zones.items()
                 if (selection.zonas is None or zone in selection.zonas)
                 and (selection.amenazas is None or threshold.amenaza in selection.amenazas)
                 and (selection.estaciones is None
                      or selection.estaciones.intersection(self.coverage[zone]))}
        stations = set(self.stations)
        if selection.zonas is not None or selection.amenazas is not None:
            stations = {station for zone in zones for station in self.coverage[zone]}
        if selection.estaciones is not None:
            stations &= selection.estaciones
        return zones, stations

    def at(self, when: datetime, selection: Selection = Selection()) -> Frame:
        when = hourly_instant(when)
        if when not in self._frames:
            raise ValueError("Instante fuera de la cobertura del replay.")
        frame = self._frames[when]
        if selection == Selection():
            return frame
        zones, stations = self._scope(selection)
        return Frame(when, tuple(row for row in frame.observaciones if row.id_estacion in stations),
                     tuple(row for row in frame.acumulaciones if row.id_estacion in stations),
                     tuple(row for row in frame.evaluaciones if row.umbral.id_zona in zones),
                     tuple(row for row in frame.condiciones_abiertas
                           if row.evaluacion.umbral.id_zona in zones),
                     tuple(row for row in frame.movimientos if row.evaluacion.umbral.id_zona in zones))

    def interval(self, start: datetime, end: datetime,
                 selection: Selection = Selection()) -> Iterable[Frame]:
        self.at(start)
        self.at(end)
        return (self.at(when, selection) for when in timeline(start, end))

    def history(self, until: datetime, selection: Selection = Selection()) -> tuple[Alert, ...]:
        self.at(until)
        zones, _ = self._scope(selection)
        result = []
        for key, dates in self._episode_dates.items():
            idx = bisect_right(dates, until) - 1
            if idx >= 0:
                alert = self._episodes[key][idx]
                if alert.evaluacion.umbral.id_zona in zones:
                    result.append(alert)
        return tuple(result)
