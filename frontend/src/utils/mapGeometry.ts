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

export interface AnalyticalPrismExtraProperties {
  prism_height_m: number;
  prism_kind: 'metric_column_not_building_height';
}

/**
 * Convierte puntos GeoJSON de inmuebles (EPSG:4326) en columnas prismáticas analíticas
 * cuadradas alrededor de cada coordenada. Su altura representa el índice de riesgo (0-100),
 * nunca huellas catastrales ni altura física real de edificaciones.
 */
export function buildAnalyticalPrismsGeoJSON<P extends { puntaje?: number | null }>(
  pointsCollection: {
    type: 'FeatureCollection';
    features: Array<{
      type: 'Feature';
      id?: string | number;
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: P;
    }>;
  },
): {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id?: string | number;
    geometry: { type: 'Polygon'; coordinates: [number, number][][] };
    properties: P & AnalyticalPrismExtraProperties;
  }>;
} {
  // ~13 m en latitud/longitud alrededor del punto en Barranquilla (~10.98° N)
  const dLat = 0.000115;
  const dLon = 0.000118;

  return {
    type: 'FeatureCollection',
    features: pointsCollection.features.map((feature) => {
      const [lon, lat] = feature.geometry.coordinates;
      const puntaje = feature.properties.puntaje;
      const heightM =
        typeof puntaje === 'number' && !Number.isNaN(puntaje)
          ? Math.max(18, Math.round(puntaje * 2.4))
          : 16;

      return {
        type: 'Feature',
        id: feature.id,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [lon - dLon, lat - dLat],
              [lon + dLon, lat - dLat],
              [lon + dLon, lat + dLat],
              [lon - dLon, lat + dLat],
              [lon - dLon, lat - dLat],
            ],
          ],
        },
        properties: {
          ...feature.properties,
          prism_height_m: heightM,
          prism_kind: 'metric_column_not_building_height',
        },
      };
    }),
  };
}
