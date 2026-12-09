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
