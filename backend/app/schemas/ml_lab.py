from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class LabModel(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Metric(LabModel):
    n: int
    mae: float
    rmse: float
    r2: float | None = None
    mean_error: float
    negative_predictions: int
    mae_before_clipping: float | None = None
    rmse_before_clipping: float | None = None


class ThreatMetric(LabModel):
    n: int
    mae: float | None = None
    rmse: float | None = None
    r2: float | None = None
    mean_error: float | None = None
    negative_predictions: int | None = None
    mae_before_clipping: float | None = None
    rmse_before_clipping: float | None = None


class ZoneMetric(Metric):
    zones: int
    min_test_per_zone: int


class SplitPart(LabModel):
    n: int
    desde: str | None = None
    hasta: str | None = None
    dias: int | None = None
    por_amenaza: dict[str, int] = Field(default_factory=dict)


class Fold(LabModel):
    train: SplitPart
    validation: SplitPart


class LabelStats(LabModel):
    min: float
    median: float
    max: float
    mean: float
    sample_variance: float
    histogram: dict[str, int]


class AuditReport(LabModel):
    n: int
    desde: str
    hasta: str
    dias: int
    dias_con_multiples_eventos: int
    pares_zona_dia_repetidos: int
    duplicados_exactos_sin_id: int
    por_amenaza: dict[str, int]
    por_zona: dict[str, int]
    por_anio: dict[str, int]
    faltantes: dict[str, int]
    etiquetas: dict[str, LabelStats]


class ExperimentConfig(LabModel):
    version: str
    seed: int
    mlp_sensitivity_seeds: list[int]
    train_fraction: float
    development_fraction: float
    validation_folds: int
    minimum_group_size: int
    minimum_mae_gain_fraction: float
    permutation_repeats: int


class Splits(LabModel):
    train: SplitPart
    validation: SplitPart
    test: SplitPart
    refit: SplitPart
    folds: list[Fold]


class PoissonCoefficient(LabModel):
    log: float
    multiplicador: float


class PoissonExplanation(LabModel):
    intercept_log: float
    coefficients: dict[str, PoissonCoefficient]


class FeatureDelta(LabModel):
    mean: float
    std: float


class PermutationExplanation(LabModel):
    permutation_delta_mae: dict[str, FeatureDelta]


class ModelReport(LabModel):
    params: dict[str, Any]
    train: Metric
    validation: Metric
    test: Metric
    test_batch_s: float
    single_median_s: float
    fit_s: float
    test_by_threat: dict[str, ThreatMetric]
    unseen_zones: ZoneMetric
    learning_curve: list[dict[str, Any]]
    convergence_warnings: list[str]
    poisson: PoissonExplanation | None = None
    permutation: dict[str, FeatureDelta] | None = None


class CandidateFold(LabModel):
    metrics: Metric
    fit_s: float | None = None


class Candidate(LabModel):
    params: dict[str, Any]
    seed: int | None = None
    validation: Metric | None = None
    folds: list[CandidateFold] = Field(default_factory=list)


class Provenance(LabModel):
    dataset_sha256: dict[str, str]
    dataset_manifest_sha256: str | None = None
    fecha_corte: str | None = None
    manifest_sha256: str
    trained_at: str
    dependencies: dict[str, str]
    run_s: float


class Plot(LabModel):
    id: str
    titulo: str
    alt: str
    disponible: bool


class MLReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    contrato: str = "laboratorio-ml-v1"
    version: str
    operational_enabled: bool
    objetivo: str
    variable_objetivo: str
    auditoria: AuditReport
    configuracion: ExperimentConfig
    cortes: Splits
    modelos: dict[str, ModelReport]
    candidatos: dict[str, list[Candidate]]
    procedencia: Provenance
    graficas: list[Plot]
    limitaciones: list[str]
