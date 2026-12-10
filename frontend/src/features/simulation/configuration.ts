import type { AmenazaCodigo } from '@/types/contracts';
import { fixture } from './fixtures';
import type { Configuration, Measure } from './types';

export const hazards: AmenazaCodigo[] = ['inundacion', 'deslizamiento', 'incendio_forestal'];
export const measureNames: Record<string, string> = {
  control_inundacion: 'Control de inundación',
  estabilidad: 'Estabilidad de ladera',
  vegetacion: 'Gestión de vegetación',
  reubicacion: 'Reubicación hipotética',
};
export const profileNames = {
  conservador: 'Conservador',
  intermedio: 'Intermedio',
  optimista: 'Optimista',
};

export const territoryZones = [...new Map(fixture.zones.features.map(({ properties }) =>
  [properties.id_zona, properties] as const,
)).values()];

export const scenarios = Object.entries(fixture.scenarios).map(([id, entry]) => {
  const { metadata } = entry.profiles.intermedio;
  const threats = [...new Set(metadata.intervenciones.map((measure) => measure.tipo_amenaza))];
  return {
    id,
    label: metadata.nombre,
    config: {
      zone: metadata.zonas.length === 1 ? metadata.zonas[0] : '',
      hazards: threats.length ? threats : hazards,
      measures: metadata.intervenciones.map((measure) => measure.id_intervencion),
      profile: 'intermedio',
    } satisfies Configuration,
  };
});

export const candidates = [...new Map(scenarios.flatMap(({ id }) =>
  fixture.scenarios[id].profiles.intermedio.metadata.intervenciones
    .map((measure) => [measure.id_intervencion, measure] as const),
)).values()];

export const initialConfiguration = scenarios.find(({ id }) => id === 'inundacion')!.config;

export function configurationKey(config: Configuration) {
  return JSON.stringify([config.zone, [...config.hazards].sort(), [...config.measures].sort(), config.profile, [...(config.strategies ?? [])].sort(), !!config.acceptConditions]);
}

export function findScenario(config: Configuration) {
  return scenarios.find(({ config: preset }) =>
    configurationKey({ ...preset, profile: config.profile }) === configurationKey(config));
}

export function availableMeasures(config: Configuration, source = candidates) {
  return source.filter((measure) =>
    (!config.zone || config.zone === measure.id_zona) && config.hazards.includes(measure.tipo_amenaza));
}

export function measuresConflict(a: Measure, b: Measure) {
  const sameScope = (a.id_zona === b.id_zona && a.alcance !== 'individual' && b.alcance !== 'individual')
    || a.inmuebles_objetivo.some((id) => b.inmuebles_objetivo.includes(id));
  return sameScope && (a.incompatible_con.includes(b.id_medida) || b.incompatible_con.includes(a.id_medida));
}

export function validateConfiguration(config: Configuration, source = candidates): string | null {
  if (config.measures.length > 32) return 'Selecciona hasta 32 medidas.';
  if (!config.hazards.length) return 'Selecciona al menos una amenaza.';
  const selected = availableMeasures(config, source).filter((measure) => config.measures.includes(measure.id_intervencion));
  if (selected.length !== config.measures.length) return 'Las medidas deben corresponder a la zona y las amenazas seleccionadas.';
  if (selected.some((a, index) => selected.slice(index + 1).some((b) => measuresConflict(a, b)))) {
    return 'Hay medidas mutuamente excluyentes para un mismo objetivo.';
  }
  return null;
}
