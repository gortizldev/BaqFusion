/**
 * Modelos de vista provisionales para UI-001 / Rediseño.
 * Los contratos definitivos se acordarán en ARCH-001 (contracts/openapi.yaml).
 */

export type HazardType = 'all' | 'flood' | 'landslide' | 'wildfire';

export type SpecificHazardType = Exclude<HazardType, 'all'>;

export type RiskLevel =
  | 'critico'
  | 'alto'
  | 'moderado'
  | 'bajo'
  | 'sin_evaluacion';

export type UserRole = 'funcionario' | 'publico';

export type UiPreviewState =
  | 'ready'
  | 'loading'
  | 'error'
  | 'empty'
  | 'insufficient';

export type DataProvenance = 'data_002_static' | 'pending_risk_001' | 'demo_fixture';

export interface AuditedDatasetBaseline {
  datasetLabel: string;
  propertiesCount: number;
  householdsCount: number;
  totalPopulation: number;
  zonesCount: number;
  historicalEventsCount: number;
  rainObservationsCount: number;
  childrenUnderFiveCount: number;
  olderAdultsCount: number;
  disabilityCount: number;
  overlapNotice: string;
}

export interface DataConfidenceMetric {
  id: string;
  label: string;
  count: number;
  totalReference?: number;
  plainExplanation: string;
  operationalAction: string;
}

export interface TerritorialIndicator {
  id: string;
  label: string;
  value: number;
  displayValue?: string;
  unit?: string;
  helperText: string;
  description: string;
  emphasis?: 'neutral' | 'petrol' | 'risk';
  riskLevel?: RiskLevel;
  provenance: DataProvenance;
  provenanceLabel: string;
  isDemo: boolean;
}

export interface RiskDistributionItem {
  level: RiskLevel;
  count: number;
  percentage: number;
}

/**
 * Resumen agregado por zona o barrio.
 * Nunca contiene datos personales, teléfonos ni registros individuales de hogares.
 */
export interface PriorityZoneSummary {
  id: string;
  zoneCode: string;
  zoneName: string;
  localidad: string;
  barrio: string;
  dominantHazard: SpecificHazardType;
  riskScore?: number;
  riskLevel: RiskLevel;
  affectedProperties: number;
  estimatedPopulation: number;
  vulnerablePopulation: number;
  dataQualityStatus: string;
  interventionPriority: string;
  mainFactor: string;
  recommendedMeasure: string;
  uncertaintyNote: string;
  isDemo: true;
}

export interface OverviewSnapshot {
  isDemo: true;
  datasetNotice: string;
  updatedLabel: string;
  hazard: HazardType;
  indicators: TerritorialIndicator[];
  distribution: RiskDistributionItem[];
  priorityZones: PriorityZoneSummary[];
}
