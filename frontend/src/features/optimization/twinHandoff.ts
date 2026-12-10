import type { AmenazaCodigo } from '@/types/contracts';
import type { OptimizeResult } from './model';

export function prepareTwinHandoff(result: OptimizeResult, snapshot: string, zone: string, hazards: AmenazaCodigo[]) {
  const ids = result.ids_intervencion;
  if (!ids.length || ids.length > 32) return null;
  return {
    snapshot,
    id_zona: zone,
    amenazas: hazards,
    ids_plan: [result.solicitud.id_plan],
    ids_intervencion: [...ids],
    perfil: 'intermedio' as const,
    aceptar_validacion_condicionada: false,
  };
}
