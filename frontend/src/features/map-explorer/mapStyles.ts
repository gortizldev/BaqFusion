import type { StyleSpecification } from 'maplibre-gl';
import type { BasemapStyleId } from '@/types/contracts';

/**
 * Estilo vectorial 100% local sin dependencia de teselas ni fuentes externas.
 * Garantiza disponibilidad offline y en redes restringidas.
 */
export function buildLocalMapStyle(isDark: boolean): StyleSpecification {
  return {
    version: 8,
    name: isDark ? 'BAQ Fusion Local Oscuro' : 'BAQ Fusion Local Claro',
    sources: {},
    layers: [
      {
        id: 'local-background',
        type: 'background',
        paint: {
          'background-color': isDark ? '#0c1620' : '#eef3f5',
        },
      },
    ],
  };
}

/** OpenFreeMap's public vector styles; MapLibre reads attribution from each style. */
export function buildOpenFreeMapStyle(isDark: boolean): string {
  return `https://tiles.openfreemap.org/styles/${isDark ? 'dark' : 'positron'}`;
}

export function getMapStyle(
  basemap: BasemapStyleId,
  isDark: boolean,
): StyleSpecification | string {
  return basemap === 'osm_carto'
    ? buildOpenFreeMapStyle(isDark)
    : buildLocalMapStyle(isDark);
}
