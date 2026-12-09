"""Contrato de estrategia y tratamiento común de la evidencia territorial."""

from dataclasses import dataclass
from typing import Protocol

from ..components import category, factor, observed, ramp
from ..configuration import Configuration
from ..models import Factor, Features


class HazardStrategy(Protocol):
    code: str
    modifier: str

    def componentes(self, features: Features, config: Configuration) -> list[Factor]: ...


@dataclass(frozen=True)
class TerritorialStrategy:
    code: str
    modifier: str
    unit: str
    inverse: bool
    description: str

    def componentes(self, features: Features, config: Configuration) -> list[Factor]:
        levels = config.categories["nivel_amenaza"]
        declared = features.property["tipo_amenaza"] == self.code
        if features.spatial_levels:
            value = max(features.spatial_levels, key=levels.__getitem__)
            level = factor(
                "nivel_amenaza", "amenaza", value, "disponible", "categoría",
                f"Nivel más intenso en polígonos elegibles del cruce. Escala {dict(levels)}",
                "integración_territorial", lambda v: category(levels, v),
            )
        else:
            value, state = (observed(features.property, "nivel_amenaza") if declared
                            else (None, "desconocido"))
            level = factor(
                "nivel_amenaza", "amenaza", value, state, "categoría",
                f"Nivel declarado sin confirmación en polígonos elegibles. Escala {dict(levels)}",
                "inmuebles", lambda v: category(levels, v),
            )
        value, state = observed(features.property, self.modifier)
        scale = config.scales[self.modifier]
        transform = f"mínimo entre valor/{scale:g} y 1"
        if self.inverse:
            transform = "uno menos el " + transform
        modifier = factor(
            self.modifier, "amenaza", value, state, self.unit,
            f"{self.description}; {transform}", "inmuebles",
            lambda v: ramp(v, scale, inverse=self.inverse),
        )
        return [level, modifier]
