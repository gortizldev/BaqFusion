from typing import Annotated, Literal

from pydantic import BaseModel, Field

from ...schemas.twin import DynamicSimulation, Identifier, Input, OptimizeRequest, Threat

ReportType = Literal["diagnostico", "prevencion", "inmueble", "simulacion", "optimizacion", "evidencia"]
Level = Literal["bajo", "moderado", "alto", "critico"]
EvaluationState = Literal["evaluable", "no_evaluable", "pendiente"]

NOTICE = "Datos sintéticos de demostración. Resultados no equivalentes a una evaluación oficial del riesgo."


class SnapshotInput(Input):
    snapshot: Identifier


class TerritorialInput(SnapshotInput):
    id_zona: Identifier | None = None
    amenaza: Threat | None = None
    localidad: Identifier | None = None
    barrio: Identifier | None = None


class Diagnosis(TerritorialInput):
    tipo: Literal["diagnostico"]


class Ranking(TerritorialInput):
    tipo: Literal["ranking"]
    nivel: Level | None = None
    estado_evaluacion: EvaluationState | None = None


class Prevention(SnapshotInput):
    tipo: Literal["prevencion"]
    id_zona: Identifier
    amenaza: Threat


class PropertySheet(SnapshotInput):
    tipo: Literal["inmueble"]
    id_inmueble: Identifier
    amenaza: Threat | None = None


class Simulation(Input):
    tipo: Literal["simulacion"]
    escenario: DynamicSimulation


class Optimization(SnapshotInput):
    tipo: Literal["optimizacion"]
    parametros: OptimizeRequest


class EvidenceReport(SnapshotInput):
    tipo: Literal["evidencia"]


PDFInput = Annotated[Diagnosis | Prevention | PropertySheet | Simulation | Optimization | EvidenceReport,
                     Field(discriminator="tipo")]
CSVInput = Annotated[Ranking | Prevention | Simulation | Optimization, Field(discriminator="tipo")]


class CatalogEntry(BaseModel):
    tipo: ReportType
    titulo: str
    descripcion: str
    contenido: list[str]
    exportacion: Literal["ranking", "prevencion", "simulacion", "optimizacion"] | None


class CatalogZone(BaseModel):
    id_zona: str
    nombre: str
    localidad: str
    amenazas: list[Threat]
    id_plan: str | None


class Catalog(BaseModel):
    snapshot: str
    fecha_corte: str
    aviso: str
    informes: list[CatalogEntry]
    zonas: list[CatalogZone]
    version_optimizacion: str | None
    puede_generar: bool
