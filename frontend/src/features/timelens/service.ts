import { fetchJson } from '@/services/apiClient';
import type { AmenazaCodigo } from '@/types/contracts';
import { operationsRequest, type ApiPage } from '../territorial-observations/service';

export interface HistoryEvent {
  id_evento: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  tipo_evento: string;
  fecha: string;
  barrio: string | null;
  lluvia_mm_24h: number | null;
  viviendas_afectadas: number | null;
  viviendas_destruidas: number | null;
  personas_afectadas: number | null;
  personas_heridas: number | null;
}

export interface HistoryFilters {
  desde: string;
  hasta: string;
  id_zona: string;
  localidad: string;
  amenaza: string;
}

export async function loadHistory(filters: HistoryFilters, token: string, signal: AbortSignal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const init = operationsRequest(token, signal);
  const limit = 100;
  query.set('limite', String(limit));
  const first = await fetchJson<ApiPage<HistoryEvent>>(`/historico?${query}`, init);
  const items = [...first.items];
  for (let page = 2; (page - 1) * first.paginacion.limite < first.paginacion.total; page++) {
    query.set('pagina', String(page));
    const next = await fetchJson<ApiPage<HistoryEvent>>(`/historico?${query}`, init);
    if (next.paginacion.total !== first.paginacion.total || next.meta.fecha_corte !== first.meta.fecha_corte) {
      throw new Error('El conjunto histórico cambió durante la consulta. Vuelve a intentarlo.');
    }
    items.push(...next.items);
  }
  if (items.length !== first.paginacion.total || new Set(items.map((item) => item.id_evento)).size !== items.length) {
    throw new Error('La API devolvió un conjunto histórico incompleto.');
  }
  return { items, meta: first.meta };
}
