export interface Metric {
  n: number;
  mae: number | null;
  rmse: number | null;
  r2: number | null;
  mean_error: number | null;
  negative_predictions: number | null;
  mae_before_clipping: number | null;
  rmse_before_clipping: number | null;
}

export interface ZoneMetric extends Metric {
  zones: number;
  min_test_per_zone: number;
}

export interface SplitPart {
  n: number;
  desde: string | null;
  hasta: string | null;
  dias: number | null;
  por_amenaza: Record<string, number>;
}

export interface Fold {
  train: SplitPart;
  validation: SplitPart;
}

export interface LabelStats {
  min: number;
  median: number;
  max: number;
  mean: number;
  sample_variance: number;
  histogram: Record<string, number>;
}

export interface Audit {
  n: number;
  desde: string;
  hasta: string;
  dias: number;
  dias_con_multiples_eventos: number;
  pares_zona_dia_repetidos: number;
  duplicados_exactos_sin_id: number;
  por_amenaza: Record<string, number>;
  por_zona: Record<string, number>;
  por_anio: Record<string, number>;
  faltantes: Record<string, number>;
  etiquetas: Record<string, LabelStats>;
}

export interface ExperimentConfig {
  version: string;
  seed: number;
  mlp_sensitivity_seeds: number[];
  train_fraction: number;
  development_fraction: number;
  validation_folds: number;
  minimum_group_size: number;
  minimum_mae_gain_fraction: number;
  permutation_repeats: number;
}

export interface Splits {
  train: SplitPart;
  validation: SplitPart;
  test: SplitPart;
  refit: SplitPart;
  folds: Fold[];
}

export interface PoissonCoefficient {
  log: number;
  multiplicador: number;
}

export interface PoissonExplanation {
  intercept_log: number;
  coefficients: Record<string, PoissonCoefficient>;
}

export interface FeatureDelta {
  mean: number;
  std: number;
}

export interface LearningPoint {
  n: number | null;
  hasta: string | null;
  train_mae: number | null;
  validation_mae: number | null;
}

export interface ModelReport {
  params: Record<string, unknown>;
  train: Metric;
  validation: Metric;
  test: Metric;
  test_batch_s: number;
  single_median_s: number;
  fit_s: number;
  test_by_threat: Record<string, Metric>;
  unseen_zones: ZoneMetric;
  learning_curve: LearningPoint[];
  convergence_warnings: string[];
  poisson: PoissonExplanation | null;
  permutation: Record<string, FeatureDelta> | null;
}

export interface Candidate {
  params: Record<string, unknown>;
  seed: number | null;
  validation: Metric | null;
  folds: { metrics: Metric; fit_s: number | null }[];
}

export interface Provenance {
  dataset_sha256: Record<string, string>;
  dataset_manifest_sha256: string | null;
  fecha_corte: string | null;
  manifest_sha256: string;
  trained_at: string;
  dependencies: Record<string, string>;
  run_s: number;
}

export interface Plot {
  id: string;
  titulo: string;
  alt: string;
  disponible: boolean;
}

export interface MlLab {
  contrato: string;
  version: string;
  operational_enabled: boolean;
  objetivo: string;
  variable_objetivo: string;
  auditoria: Audit;
  configuracion: ExperimentConfig;
  cortes: Splits;
  modelos: Record<string, ModelReport>;
  candidatos: Record<string, Candidate[]>;
  procedencia: Provenance;
  graficas: Plot[];
  limitaciones: string[];
}
