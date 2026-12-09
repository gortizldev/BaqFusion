"""Tipos de entrada y salida del simulador."""

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class ScenarioContext:
    identificador: str
    nombre: str
    descripcion: str
    snapshot: str
    fecha_evaluacion: datetime
    perfil: str = "intermedio"
    aceptar_revision_condicionada: bool = False
    dependencias_hipoteticas: frozenset[str] = frozenset()
    restricciones: tuple[str, ...] = ()
    presupuesto_cop: int | None = None
    reubicacion_realizada_hipoteticamente: bool = False


@dataclass(frozen=True)
class Scenario:
    metadata: dict
    comparisons: list[dict]
    indicators: dict
    movements: list[dict]


class InterventionSimulator(Protocol):
    def simular(self, plan: str | tuple[str, ...], medidas: tuple[str, ...],
                contexto: ScenarioContext) -> Scenario: ...
