import type { Episode, EpisodeState, Condition } from './service';

export const conditionStyle: Record<Condition, { label: string; color: string }> = {
  alcanzado: { label: 'Umbral alcanzado', color: '#b42349' },
  sin_superacion: { label: 'Umbral no alcanzado', color: '#17766f' },
  no_evaluable: { label: 'Sin umbral aplicable', color: '#64748b' },
  informacion_insuficiente: { label: 'Información insuficiente', color: '#b56a17' },
  sin_cobertura: { label: 'Sin cobertura declarada', color: '#526887' },
};

export const episodeLabels: Record<EpisodeState, string> = {
  activa: 'Activo', desconocida: 'Condición desconocida', finalizada: 'Cerrado',
};
export const hourLabel = (stamp: string) => stamp.replace('T', ' ');
export const mm = (value: number | null | undefined) =>
  value == null ? 'Sin información' : `${value.toLocaleString('es-CO', { maximumFractionDigits: 2 })} mm`;

export function episodeOverlaps(episode: Episode, from: string, to: string) {
  return (!to || episode.inicio.slice(0, 10) <= to) && (!from || !episode.fin || episode.fin.slice(0, 10) >= from);
}
