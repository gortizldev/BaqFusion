export type CitizenLocalityName =
  | 'Riomar'
  | 'Norte-Centro Histórico'
  | 'Suroriente'
  | 'Suroccidente'
  | 'Metropolitana';

export interface CitizenLocalityMeta {
  name: CitizenLocalityName;
  snapshotLocality: string;
  summary: string;
}

export const CITIZEN_LOCALITIES: CitizenLocalityMeta[] = [
  {
    name: 'Riomar',
    snapshotLocality: 'Localidad Norte',
    summary: 'Sector norte y corredor de arroyos urbanos.',
  },
  {
    name: 'Norte-Centro Histórico',
    snapshotLocality: 'Localidad Centro',
    summary: 'Centro tradicional, comercio y drenaje pluvial.',
  },
  {
    name: 'Suroriente',
    snapshotLocality: 'Localidad Suroriente',
    summary: 'Zonas bajas cercanas a cauces y áreas de recarga.',
  },
  {
    name: 'Suroccidente',
    snapshotLocality: 'Localidad Suroccidente',
    summary: 'Laderas y sectores priorizados por escorrentía.',
  },
  {
    name: 'Metropolitana',
    snapshotLocality: 'Localidad Occidente',
    summary: 'Perímetro occidental y zonas de transición urbana.',
  },
];

export type AlertLevel = 'informativa' | 'preventiva' | 'alerta';
export type DeliveryStatus = 'pendiente' | 'recibida' | 'leida';

export interface AlertSourceContext {
  origen: 'manual' | 'monitor';
  zona?: string | null;
  estacion?: string | null;
  fecha_historica?: string | null;
  precipitacion_mm_h?: number | null;
  umbral_mm_h?: number | null;
  es_reproduccion_sintetica?: boolean;
}

export interface CitizenAlertData {
  id: string;
  title: string;
  message: string;
  level: AlertLevel;
  locality: string;
  zone_id: string | null;
  drill_label: string;
  source_context: AlertSourceContext;
  status: 'borrador' | 'enviada';
  created_by: string;
  created_at: string;
  sent_at: string | null;
}

export interface CitizenDeliveryItem {
  delivery_id: string;
  delivery_status: DeliveryStatus;
  delivery_created_at: string;
  received_at: string | null;
  read_at: string | null;
  alert: CitizenAlertData;
}

export interface CitizenProfileDTO {
  citizen_id: string;
  display_label: string;
  locality: CitizenLocalityName;
  zone_id: string | null;
  consent_enabled: boolean;
  session_revoked: boolean;
  updated_at: string;
}

export interface CitizenProfileResponse {
  perfil: CitizenProfileDTO;
  localidad_snapshot: string;
}

export interface CitizenAlertsListResponse {
  items: CitizenDeliveryItem[];
  no_leidas: number;
  etiqueta_simulacro_obligatoria: string;
}
