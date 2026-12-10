import type { AmenazaCodigo } from '@/types/contracts';
import type { TwinHandoffPayload } from '@/types/session';
import type { OptimizeResult } from './model';

export function prepareTwinHandoff(
  result: OptimizeResult,
  snapshot: string,
  zone: string,
  hazards: AmenazaCodigo[],
): TwinHandoffPayload | null {
  const ids = result.ids_intervencion;
  if (!ids.length || ids.length > 32) return null;
  return {
    source: 'optimizer',
    snapshot,
    id_zona: zone || null,
    amenazas: hazards,
    ids_plan: [result.solicitud.id_plan],
    ids_intervencion: [...ids],
    ids_estrategia: [],
    perfil: 'intermedio',
    aceptar_validacion_condicionada: false,
    createdAt: new Date().toISOString(),
    summaryLabel: `${zone} · ${ids.length} medidas MILP`,
  };
}
