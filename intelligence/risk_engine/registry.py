"""Composición del registro de estrategias del MVP."""

from .strategies.flood import FLOOD
from .strategies.landslide import LANDSLIDE
from .strategies.wildfire import WILDFIRE


def default_registry():
    return {strategy.code: strategy for strategy in (FLOOD, LANDSLIDE, WILDFIRE)}
