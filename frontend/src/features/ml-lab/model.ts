import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import type { Metric } from './types';

export const MODEL_LABELS: Record<string, string> = {
  dummy: 'Mediana histórica (baseline)',
  poisson: 'Regresión Poisson',
  forest: 'Random Forest',
  mlp: 'Red neuronal MLP',
};

export const MODEL_ORDER = ['dummy', 'poisson', 'forest', 'mlp'];

export const SPLIT_LABELS: Record<string, string> = {
  train: 'Ajuste',
  validation: 'Validación',
  test: 'Prueba',
  refit: 'Reajuste',
};

const NUMBER = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const INTEGER = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const PERCENT = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 });

export function number(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : NUMBER.format(value);
}

export function integer(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : INTEGER.format(value);
}

export function percent(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : PERCENT.format(value);
}

export function seconds(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value < 1 ? `${Math.round(value * 1000)} ms` : `${NUMBER.format(value)} s`;
}

export function threatLabel(key: string): string {
  return AMENAZA_CONTRACT_META[key as keyof typeof AMENAZA_CONTRACT_META]?.label ?? key;
}

export function metricValue(metric: Metric | null | undefined, key: keyof Metric): string {
  if (!metric) return '—';
  const value = metric[key];
  return typeof value === 'number' ? number(value) : '—';
}

export function bestTestMae(modelos: Record<string, { test: Metric }>): string {
  let best = '';
  let value = Number.POSITIVE_INFINITY;
  for (const [name, model] of Object.entries(modelos)) {
    if (model.test.mae != null && model.test.mae < value) {
      value = model.test.mae;
      best = name;
    }
  }
  return best;
}

export function parameters(params: Record<string, unknown>): [string, string][] {
  return Object.entries(params).map(([key, value]) => [key, formatValue(value)]);
}

function formatValue(value: unknown): string {
  if (value == null) return '—';
  if (Array.isArray(value)) return value.map(formatValue).join(' · ');
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, inner]) => `${key}: ${formatValue(inner)}`)
      .join(', ');
  }
  if (typeof value === 'boolean') return value ? 'sí' : 'no';
  return String(value);
}

export function coefficientLabel(raw: string): string {
  return raw
    .replace(/^categorical__id_zona_/, 'Zona ')
    .replace(/^categorical__amenaza_/, 'Amenaza ')
    .replace(/^categorical__mes_/, 'Mes ')
    .replace(/^numeric__/, '')
    .replace(/^categorical__/, '');
}
