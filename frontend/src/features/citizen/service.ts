import { ApiError, fetchJson, getApiBaseUrl } from '@/services/apiClient';
import type { IndicadorPublicoItemDTO, ZonasPublicasGeoJSON } from '@/types/contracts';
import { buildBearerHeaders } from '@/types/session';
import {
  CITIZEN_LOCALITIES,
  type CitizenAlertsListResponse,
  type CitizenDeliveryItem,
  type CitizenLocalityName,
  type CitizenProfileResponse,
} from './types';

export function resolveSnapshotLocality(locality: CitizenLocalityName): string {
  return (
    CITIZEN_LOCALITIES.find((item) => item.name === locality)?.snapshotLocality ??
    locality
  );
}

export async function loadPublicLocalityData(locality: CitizenLocalityName): Promise<{
  indicators: IndicadorPublicoItemDTO[];
  zonesGeoJSON: ZonasPublicasGeoJSON;
}> {
  const snapshotLoc = resolveSnapshotLocality(locality);
  const query = `?localidad=${encodeURIComponent(snapshotLoc)}`;
  const [indResp, zonesResp] = await Promise.all([
    fetchJson<{ items: IndicadorPublicoItemDTO[] }>(
      `/public/indicadores${query}&limite=100`,
    ),
    fetchJson<ZonasPublicasGeoJSON>(`/public/zonas${query}`),
  ]);
  return {
    indicators: indResp.items,
    zonesGeoJSON: zonesResp,
  };
}

export function loadCitizenProfile(token: string): Promise<CitizenProfileResponse> {
  return fetchJson<CitizenProfileResponse>('/ciudadano/perfil', {
    headers: buildBearerHeaders(token),
  });
}

export function updateCitizenPreferences(
  token: string,
  payload: {
    locality?: CitizenLocalityName;
    zone_id?: string | null;
    clear_zone?: boolean;
    consent_enabled?: boolean;
  },
): Promise<CitizenProfileResponse> {
  return fetchJson<CitizenProfileResponse>('/ciudadano/preferencias', {
    method: 'PATCH',
    headers: buildBearerHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function loadCitizenAlerts(token: string): Promise<CitizenAlertsListResponse> {
  return fetchJson<CitizenAlertsListResponse>('/ciudadano/alertas', {
    headers: buildBearerHeaders(token),
  });
}

export function confirmCitizenReceived(
  token: string,
  alertId: string,
): Promise<{ entrega: CitizenDeliveryItem }> {
  return fetchJson<{ entrega: CitizenDeliveryItem }>(
    `/ciudadano/alertas/${encodeURIComponent(alertId)}/recibir`,
    {
      method: 'POST',
      headers: buildBearerHeaders(token),
    },
  );
}

export function confirmCitizenRead(
  token: string,
  alertId: string,
): Promise<{ entrega: CitizenDeliveryItem }> {
  return fetchJson<{ entrega: CitizenDeliveryItem }>(
    `/ciudadano/alertas/${encodeURIComponent(alertId)}/leer`,
    {
      method: 'POST',
      headers: buildBearerHeaders(token),
    },
  );
}

export interface StreamHandlers {
  lastEventId?: string | null;
  signal: AbortSignal;
  onConnected: () => void;
  onAlert: (delivery: CitizenDeliveryItem, eventId: string | null) => void;
  onRevoked: () => void;
}

/**
 * Consume Server-Sent Events usando fetch() para enviar Authorization Bearer
 * en encabezados y nunca en parámetros de URL.
 */
export async function consumeCitizenAlertStream(
  token: string,
  handlers: StreamHandlers,
): Promise<void> {
  const headers: Record<string, string> = {
    ...buildBearerHeaders(token),
    Accept: 'text/event-stream',
  };
  if (handlers.lastEventId) {
    headers['Last-Event-ID'] = handlers.lastEventId;
  }

  const response = await fetch(`${getApiBaseUrl()}/ciudadano/alertas/stream`, {
    method: 'GET',
    headers,
    signal: handlers.signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'No fue posible abrir el canal SSE ciudadano.');
  }
  if (!response.body) {
    throw new Error('El navegador no expuso el flujo SSE de respuesta.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let eventName = 'message';
  let eventId: string | null = null;
  let dataLines: string[] = [];

  const dispatchEvent = () => {
    if (dataLines.length === 0) {
      eventName = 'message';
      eventId = null;
      return;
    }
    const rawData = dataLines.join('\n');
    if (eventName === 'connected') {
      handlers.onConnected();
    } else if (eventName === 'revoked') {
      handlers.onRevoked();
    } else if (eventName === 'alert') {
      try {
        const parsed = JSON.parse(rawData) as CitizenDeliveryItem;
        handlers.onAlert(parsed, eventId);
      } catch {
        // Ignorar trama malformada sin tumbar la suscripción
      }
    }
    eventName = 'message';
    eventId = null;
    dataLines = [];
  };

  while (!handlers.signal.aborted) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex).replace(/\r$/, '');
      buffer = buffer.slice(newlineIndex + 1);

      if (line === '') {
        dispatchEvent();
      } else if (line.startsWith(':')) {
        // Heartbeat / comentario SSE
      } else if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('id:')) {
        eventId = line.slice(3).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
      newlineIndex = buffer.indexOf('\n');
    }
  }
}
