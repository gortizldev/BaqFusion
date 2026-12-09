from dataclasses import dataclass
from datetime import datetime
from typing import Literal

Quality = Literal["disponible", "desconocido", "inválido", "faltante"]
Condition = Literal["alcanzado", "sin_superacion", "informacion_insuficiente",
                    "sin_cobertura", "no_evaluable"]


@dataclass(frozen=True, slots=True)
class Observation:
    id_estacion: str
    fecha_hora: datetime
    lluvia_mm: float | None
    calidad: Quality


@dataclass(frozen=True, slots=True)
class Accumulation:
    id_estacion: str
    referencia: datetime
    inicio: datetime
    fin: datetime
    ventana_horas: int
    esperados: int
    disponibles: int
    lluvia_mm: float | None
    completitud: float
    calidad: Literal["completa", "incompleta"]
    unidad: str = "mm"


@dataclass(frozen=True, slots=True)
class Station:
    id_estacion: str
    nombre: str
    latitud: float
    longitud: float

    def __post_init__(self):
        if not (-90 <= self.latitud <= 90 and -180 <= self.longitud <= 180):
            raise ValueError(f"Coordenadas incompatibles con EPSG:4326: {self.id_estacion}")


@dataclass(frozen=True, slots=True)
class Threshold:
    id_zona: str
    amenaza: str
    valor: float | None
    estado_origen: str
    version: str
    ventana_horas: int = 1
    unidad: str = "mm/h"
    procedencia: str = "zonas_amenaza.geojson:umbral_lluvia_mm_h"
    validacion: str = "sintetico_sin_validacion_operativa"


@dataclass(frozen=True, slots=True)
class Evaluation:
    referencia: datetime
    umbral: Threshold
    estaciones: tuple[str, ...]
    evidencia: tuple[Accumulation, ...]
    estado: Condition
    lluvia_mm: float | None
    explicacion: str
    calidad: str


@dataclass(frozen=True, slots=True)
class Alert:
    id_alerta: str
    inicio: datetime
    actualizacion: datetime
    fin: datetime | None
    estado: Literal["activa", "desconocida", "finalizada"]
    transicion: Literal["inicio", "persistencia", "actualizacion", "perdida", "fin"]
    evaluacion: Evaluation
    datos_sinteticos: bool = True
