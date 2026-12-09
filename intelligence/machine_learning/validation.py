"""Chronological folds with strict calendar-day boundaries."""

from collections import Counter
from dataclasses import dataclass


@dataclass(frozen=True)
class TemporalSplit:
    train: list[int]
    validation: list[int]
    test: list[int]
    folds: list[tuple[list[int], list[int]]]


def temporal_split(
    dates: list[str], train_fraction: float, development_fraction: float, validation_folds: int,
) -> TemporalSplit:
    if not 0 < train_fraction < development_fraction < 1 or validation_folds < 1:
        raise ValueError("Configuración temporal inválida.")
    days = sorted(set(dates))
    train_end = int(len(days) * train_fraction)
    dev_end = int(len(days) * development_fraction)
    if train_end < 1 or dev_end - train_end < validation_folds or dev_end == len(days):
        raise ValueError("Días insuficientes para la validación temporal.")
    positions = {day: i for i, day in enumerate(days)}

    def rows(start: int, stop: int) -> list[int]:
        return [i for i, day in enumerate(dates) if start <= positions[day] < stop]

    boundaries = [
        train_end + i * (dev_end - train_end) // validation_folds
        for i in range(validation_folds + 1)
    ]
    folds = [(rows(0, start), rows(start, stop)) for start, stop in zip(boundaries, boundaries[1:])]
    return TemporalSplit(rows(0, train_end), rows(train_end, dev_end), rows(dev_end, len(days)), folds)


def describe(events: list[dict], indices: list[int]) -> dict:
    dates = [events[i]["fecha"] for i in indices]
    return {
        "n": len(indices), "desde": min(dates), "hasta": max(dates),
        "dias": len(set(dates)),
        "por_amenaza": dict(Counter(events[i]["amenaza"] for i in indices)),
    }
