"""Typed local implementation of the conceptual ARCH-001 impact port."""

from dataclasses import dataclass
from datetime import date, datetime
from math import isfinite
from pathlib import Path
from typing import Protocol, runtime_checkable

from .dataset import THREATS
from .models import FEATURES, feature_frame
from .registry import load_pipeline


@dataclass(frozen=True)
class Evento:
    fecha: date
    amenaza: str
    id_zona: str | None


@dataclass(frozen=True)
class FeaturesDisponibles:
    """Inputs are carried by Evento. Reserved for future versioned providers."""


@dataclass(frozen=True)
class EstimacionImpacto:
    estimacion: float
    modelo: str
    version: str
    unidad: str
    supuestos: tuple[str, ...]
    advertencias: tuple[str, ...]
    limitaciones: tuple[str, ...]


@runtime_checkable
class ImpactPredictor(Protocol):
    def estimar(self, evento: Evento, features_disponibles: FeaturesDisponibles,
                instante: datetime) -> EstimacionImpacto: ...


class ExperimentalImpactPredictor:
    def __init__(self, root: Path, name: str, trusted_manifest_sha256: str) -> None:
        self.model, self.manifest = load_pipeline(root, name, trusted_manifest_sha256)
        self.name = name

    def estimar(self, evento: Evento, features_disponibles: FeaturesDisponibles,
                instante: datetime) -> EstimacionImpacto:
        if (not isinstance(evento, Evento) or type(evento.fecha) is not date
                or not isinstance(evento.amenaza, str) or evento.amenaza not in THREATS
                or type(features_disponibles) is not FeaturesDisponibles
                or not isinstance(instante, datetime) or instante.utcoffset() is None):
            raise ValueError("Se requiere un escenario válido y un instante con zona horaria.")
        zone = evento.id_zona
        if zone is not None and (not isinstance(zone, str) or not zone.strip() or len(zone) > 64
                                 or any(not (c.isascii() and (c.isalnum() or c in "-_")) for c in zone)):
            raise ValueError("Código de zona inválido.")
        catalog = self.manifest["zone_threats"]
        if zone in catalog and catalog[zone] != evento.amenaza:
            raise ValueError("La amenaza contradice el catálogo de la zona.")
        warnings = ["Uso experimental con datos sintéticos."]
        if evento.fecha < instante.date():
            warnings.append("Consulta retrospectiva. El modelo no reconstruye la exposición de esa fecha.")
        row = dict(amenaza=evento.amenaza, id_zona=zone, mes=evento.fecha.month)
        encoder = self.model.named_steps["features"].named_transformers_["categorical"]["one_hot"]
        for key, categories in zip(FEATURES, encoder.categories_):
            value = "__faltante__" if row[key] is None else str(row[key])
            if value not in categories:
                warnings.append(f"{key} sin soporte de ajuste. Su bloque categórico queda en cero.")
        prediction = float(self.model.predict(feature_frame([row]))[0])
        if not isfinite(prediction):
            raise ValueError("Estimación no finita.")
        return EstimacionImpacto(
            max(0.0, prediction), self.name, self.manifest["version"], "viviendas_afectadas",
            ("Ocurrencia, amenaza y fecha supuestas para el escenario.",),
            tuple(warnings),
            ("Sin validación en eventos reales, exposición histórica ni intervalos calibrados.",
             "El lote solo cubre eventos con viviendas afectadas. No estima ocurrencia."),
        )
