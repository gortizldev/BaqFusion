"""Deslizamiento."""

from .base import TerritorialStrategy


LANDSLIDE = TerritorialStrategy(
    "deslizamiento", "pendiente_terreno_pct", "%", False,
    "Pendiente local como indicador de susceptibilidad",
)
