"""Incendio de cobertura vegetal."""

from .base import TerritorialStrategy


WILDFIRE = TerritorialStrategy(
    "incendio_forestal", "distancia_vegetacion_m", "m", True,
    "Distancia a vegetación como indicador de proximidad",
)
