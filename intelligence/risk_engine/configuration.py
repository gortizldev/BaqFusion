"""Configuración reproducible y validada del índice de priorización."""

import json
import re
from dataclasses import dataclass
from math import isclose, isfinite
from pathlib import Path
from types import MappingProxyType
from typing import Mapping


LEVELS = ("bajo", "moderado", "alto", "critico")


def finite(value: object) -> bool:
    return type(value) in (float, int) and isfinite(value)


def validate_weights(values) -> None:
    if not all(finite(v) and 0 < v <= 1 for v in values) or not isclose(
        sum(values), 1, rel_tol=0, abs_tol=1e-12
    ):
        raise ValueError("Los pesos deben ser positivos y sumar uno.")


@dataclass(frozen=True)
class Configuration:
    version: str
    threat: str
    weights: Mapping[str, Mapping[str, float]]
    vulnerability: tuple[float, float]
    thresholds: tuple[float, float, float]
    required: frozenset[str]
    scales: Mapping[str, float]
    optional_policy: str
    categories: Mapping[str, Mapping]

    @classmethod
    def from_dict(cls, values: dict) -> "Configuration":
        data = dict(values)
        for key in ("weights", "categories"):
            data[key] = MappingProxyType({k: MappingProxyType(dict(v)) for k, v in data[key].items()})
        data["scales"] = MappingProxyType(dict(data["scales"]))
        data["required"] = frozenset(data["required"])
        data["thresholds"] = tuple(data["thresholds"])
        data["vulnerability"] = tuple(data["vulnerability"])
        return cls(**data)

    def __post_init__(self):
        if not re.fullmatch(r"\d+\.\d+\.\d+(?:-[a-z0-9-]+)?", self.version):
            raise ValueError("Versión de configuración inválida.")
        if len(self.vulnerability) != 2:
            raise ValueError("Se requieren dos pesos de vulnerabilidad.")
        validate_weights(self.vulnerability)
        for group in self.weights.values():
            validate_weights(group.values())
        if (len(self.thresholds) != 3 or not all(finite(v) for v in self.thresholds)
                or not 0 < self.thresholds[0] < self.thresholds[1] < self.thresholds[2] < 100):
            raise ValueError("Se requieren tres umbrales crecientes dentro del rango.")
        if self.optional_policy not in {"renormalizar", "exigir"}:
            raise ValueError("Política de faltantes inválida.")
        if not all(finite(v) and v > 0 for v in self.scales.values()):
            raise ValueError("Los denominadores deben ser positivos.")
        for entries in self.categories.values():
            if not entries or not all(finite(v) and 0 <= v <= 1 for v in entries.values()):
                raise ValueError("Normalización categórica fuera del intervalo.")

    def classify(self, score: float) -> str:
        if not finite(score) or not 0 <= score <= 100:
            raise ValueError("Puntaje fuera del intervalo 0–100.")
        return LEVELS[sum(score >= limit for limit in self.thresholds)]


def load_configurations(path: Path | None = None) -> dict[str, Configuration]:
    path = path or Path(__file__).with_name("config") / "v1.json"
    return parse_configurations(path.read_text(encoding="utf-8"))


def parse_configurations(text: str) -> dict[str, Configuration]:
    document = json.loads(text)
    return {code: Configuration.from_dict(dict(value, threat=code))
            for code, value in document.items()}
