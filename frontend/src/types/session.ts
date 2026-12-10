import { ApiError } from '@/services/apiClient';
import type { AmenazaCodigo } from '@/types/contracts';
import type { Profile } from '@/features/simulation/types';

export interface TwinHandoffPayload {
  source: 'planner' | 'optimizer';
  snapshot: string;
  id_zona: string | null;
  amenazas: AmenazaCodigo[];
  ids_plan: string[];
  ids_intervencion: string[];
  ids_estrategia: string[];
  perfil: Profile;
  aceptar_validacion_condicionada: boolean;
  createdAt: string;
  summaryLabel?: string;
}

export interface OptimizerHandoffPayload {
  source: 'planner';
  snapshot: string;
  id_plan: string;
  id_zona: string;
  localidad?: string;
  createdAt: string;
  summaryLabel?: string;
}

export function buildBearerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token.trim()}` };
}

export function isAuthRejectionError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
