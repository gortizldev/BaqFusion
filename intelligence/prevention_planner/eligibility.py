"""Evaluación trivalente de reglas sobre evidencia disponible."""

from dataclasses import dataclass
from typing import Mapping

from .catalog import Intervention


@dataclass(frozen=True)
class Decision:
    estado: str
    motivo: str
    faltantes: tuple[str, ...]


def decide(measure: Intervention, threat: str, evidence: Mapping[str, object],
           *, spatial_review: bool) -> Decision:
    if threat not in measure.amenazas:
        return Decision("no_aplicable", "Amenaza fuera del catálogo de la medida.", ())
    for field, accepted in measure.condiciones.items():
        observed = evidence.get(field)
        if observed is not None and not any(type(observed) is type(v) and observed == v for v in accepted):
            return Decision("no_aplicable", f"La condición observada en {field} queda fuera de la regla.", ())
    needed = measure.condiciones.keys() | set(measure.evidencia_requerida)
    missing = tuple(sorted(field for field in needed if evidence.get(field) is None))
    if missing:
        return Decision("pendiente_informacion", "Falta confirmar la evidencia requerida.", missing)
    if measure.revision_profesional or spatial_review and measure.alcance != "zonal":
        return Decision("requiere_revision_tecnica", "La evidencia admite evaluar la medida en revisión técnica.", ())
    return Decision("aplicable", "La evidencia disponible cumple la regla preventiva.", ())
