import type { AmenazaCodigo, ZonasPublicasGeoJSON } from '@/types/contracts';
import { hazards } from './configuration';
import { fixture } from './fixtures';
import type { Comparison, Configuration, TwinCatalog } from './types';

export type TerritoryBounds = [[number, number], [number, number]];
type TerritoryScope = Pick<Configuration, 'zone' | 'hazards'>;

export function availableHazards(zone: string, source: Pick<TwinCatalog, 'baseline' | 'zones'> = fixture) {
  if (!zone) return hazards;
  const observed = new Set(source.baseline.filter((row) => row.id_zona === zone).map((row) => row.tipo_amenaza));
  for (const feature of source.zones.features) {
    if (feature.properties.id_zona === zone) observed.add(feature.properties.tipo_amenaza);
  }
  return hazards.filter((hazard) => observed.has(hazard));
}

export function defaultHazards(zone: string, source: Pick<TwinCatalog, 'baseline' | 'zones'> = fixture): AmenazaCodigo[] {
  const declared = source.zones.features.find(({ properties }) => properties.id_zona === zone);
  return declared ? [declared.properties.tipo_amenaza] : availableHazards(zone, source);
}

export function filterComparisons(rows: Comparison[], { zone, hazards }: TerritoryScope) {
  return rows.filter((row) => (!zone || row.id_zona === zone) && hazards.includes(row.tipo_amenaza));
}

export function exploreTerritory(scope: TerritoryScope, source: Pick<TwinCatalog, 'baseline' | 'zones' | 'coordinates'> = fixture) {
  const rows = filterComparisons(source.baseline, scope);
  const zones = {
    ...source.zones,
    features: source.zones.features.filter(({ properties }) => scope.zone
      ? properties.id_zona === scope.zone
      : scope.hazards.includes(properties.tipo_amenaza)).map((feature) => ({
      ...feature,
      properties: {
        ...feature.properties,
        comparison_boundary_only: !scope.hazards.includes(feature.properties.tipo_amenaza),
      },
    })),
  } satisfies ZonasPublicasGeoJSON;

  const positions = zones.features.flatMap(({ geometry }) => geometry.coordinates.flat());
  for (const row of rows) {
    const coordinate = source.coordinates[row.id_inmueble];
    if (coordinate) positions.push(coordinate);
  }

  let bounds: TerritoryBounds | undefined;
  if (positions.length) {
    const longitudes = positions.map(([longitude]) => longitude);
    const latitudes = positions.map(([, latitude]) => latitude);
    bounds = [[Math.min(...longitudes), Math.min(...latitudes)], [Math.max(...longitudes), Math.max(...latitudes)]];
  }

  const scores = rows.flatMap(({ puntaje_antes }) => puntaje_antes === null ? [] : [puntaje_antes]);
  const metrics = {
    evaluations: rows.length,
    properties: new Set(rows.map(({ id_inmueble }) => id_inmueble)).size,
    unevaluable: rows.length - scores.length,
    mean: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
  };
  return { rows, zones, bounds, metrics, coordinates: source.coordinates };
}
