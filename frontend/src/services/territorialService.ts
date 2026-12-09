import { DEMO_OVERVIEW_BY_HAZARD } from '@/mocks/territorialDemoData';
import type { HazardType, OverviewSnapshot, PriorityZoneSummary } from '@/types/domain';

/**
 * Capa de servicio desacoplada para vistas territoriales.
 * En UI-001 entrega snapshots de demostración explícitamente etiquetados (`isDemo: true`).
 * Tras ARCH-001 y API-001 consumirá rutas reales de FastAPI (/api/v1/...).
 */
export function getOverviewSnapshot(hazard: HazardType): OverviewSnapshot {
  return DEMO_OVERVIEW_BY_HAZARD[hazard];
}

export function getPublicZoneSummaries(hazard: HazardType): PriorityZoneSummary[] {
  return DEMO_OVERVIEW_BY_HAZARD[hazard].priorityZones;
}
