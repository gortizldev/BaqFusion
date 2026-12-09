import {
  DATA_002_BASELINE,
  DATA_002_CONFIDENCE_METRICS,
  DEMO_OVERVIEW_BY_HAZARD,
} from '@/mocks/territorialDemoData';
import type {
  AuditedDatasetBaseline,
  DataConfidenceMetric,
  HazardType,
  OverviewSnapshot,
  PriorityZoneSummary,
} from '@/types/domain';

/**
 * Capa de servicio desacoplada para vistas territoriales.
 * Entrega datos estáticos confirmados por DATA-002 y snapshots demo etiquetados (`isDemo: true`).
 * Tras ARCH-001 y API-001 consumirá rutas reales de FastAPI (/api/v1/...).
 */
export function getOverviewSnapshot(hazard: HazardType): OverviewSnapshot {
  return DEMO_OVERVIEW_BY_HAZARD[hazard];
}

export function getPublicZoneSummaries(hazard: HazardType): PriorityZoneSummary[] {
  return DEMO_OVERVIEW_BY_HAZARD[hazard].priorityZones;
}

export function getAuditedBaseline(): AuditedDatasetBaseline {
  return DATA_002_BASELINE;
}

export function getDataConfidenceSummary(): DataConfidenceMetric[] {
  return DATA_002_CONFIDENCE_METRICS;
}
