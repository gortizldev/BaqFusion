from collections import Counter
from collections.abc import Iterable, Mapping
from datetime import datetime, timedelta
from math import isfinite

from .models import Accumulation, Observation

HOUR = timedelta(hours=1)


def hourly_instant(value: str | datetime) -> datetime:
    when = datetime.fromisoformat(value) if isinstance(value, str) else value
    if when.tzinfo is not None or when.minute or when.second or when.microsecond:
        raise ValueError("Se requiere una etiqueta horaria alineada y sin zona horaria.")
    return when


def timeline(start: datetime, end: datetime) -> tuple[datetime, ...]:
    start, end = hourly_instant(start), hourly_instant(end)
    if end < start:
        raise ValueError("El fin precede al inicio.")
    return tuple(start + i * HOUR for i in range((end - start) // HOUR + 1))


def normalize(rows: Iterable[Mapping], station_ids: Iterable[str],
              hours: tuple[datetime, ...]) -> tuple[tuple[Observation, ...], dict[str, int]]:
    stations = sorted(station_ids)
    allowed_hours = set(hours)
    indexed: dict[tuple[str, datetime], Observation] = {}
    last: dict[str, datetime] = {}
    audit: Counter[str] = Counter()
    for row in rows:
        station = row["id_estacion"]
        when = hourly_instant(row["fecha_hora"])
        if station not in stations or when not in allowed_hours:
            raise ValueError(f"Estación desconocida o medición fuera del replay: {station}, {when}")
        key = station, when
        if key in indexed:
            raise ValueError(f"Registro horario duplicado: {station}, {when}")
        if station in last and when < last[station]:
            audit["inversiones_cronologicas"] += 1
        last[station] = when
        value = row["lluvia_mm"]
        if value is None:
            obs = Observation(station, when, None, "desconocido")
        elif type(value) not in (int, float) or not isfinite(value) or value < 0:
            obs = Observation(station, when, None, "inválido")
        else:
            obs = Observation(station, when, float(value), "disponible")
            audit["ceros"] += value == 0
        indexed[key] = obs

    series = tuple(indexed.get((station, when), Observation(station, when, None, "faltante"))
                   for when in hours for station in stations)
    counts = Counter(obs.calidad for obs in series)
    return series, {
        **{state: counts[state] for state in ("disponible", "desconocido", "inválido", "faltante")},
        "ceros": audit["ceros"], "inversiones_cronologicas": audit["inversiones_cronologicas"],
        "duplicados": 0, "registros_origen": len(indexed), "registros_esperados": len(series),
    }


def accumulate(series: Iterable[Observation], windows: tuple[int, ...]) -> dict[
    datetime, tuple[Accumulation, ...]
]:
    # Anillo acotado por el tamaño máximo. Decimal conserva la igualdad de umbral.
    from collections import defaultdict, deque
    from decimal import Decimal

    history = defaultdict(lambda: deque(maxlen=max(windows)))
    frames = defaultdict(list)
    for obs in series:
        samples = history[obs.id_estacion]
        samples.appendleft((obs.fecha_hora, None if obs.lluvia_mm is None
                            else Decimal(str(obs.lluvia_mm))))
        for width in windows:
            start = obs.fecha_hora - width * HOUR
            values = [value for when, value in samples if when > start and value is not None]
            count = len(values)
            complete = count == width
            frames[obs.fecha_hora].append(Accumulation(
                obs.id_estacion, obs.fecha_hora, start, obs.fecha_hora, width, width,
                count, float(sum(values)) if complete else None,
                count / width, "completa" if complete else "incompleta",
            ))
    return {when: tuple(items) for when, items in frames.items()}
