import { fetchJson } from '@/services/apiClient';

export const MAX_MESSAGE = 1600;

export type EvidenceNature = 'resultado_sintetico' | 'simulacion_hipotetica' | 'replay_sintetico' | 'experimento_ml';
type EvidenceValue = string | number | boolean | null | EvidenceValue[] | { [key: string]: EvidenceValue };
export type EvidenceRecord = Record<string, EvidenceValue>;

export interface Evidence {
  id: string;
  herramienta: string;
  modulo: string;
  snapshot: string;
  fecha_corte: string;
  naturaleza: EvidenceNature;
  datos_sinteticos: true;
  datos: EvidenceRecord;
}

export interface CopilotStatus {
  estado: 'deshabilitado' | 'sin_configurar' | 'sin_snapshot' | 'sin_verificar' | 'disponible' | 'no_disponible';
  mensaje: string;
  snapshot: string | null;
  id_solicitud: string;
}

export interface CopilotReply {
  id_solicitud: string;
  estado: 'disponible';
  datos_sinteticos: true;
  respuesta: string;
  evidencias: Evidence[];
  herramientas_utilizadas: string[];
  contexto_autorizado: { id_zona?: string | null };
}

export function fetchCopilotStatus(token: string, signal: AbortSignal) {
  return fetchJson<CopilotStatus>('/copilot/status', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}

export function sendCopilotMessage(token: string, message: string, questions: string[], signal: AbortSignal) {
  return fetchJson<CopilotReply>('/copilot/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ mensaje: message, preguntas_previas: questions }),
    signal,
  });
}
