import { buildBearerHeaders } from '@/types/session';
import { fetchJson } from '@/services/apiClient';
import type { GeoJsonFeatureCollection, GeoJsonLineString, GeoJsonPolygon, MetaContratoDTO, ZonaOperativaProperties, IndicadorOperativoItemDTO } from '@/types/contracts';

export interface ApiPage<T> {
  items: T[];
  paginacion: { total: number; pagina: number; limite: number };
  meta: MetaContratoDTO;
}

type TerritoryProperties = Omit<ZonaOperativaProperties, 'elemento'> & { elemento: 'zona' | 'cauce' };

export function operationsRequest(token: string, signal: AbortSignal): RequestInit {
  return {
    headers: buildBearerHeaders(token),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  };
}

export async function loadTerritory(token: string, signal: AbortSignal) {
  const init = operationsRequest(token, signal);
  const [geometry, indicators] = await Promise.all([
    fetchJson<GeoJsonFeatureCollection<GeoJsonPolygon | GeoJsonLineString, TerritoryProperties>>('/zonas', init),
    fetchJson<ApiPage<IndicadorOperativoItemDTO>>('/indicadores?limite=100', init),
  ]);
  return {
    zones: { type: 'FeatureCollection' as const, features: geometry.features.flatMap(({ geometry, properties }, index) =>
      geometry.type === 'Polygon' && properties.elemento === 'zona'
        ? [{ type: 'Feature' as const, id: index, geometry, properties: { ...properties, elemento: 'zona' as const } }] : []) },
    cauces: { type: 'FeatureCollection' as const, features: geometry.features.flatMap(({ geometry, properties }, index) =>
      geometry.type === 'LineString' && properties.elemento === 'cauce'
        ? [{ type: 'Feature' as const, geometry, properties: {
            id_cauce: `${properties.id_zona}-${index}`, nombre: properties.nombre_zona,
            id_zona_asociada: properties.id_zona,
          } }] : []) },
    indicators: indicators.items,
  };
}

export type Territory = Awaited<ReturnType<typeof loadTerritory>>;
