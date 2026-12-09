"""Ajustes explícitos en la escala normalizada del motor de riesgo."""

import json
from dataclasses import dataclass
from pathlib import Path

COMPONENTS = frozenset({"amenaza", "vulnerabilidad_fisica", "vulnerabilidad_social", "exposicion"})
PROFILES = ("conservador", "intermedio", "optimista")
CONFIG = Path(__file__).with_name("config") / "effects_v1.json"


@dataclass(frozen=True)
class Effect:
    componente: str
    modo: str
    unidad: str
    valor: float
    justificacion: str

    def __post_init__(self):
        if (self.componente not in COMPONENTS
                or (self.modo, self.unidad) not in {
                    ("absoluto", "puntos_normalizados"), ("relativo", "fraccion")
                }
                or type(self.valor) not in (int, float) or not -1 <= self.valor <= 1
                or not self.justificacion.strip()):
            raise ValueError("Efecto hipotético inválido.")

    def apply(self, value: float) -> float:
        change = self.valor if self.modo == "absoluto" else value * self.valor
        return max(0.0, min(1.0, value + change))


def parse_effects(body: str) -> tuple[str, dict[str, dict[str, Effect]]]:
    config = json.loads(body)
    if (config["tipo"] != "hipotesis_no_validada" or not config["version"].strip()
            or set(config["perfiles"]) != set(PROFILES)):
        raise ValueError("Configuración de hipótesis inválida.")
    profiles = {name: {code: Effect(**effect) for code, effect in rules.items()}
                for name, rules in config["perfiles"].items()}
    if any(rules.keys() != profiles[PROFILES[0]].keys() for rules in profiles.values()):
        raise ValueError("Los perfiles deben evaluar las mismas medidas.")
    return config["version"], profiles
