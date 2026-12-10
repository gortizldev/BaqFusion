import { fetchJson } from '@/services/apiClient';
import { getOperationalPropertiesGeoJSON } from '@/services/mapService';
import { DISPLAY_RISK_META, resolveDisplayRiskState } from '@/utils/contractMeta';
import type { AmenazaCodigo, EvaluacionRiesgoDTO, InmuebleDTO } from '@/types/contracts';
import { loadTerritory, operationsRequest, type ApiPage } from '../territorial-observations/service';

export interface Station { id_estacion: string; nombre: string; latitud: number; longitud: number }
export interface Threshold { id_zona: string; amenaza: AmenazaCodigo; valor: number | null; unidad: string; procedencia: string }
export type Condition = 'alcanzado' | 'sin_superacion' | 'informacion_insuficiente' | 'sin_cobertura' | 'no_evaluable';
export type EpisodeState = 'activa' | 'desconocida' | 'finalizada';
export interface Observation { id_estacion: string; lluvia_mm: number | null; calidad: string }
export interface Accumulation extends Observation { ventana_horas: number; disponibles: number; esperados: number }
interface Evaluation {
  umbral: Threshold; estaciones: string[]; evidencia: Accumulation[]; lluvia_mm: number | null; explicacion: string;
}
export interface Episode {
  id_alerta: string; inicio: string; fin: string | null; estado: EpisodeState;
  apertura: Evaluation; evaluacion: Evaluation; horas_transcurridas: number;
}
export interface Frame {
  referencia: string;
  observaciones: Observation[];
  acumulaciones: Accumulation[];
  zonas: { id_zona: string; estado: Condition; lluvia_mm: number | null; explicacion: string }[];
  episodios_abiertos: Record<string, Exclude<EpisodeState, 'finalizada'>>;
}
export interface Replay {
  inicio: string; fin: string; zona_horaria: null; ventanas_horas: number[];
  estaciones: Station[]; zonas_cubiertas: Record<string, string[]>; umbrales: Threshold[];
  items: Frame[]; episodios: Episode[];
  indicadores: { umbrales_originales: number; horas_condicion_por_zona: Record<string, number>; alertas_finalizadas: number };
}

export async function loadMonitor(token: string, signal: AbortSignal) {
  const [result, territory] = await Promise.all([
    fetchJson<ApiPage<unknown> & { fotogramas: Replay }>('/monitoreo?incluir_fotogramas=true&limite=1', operationsRequest(token, signal)),
    loadTerritory(token, signal),
  ]);
  if (!result.fotogramas) throw new Error('La API no ofrece fotogramas RAIN-001. Actualiza el backend.');
  return { replay: result.fotogramas, territory, source: result.meta.fuentes?.at(-1)?.conjunto ?? 'RAIN-001' };
}

type OperationalProperty = InmuebleDTO & { evaluaciones: EvaluacionRiesgoDTO[] };

export async function loadZoneProperties(zone: string, token: string, signal: AbortSignal) {
  const params = new URLSearchParams({ id_zona: zone, limite: '100', incluir_evaluaciones: 'true' });
  const init = operationsRequest(token, signal);
  const first = await fetchJson<ApiPage<OperationalProperty>>(`/inmuebles?${params}`, init);
  const items = [...first.items];
  for (let page = 2; (page - 1) * first.paginacion.limite < first.paginacion.total; page++) {
    params.set('pagina', String(page));
    const next = await fetchJson<ApiPage<OperationalProperty>>(`/inmuebles?${params}`, init);
    items.push(...next.items);
  }
  const records = items.flatMap(({ evaluaciones, ...inmueble }) => {
    const evaluacion = evaluaciones.find((item) => item.tipo_amenaza === inmueble.tipo_amenaza);
    return evaluacion ? [{ evaluacion, inmueble }] : [];
  });
  const { features, type } = getOperationalPropertiesGeoJSON(records,
    ({ evaluacion }) => DISPLAY_RISK_META[resolveDisplayRiskState(evaluacion.estado_evaluacion, evaluacion.nivel)].colorHex);
  return { type, features };
}
