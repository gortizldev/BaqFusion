import { fetchJson } from '@/services/apiClient';
import type { AlertLevel, AlertSourceContext, CitizenAlertData } from '@/features/citizen/types';

export interface OperationalDeliveryItem {
  id: string;
  alert_id: string;
  citizen_id: string;
  status: 'pendiente' | 'recibida' | 'leida';
  created_at: string;
  received_at: string | null;
  read_at: string | null;
}

export interface OperationalAlertSummary {
  total: number;
  pendientes: number;
  recibidas: number;
  leidas: number;
}

export interface OperationalAlertItem extends CitizenAlertData {
  resumen_entregas: OperationalAlertSummary;
  entregas?: OperationalDeliveryItem[];
}

export interface OperationalAlertsResponse {
  items: OperationalAlertItem[];
  resumen: {
    total_alertas: number;
    total_entregas: number;
    recepciones_confirmadas: number;
    lecturas_confirmadas: number;
    conexiones_activas: number;
  };
  etiqueta_simulacro_obligatoria: string;
}

export interface OperationalRecipientItem {
  citizen_id: string;
  display_label: string;
  locality: string;
  zone_id: string | null;
  consent_enabled: boolean;
  session_revoked: boolean;
  updated_at: string;
  conexiones_activas: number;
  conectado_sse: boolean;
}

export interface OperationalRecipientsResponse {
  items: OperationalRecipientItem[];
  conexiones_activas_totales: number;
}

export function loadOperationalAlerts(
  signal?: AbortSignal,
): Promise<OperationalAlertsResponse> {
  return fetchJson<OperationalAlertsResponse>('/alertas', { signal });
}

export function loadOperationalRecipients(
  signal?: AbortSignal,
): Promise<OperationalRecipientsResponse> {
  return fetchJson<OperationalRecipientsResponse>('/alertas/destinatarios', { signal });
}

export function loadOperationalAlertDetail(
  alertId: string,
): Promise<{ alerta: OperationalAlertItem }> {
  return fetchJson<{ alerta: OperationalAlertItem }>(
    `/alertas/${encodeURIComponent(alertId)}`,
  );
}

export function createOperationalAlert(
  payload: {
    title: string;
    message: string;
    level: AlertLevel;
    locality: string;
    zone_id?: string | null;
    recipient_ids: string[];
    confirmar_envio: boolean;
    source_context: AlertSourceContext;
  },
): Promise<{ alerta: OperationalAlertItem; enviadas: number }> {
  return fetchJson<{ alerta: OperationalAlertItem; enviadas: number }>('/alertas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function revokeCitizenDeviceSession(
  citizenId: string,
): Promise<{ destinatario: OperationalRecipientItem; sesiones_cerradas: boolean }> {
  return fetchJson<{ destinatario: OperationalRecipientItem; sesiones_cerradas: boolean }>(
    `/alertas/sesiones/${encodeURIComponent(citizenId)}/revocar`,
    { method: 'POST' },
  );
}
