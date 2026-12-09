from datetime import datetime
from math import isfinite

from .models import Accumulation, Condition, Evaluation, Threshold


def evaluate(when: datetime, threshold: Threshold, stations: tuple[str, ...],
             windows: dict[tuple[str, int], Accumulation]) -> Evaluation:
    evidence = tuple(windows[(station, threshold.ventana_horas)] for station in stations
                     if (station, threshold.ventana_horas) in windows)
    compatible = (threshold.unidad == "mm/h" and threshold.ventana_horas == 1
                  and len(evidence) == len(stations)
                  and all(entry.unidad == "mm" and entry.referencia == when for entry in evidence))
    values = [entry.lluvia_mm for entry in evidence
              if entry.calidad == "completa" and entry.lluvia_mm is not None]
    maximum = max(values, default=None)
    state: Condition
    value = threshold.valor
    if not stations:
        state, reason = "sin_cobertura", "La fuente no vincula estaciones a la zona."
    elif threshold.amenaza == "incendio_forestal" or value is None or not isfinite(value) or value < 0:
        state, reason = "no_evaluable", "La zona carece de un umbral de lluvia aplicable."
    elif not compatible:
        state, reason = "no_evaluable", "La unidad o la ventana es incompatible con el umbral."
    elif maximum is not None and maximum >= value:
        state, reason = "alcanzado", "Al menos una estación vinculada alcanzó el umbral."
    elif len(values) != len(stations):
        state, reason = "informacion_insuficiente", "Faltan ventanas completas para descartar la condición."
    else:
        state, reason = "sin_superacion", "Todas las estaciones vinculadas están por debajo del umbral."
    quality = ("sin_cobertura" if not stations else "no_evaluable" if not compatible
               else "completa" if len(values) == len(stations) else "incompleta")
    return Evaluation(when, threshold, stations, evidence, state, maximum if compatible else None,
                      reason, quality)
