/**
 * Modelos de vista provisionales para UI-001.
 * Los contratos definitivos se acordarán en ARCH-001 (contracts/openapi.yaml).
 */

export type HazardType = 'all' | 'flood' | 'landslide' | 'wildfire';

export type SpecificHazardType = Exclude<HazardType, 'all'>;

export type RiskLevel = 'critico' | 'alto' | 'moderado' | 'bajo';

export type UserRole = 'funcionario' | 'publico';

export type UiPreviewState = 'ready' | 'loading' | 'error' | 'empty';

export interface TerritorialIndicator {
  id: string;
  label: string;
  value: number;
  unit?: string;
  helperText: string;
  description: string;
  emphasis?: 'neutral' | 'petrol' | 'risk';
  riskLevel?: RiskLevel;
  isDemo: true;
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
  riskScore: number;
  riskLevel: RiskLevel;
  affectedProperties: number;
  estimatedPopulation: number;
  vulnerablePopulation: number;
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
