import type {
  AmenazaCodigo,
  EstadoEvaluacionDTO,
  GeoJsonFeatureCollection,
  GeoJsonPolygon,
  NivelRiesgoDTO,
} from '@/types/contracts';
import { DISPLAY_RISK_META, resolveDisplayRiskState } from '@/utils/contractMeta';

export const BARRANQUILLA_DEFAULT_VIEW = {
  longitude: -74.804,
  latitude: 10.982,
  zoom: 12.15,
  pitch: 0,
  bearing: 0,
} as const;

export const BARRANQUILLA_BOUNDS = {
  minLon: -74.86,
  maxLon: -74.75,
  minLat: 10.925,
  maxLat: 11.045,
} as const;

export function getPolygonCentroid(coordinates: [number, number][][]): [number, number] {
  const ring = coordinates[0] ?? [];
  if (ring.length === 0) {
    return [BARRANQUILLA_DEFAULT_VIEW.longitude, BARRANQUILLA_DEFAULT_VIEW.latitude];
  }
  const unique = ring.length > 1 ? ring.slice(0, -1) : ring;
  let sumLon = 0;
  let sumLat = 0;
  for (const [lon, lat] of unique) {
    sumLon += lon;
    sumLat += lat;
  }
  return [sumLon / unique.length, sumLat / unique.length];
}

export function getPolygonBbox(
  coordinates: [number, number][][],
): [number, number, number, number] {
  const ring = coordinates[0] ?? [];
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lat < minLat) minLat = lat;
    if (lon > maxLon) maxLon = lon;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLon, minLat, maxLon, maxLat];
}

/**
 * Genera un prisma hexagonal analítico centrado en [lon, lat] (EPSG:4326).
 * Representa una columna de métrica territorial, NO la huella catastral física del edificio.
 */
export function createAnalyticalPrismRing(
  lon: number,
  lat: number,
  radiusMeters = 18,
): [number, number][] {
  const metersPerDegLat = 110574;
  const metersPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);
  const dLat = radiusMeters / metersPerDegLat;
  const dLon = radiusMeters / metersPerDegLon;

  const ring: [number, number][] = [];
  const sides = 6;
  for (let i = 0; i < sides; i++) {
    const angle = (Math.PI / 3) * i;
    ring.push([
      Number((lon + dLon * Math.cos(angle)).toFixed(6)),
      Number((lat + dLat * Math.sin(angle)).toFixed(6)),
    ]);
  }
  ring.push(ring[0]);
  return ring;
}

export interface AnalyticalColumnSourceItem {
  id_inmueble: string;
  tipo_amenaza: AmenazaCodigo;
  coordinates: [number, number];
  puntaje: number | null;
  nivel: NivelRiesgoDTO | null;
  estado_evaluacion: EstadoEvaluacionDTO;
}

export interface AnalyticalColumnProperties {
  id_inmueble: string;
  tipo_amenaza: AmenazaCodigo;
  display_state: string;
  color_hex: string;
  altura_metrica_m: number;
}

export function buildAnalyticalColumnsGeoJSON(
  items: AnalyticalColumnSourceItem[],
): GeoJsonFeatureCollection<GeoJsonPolygon, AnalyticalColumnProperties> {
  return {
    type: 'FeatureCollection',
    features: items.map((item) => {
      const displayState = resolveDisplayRiskState(item.estado_evaluacion, item.nivel);
      const colorHex = DISPLAY_RISK_META[displayState].colorHex;
      const alturaMetrica =
        item.puntaje != null ? Math.max(24, Math.round(item.puntaje * 2.6)) : 18;

      return {
        type: 'Feature',
        id: item.id_inmueble,
        geometry: {
          type: 'Polygon',
          coordinates: [
            createAnalyticalPrismRing(item.coordinates[0], item.coordinates[1], 42),
          ],
        },
        properties: {
          id_inmueble: item.id_inmueble,
          tipo_amenaza: item.tipo_amenaza,
          display_state: displayState,
          color_hex: colorHex,
          altura_metrica_m: alturaMetrica,
        },
      };
    }),
  };
}

/**
 * Retícula geográfica local para dar referencia cartográfica en modo sin conexión.
 */
export function buildGraticuleGeoJSON() {
  const features: Array<{
    type: 'Feature';
    geometry: { type: 'LineString'; coordinates: [number, number][] };
    properties: { kind: 'grid' };
  }> = [];

  for (let lon = -74.86; lon <= -74.7501; lon += 0.015) {
    const rounded = Number(lon.toFixed(4));
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [rounded, 10.92],
          [rounded, 11.05],
        ],
      },
      properties: { kind: 'grid' },
    });
  }

  for (let lat = 10.925; lat <= 11.0451; lat += 0.015) {
    const rounded = Number(lat.toFixed(4));
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-74.865, rounded],
          [-74.745, rounded],
        ],
      },
      properties: { kind: 'grid' },
    });
  }

  return {
    type: 'FeatureCollection' as const,
    features,
  };
}

export function isWebGLSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}
