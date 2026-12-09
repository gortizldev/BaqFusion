from collections import Counter
from collections.abc import Iterable
from datetime import datetime
from math import fsum

from .models import Alert
from .projection import serial
from .replay import Frame, Replay
from .timeseries import HOUR


def frame_indicators(frame: Frame) -> dict:
    states = Counter(entry.estado for entry in frame.evaluaciones)
    evaluable = states["alcanzado"] + states["sin_superacion"]
    return {
        "referencia": serial(frame.referencia),
        "estaciones_disponibles": len(frame.observaciones),
        "estaciones_con_mediciones_validas": sum(o.calidad == "disponible"
                                                for o in frame.observaciones),
        "registros_esperados": len(frame.observaciones),
        "registros_disponibles": sum(o.calidad == "disponible" for o in frame.observaciones),
        "registros_recibidos": sum(o.calidad != "faltante" for o in frame.observaciones),
        "zonas_cubiertas": sum(bool(entry.estaciones) for entry in frame.evaluaciones),
        "zonas_sin_cobertura": states["sin_cobertura"],
        "zonas_con_informacion_insuficiente": states["informacion_insuficiente"],
        "umbrales_evaluables": evaluable,
        "umbrales_no_evaluables": len(frame.evaluaciones) - evaluable,
        "condiciones_activas": states["alcanzado"],
        "condiciones_abiertas_desconocidas": sum(a.estado == "desconocida"
                                                 for a in frame.condiciones_abiertas),
        "alertas_iniciadas": sum(a.transicion == "inicio" for a in frame.movimientos),
        "alertas_finalizadas": sum(a.transicion == "fin" for a in frame.movimientos),
        "estados": dict(states),
    }


def summarize(replay: Replay, frames: Iterable[Frame], history: tuple[Alert, ...],
              until: datetime) -> dict:
    hours_by_zone = Counter()
    hours_by_day = Counter()
    window_counts = Counter()
    totals: dict[str, list[float]] = {station: [] for station in sorted(replay.stations)}
    maxima: dict[str, dict[str, float | None]] = {
        station: {str(width): None for width in replay.windows} for station in totals
    }
    for frame in frames:
        for entry in frame.evaluaciones:
            if entry.estado == "alcanzado":
                hours_by_zone[entry.umbral.id_zona] += 1
                hours_by_day[frame.referencia.date().isoformat()] += 1
        for item in frame.acumulaciones:
            window_counts[f"{item.ventana_horas}h_{item.calidad}"] += 1
            if item.lluvia_mm is not None:
                station, width = item.id_estacion, str(item.ventana_horas)
                previous = maxima[station][width]
                if previous is None or item.lluvia_mm > previous:
                    maxima[station][width] = item.lluvia_mm
                if item.ventana_horas == 1:
                    totals[station].append(item.lluvia_mm)
    return {
        "estaciones_disponibles": len(replay.stations),
        "estaciones_con_mediciones_validas": sum(bool(values) for values in totals.values()),
        "registros_esperados": replay.audit["registros_esperados"],
        "registros_disponibles": replay.audit["disponible"],
        "precipitacion_total_observada_mm": {station: fsum(values) if values else None
                                            for station, values in totals.items()},
        "maximos_mm_por_estacion_y_ventana": maxima,
        "ventanas_por_calidad": dict(window_counts),
        "zonas_cubiertas": [zone for zone in sorted(replay.zones) if replay.coverage[zone]],
        "zonas_sin_cobertura": [zone for zone in sorted(replay.zones) if not replay.coverage[zone]],
        "umbrales_originales": sum(t.valor is not None for t in replay.zones.values()),
        "alertas_iniciadas": len(history),
        "alertas_finalizadas": sum(a.fin is not None for a in history),
        "duracion_episodios": [
            {"id_alerta": a.id_alerta, "horas_transcurridas": ((a.fin or until) - a.inicio) / HOUR,
             "censurada_al_corte": a.fin is None} for a in history
        ],
        "horas_condicion_por_zona": dict(hours_by_zone),
        "horas_condicion_por_dia": dict(hours_by_day),
    }
