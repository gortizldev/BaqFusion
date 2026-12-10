import { fetchJson } from '@/services/apiClient';
import { buildBearerHeaders } from '@/types/session';
import type {
  FieldInboxFilters,
  FieldIndicatorsDTO,
  FieldPendingResponse,
  FieldVisitDetailResponse,
  FieldVisitsListResponse,
  FieldVisitStatus,
  HazardSignalCode,
  ObservationFieldName,
} from './types';

function qs(entries: Array<[string, string | number | undefined | null]>): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

export function loadFieldIndicators(
  token: string,
  signal?: AbortSignal,
): Promise<FieldIndicatorsDTO> {
  return fetchJson<FieldIndicatorsDTO>('/visitas/indicadores', {
    headers: buildBearerHeaders(token),
    signal,
  });
}

export function loadFieldInbox(
  token: string,
  filters: FieldInboxFilters,
  signal?: AbortSignal,
): Promise<FieldPendingResponse> {
  const query = qs([
    ['localidad', filters.localidad],
    ['barrio', filters.barrio],
    ['id_zona', filters.id_zona],
    ['amenaza', filters.amenaza],
    ['prioridad', filters.prioridad],
    ['estado', filters.estado],
    ['calidad_datos', filters.calidad_datos],
    ['buscar', filters.buscar.trim()],
    ['pagina', filters.pagina],
    ['limite', filters.limite],
  ]);
  return fetchJson<FieldPendingResponse>(`/visitas/pendientes${query}`, {
    headers: buildBearerHeaders(token),
    signal,
  });
}

export function loadFieldVisits(
  token: string,
  params: { id_inmueble?: string; estado?: FieldVisitStatus | ''; pagina?: number; limite?: number },
  signal?: AbortSignal,
): Promise<FieldVisitsListResponse> {
  const query = qs([
    ['id_inmueble', params.id_inmueble],
    ['estado', params.estado],
    ['pagina', params.pagina ?? 1],
    ['limite', params.limite ?? 25],
  ]);
  return fetchJson<FieldVisitsListResponse>(`/visitas${query}`, {
    headers: buildBearerHeaders(token),
    signal,
  });
}

export function loadFieldVisitDetail(
  token: string,
  visitId: string,
  signal?: AbortSignal,
): Promise<FieldVisitDetailResponse> {
  return fetchJson<FieldVisitDetailResponse>(`/visitas/${encodeURIComponent(visitId)}`, {
    headers: buildBearerHeaders(token),
    signal,
  });
}

export function createFieldVisit(
  token: string,
  payload: {
    property_id: string;
    scheduled_at: string;
    objective: string;
    planning_notes: string;
  },
): Promise<FieldVisitDetailResponse> {
  return fetchJson<FieldVisitDetailResponse>('/visitas', {
    method: 'POST',
    headers: buildBearerHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function updateFieldVisit(
  token: string,
  visitId: string,
  payload: {
    status?: FieldVisitStatus;
    scheduled_at?: string;
    objective?: string;
    planning_notes?: string;
    reason?: string;
  },
): Promise<FieldVisitDetailResponse> {
  return fetchJson<FieldVisitDetailResponse>(`/visitas/${encodeURIComponent(visitId)}`, {
    method: 'PATCH',
    headers: buildBearerHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function addFieldObservations(
  token: string,
  visitId: string,
  payload: {
    observations: Array<{
      field_name: ObservationFieldName;
      observed_value: string;
      observation: string;
    }>;
    reason?: string;
  },
): Promise<FieldVisitDetailResponse> {
  return fetchJson<FieldVisitDetailResponse>(
    `/visitas/${encodeURIComponent(visitId)}/observaciones`,
    {
      method: 'POST',
      headers: buildBearerHeaders(token),
      body: JSON.stringify(payload),
    },
  );
}

export function finalizeFieldVisit(
  token: string,
  visitId: string,
  payload: {
    visited_at: string;
    observations: Array<{
      field_name: ObservationFieldName;
      observed_value: string;
      observation: string;
    }>;
    hazard_signals: HazardSignalCode[];
    technical_notes: string;
    recommendations: string;
    needs_specialist_review: boolean;
  },
): Promise<FieldVisitDetailResponse> {
  return fetchJson<FieldVisitDetailResponse>(
    `/visitas/${encodeURIComponent(visitId)}/finalizar`,
    {
      method: 'POST',
      headers: buildBearerHeaders(token),
      body: JSON.stringify(payload),
    },
  );
}
