"""Tipos de dominio independientes del transporte."""

from dataclasses import dataclass
from datetime import date, datetime
from typing import Mapping, Protocol


@dataclass(frozen=True)
class Context:
    snapshot: str
    cutoff: date
    attempted_at: datetime

    def __post_init__(self):
        if self.attempted_at.utcoffset() is None or self.attempted_at.date() < self.cutoff:
            raise ValueError("El instante de evaluación debe incluir offset y respetar el corte.")

    def source(self, name: str) -> dict:
        return {"conjunto": name, "version": self.snapshot, "fecha_corte": self.cutoff.isoformat()}


@dataclass(frozen=True)
class Features:
    property: Mapping
    population: Mapping
    crossing: Mapping
    quality: Mapping
    spatial_levels: tuple[str, ...] = ()

    def hypothetical(self, *, physical: Mapping | None = None,
                     population: Mapping | None = None) -> "Features":
        """Copia de características para escenarios, con estados actualizados."""
        from dataclasses import replace

        changes = dict(physical or {})
        states = dict(self.property.get("estados_campos", {}))
        for field, value in changes.items():
            if field not in states or field in {"id_inmueble", "id_zona", "tipo_amenaza",
                                                "latitud", "longitud", "nivel_amenaza"}:
                raise ValueError(f"Característica hipotética no admitida: {field}")
            states[field] = "desconocido" if value is None else "disponible"
        population_changes = dict(population or {})
        if set(population_changes) - (self.population.keys() - {"id_inmueble"}):
            raise ValueError("Característica poblacional hipotética no admitida.")
        return replace(self, property=dict(self.property, **changes, estados_campos=states),
                       population=dict(self.population, **population_changes))


class FeatureProvider(Protocol):
    def obtener(self, id_inmueble: str, amenaza: str, snapshot: str) -> Features: ...


@dataclass(frozen=True)
class ImpactEstimate:
    value: float
    target: str
    unit: str
    scope: str
    version: str


class ImpactPredictor(Protocol):
    def estimar(self, evento: Mapping, features_disponibles: Mapping,
                instante: datetime) -> ImpactEstimate: ...


@dataclass(frozen=True)
class Factor:
    code: str
    component: str
    observed: object
    state: str
    unit: str
    transformation: str
    source: str
    normalized: float | None
    weight: float | None = None

    @property
    def contribution(self) -> float | None:
        if self.weight is None or self.normalized is None:
            return None
        return self.weight * self.normalized

    def dto(self, context: Context) -> dict:
        contribution = self.contribution
        evidence = (f"Valor observado: {self.observed} ({self.unit})"
                    if self.state == "disponible" else f"Estado de la evidencia: {self.state}")
        detail = "Sin contribución al componente"
        if contribution is not None:
            detail = f"Contribución matemática al componente: {contribution:.8g}"
        return dict(codigo=self.code, componente=self.component, estado=self.state,
                    descripcion=f"{evidence}. {self.transformation}. {detail}.",
                    valor_normalizado=self.normalized, peso=self.weight,
                    fuente=context.source(self.source))
