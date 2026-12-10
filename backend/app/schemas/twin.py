from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Threat = Literal["inundacion", "deslizamiento", "incendio_forestal"]
Profile = Literal["conservador", "intermedio", "optimista"]
Identifier = Annotated[str, Field(min_length=1, max_length=160)]
MAX_MEASURES = 32
Measures = Annotated[list[Identifier], Field(max_length=MAX_MEASURES)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LegacySimulation(Input):
    id_plan: Identifier
    ids_intervencion: Annotated[Measures, Field(min_length=1)]
    version_configuracion: Identifier


class DynamicSimulation(Input):
    snapshot: Identifier
    id_zona: Identifier | None = None
    amenazas: Annotated[list[Threat], Field(min_length=1, max_length=3)]
    ids_intervencion: Measures
    ids_plan: Annotated[list[Identifier], Field(max_length=14)] = Field(default_factory=list)
    perfil: Profile = "intermedio"
    ids_estrategia: Annotated[list[Identifier], Field(max_length=18)] = Field(default_factory=list)
    aceptar_validacion_condicionada: bool = False

    @model_validator(mode="after")
    def unique_selection(self):
        for values in (self.amenazas, self.ids_intervencion, self.ids_plan, self.ids_estrategia):
            if len(values) != len(set(values)):
                raise ValueError("La selección debe ser única.")
        return self


class Error(BaseModel):
    codigo: str
    mensaje: str
    id_solicitud: str


class SimulationComparison(BaseModel):
    id_inmueble: str
    id_zona: str
    tipo_amenaza: Threat
    puntaje_antes: float | None
    puntaje_despues: float | None
    nivel_antes: Literal["bajo", "moderado", "alto", "critico"] | None
    nivel_despues: Literal["bajo", "moderado", "alto", "critico"] | None
    reduccion_absoluta: float | None
    reduccion_relativa_pct: float | None
    estado_antes: str
    estado_despues: str
    motivo_evaluacion: str | None
    componentes_modificados: dict[str, dict[str, float]]
    intervenciones: list[str]
    supuestos_aplicados: list[dict]


class SensitivityOutcome(BaseModel):
    reduccion_indice: float | None
    inmuebles_bajan: int
    altas_reducidas: int


class StrategyCoverage(BaseModel):
    inmuebles: int
    personas: int | None
    personas_conocidas: int
    inmuebles_con_poblacion_desconocida: int


class StrategyCosts(BaseModel):
    estado: str
    subtotal_conocido_cop: int
    costo_total_cop: int | None
    lineas_conocidas: int
    lineas_pendientes: int
    lineas_no_aplicables: int


class ResolvedMeasure(BaseModel):
    id_intervencion: str
    id_medida: str
    nombre: str
    ids_estrategia: list[str]
    requiere_validacion: bool
    dependencias: list[str]
    validaciones: list[str]
    restricciones: list[str]
    revision_profesional: bool
    alcance: str
    tipo_amenaza: Threat
    id_zona: str
    objetivo: str
    costo_cop: int | None


class StrategyResolution(BaseModel):
    medidas: list[ResolvedMeasure]
    ids_plan: list[str]
    bloqueos: list[str]
    requiere_confirmacion: bool
    limite_medidas: int
    cobertura: StrategyCoverage
    costos: StrategyCosts


class DynamicResult(BaseModel):
    escenario_hipotetico: Literal[True]
    solicitud: DynamicSimulation
    meta: dict
    metadata: dict
    indicators: dict
    comparisons: list[SimulationComparison]
    movements: list[dict]
    sensitivity: dict[Profile, SensitivityOutcome]
    advertencias: list[str]
    tiempo_motor_ms: float
    resolucion: StrategyResolution | None = None


class LegacyResult(BaseModel):
    escenario_hipotetico: Literal[True]
    solicitud: LegacySimulation
    supuestos: list[str]
    cambios: list[dict]
    inmuebles_bajan_nivel: int
    personas_bajan_nivel: int | None
    inmuebles_criticos_antes: int
    inmuebles_criticos_despues: int
    meta: dict


class OptimizeRequest(Input):
    id_plan: Identifier
    presupuesto_cop: Annotated[int, Field(strict=True, ge=0, le=1_000_000_000_000)]
    objetivo: Literal["maximizar_personas_bajan_nivel", "maximizar_inmuebles_bajan_nivel"]
    version_configuracion: Identifier


class StrategyType(BaseModel):
    id_medida: str
    nombre: str
    descripcion: str
    componente: str | None


class StrategyCard(BaseModel):
    id_estrategia: str
    id_zona: str
    tipo_amenaza: Threat
    categoria: str
    alcance: str
    nombre: str
    tipos: list[StrategyType]
    candidatas: int
    elegibles: int
    requieren_validacion: int
    restricciones: list[str]
    validaciones: list[str]
    cobertura: StrategyCoverage
    costos: StrategyCosts


class TwinCatalogResult(BaseModel):
    snapshot: str
    cutoff: str
    baseline: list[dict]
    candidates: list[dict]
    coordinates: dict[str, tuple[float, float]]
    zones: dict
    estrategias: list[StrategyCard]
