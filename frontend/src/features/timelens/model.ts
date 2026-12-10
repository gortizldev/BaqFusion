import type { HistoryEvent } from './service';

export const impactFields = {
  viviendas_afectadas: 'Viviendas afectadas registradas',
  viviendas_destruidas: 'Viviendas destruidas registradas',
  personas_afectadas: 'Personas afectadas por evento',
  personas_heridas: 'Personas heridas por evento',
} as const;

export type ImpactField = keyof typeof impactFields;
export const impactKeys = Object.keys(impactFields) as ImpactField[];

function counts(events: HistoryEvent[], key: (event: HistoryEvent) => string) {
  const totals = new Map<string, number>();
  for (const event of events) {
    const id = key(event);
    totals.set(id, (totals.get(id) ?? 0) + 1);
  }
  return totals;
}

export function describeHistory(events: HistoryEvent[]) {
  const years = counts(events, ({ fecha }) => fecha.slice(0, 4));
  const threats = counts(events, ({ tipo_amenaza }) => tipo_amenaza);
  const zones = counts(events, ({ id_zona }) => id_zona);
  const impacts = impactKeys.map((key) => {
    const known = events.flatMap((event) => event[key] == null ? [] : [event[key]]);
    return { key, total: known.length ? known.reduce((sum, value) => sum + value, 0) : null, missing: events.length - known.length };
  });
  const first = events[0]?.fecha;
  const last = events.at(-1)?.fecha;
  const series: [string, number][] = [];
  if (first && last) {
    for (let year = Number(first.slice(0, 4)); year <= Number(last.slice(0, 4)); year++) {
      series.push([String(year), years.get(String(year)) ?? 0]);
    }
  }
  return { years: series, threats, zones, impacts, first, last };
}
