"""Inundación por desbordamiento."""

from .base import TerritorialStrategy


FLOOD = TerritorialStrategy(
    "inundacion", "distancia_cauce_m", "m", True,
    "Distancia declarada al cauce como indicador de proximidad",
)
