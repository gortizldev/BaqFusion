import { describe, expect, it } from 'vitest';
import {
  OPERATIONAL_PROPERTIES_FIXTURE,
  ZONAS_OPERATIVAS_FIXTURE,
} from '@/mocks/territorialMapFixtures';
import {
  filterOperationalRecords,
  getOperationalPropertiesGeoJSON,
  searchTerritorialEntities,
} from '@/services/mapService';
import {
  BARRANQUILLA_BOUNDS,
  buildAnalyticalPrismsGeoJSON,
} from '@/utils/mapGeometry';

describe('Utilidades geoespaciales, prismas 3D y filtros de mapa (EPSG:4326)', () => {
  it('mantiene cardinalidad DATA-002 en fixture de referencia y orden [lon, lat] válido', () => {
    expect(ZONAS_OPERATIVAS_FIXTURE.features).toHaveLength(14);
    expect(OPERATIONAL_PROPERTIES_FIXTURE).toHaveLength(910);

    for (const rec of OPERATIONAL_PROPERTIES_FIXTURE.slice(0, 40)) {
      const coords = rec.inmueble.ubicacion?.coordinates;
      expect(coords).toBeDefined();
      const [lon, lat] = coords!;
      expect(lon).toBeGreaterThanOrEqual(BARRANQUILLA_BOUNDS.minLon);
      expect(lon).toBeLessThanOrEqual(BARRANQUILLA_BOUNDS.maxLon);
      expect(lat).toBeGreaterThanOrEqual(BARRANQUILLA_BOUNDS.minLat);
      expect(lat).toBeLessThanOrEqual(BARRANQUILLA_BOUNDS.maxLat);
    }
  });

  it('construye prismas analíticos 3D sin inventar alturas físicas de edificios', () => {
    const points = getOperationalPropertiesGeoJSON(
      OPERATIONAL_PROPERTIES_FIXTURE.slice(0, 5),
      () => '#0f4c5c',
    );
    const prisms = buildAnalyticalPrismsGeoJSON(points);

    expect(prisms.features).toHaveLength(points.features.length);
    for (const feat of prisms.features) {
      expect(feat.geometry.type).toBe('Polygon');
      expect(feat.geometry.coordinates[0]).toHaveLength(5);
      expect(feat.properties.prism_kind).toBe('metric_column_not_building_height');
      expect(feat.properties.prism_height_m).toBeGreaterThanOrEqual(16);
    }
  });

  it('filtra por nivel de riesgo y bloquea búsqueda individual en consulta pública', () => {
    const altos = filterOperationalRecords(OPERATIONAL_PROPERTIES_FIXTURE, 'alto');
    expect(altos.every((r) => r.evaluacion.nivel === 'alto')).toBe(true);

    const publicResults = searchTerritorialEntities(
      'INM-0001',
      'publico',
      ZONAS_OPERATIVAS_FIXTURE,
      OPERATIONAL_PROPERTIES_FIXTURE,
    );
    expect(publicResults.some((r) => r.kind === 'inmueble')).toBe(false);

    const officialResults = searchTerritorialEntities(
      'INM-0001',
      'funcionario',
      ZONAS_OPERATIVAS_FIXTURE,
      OPERATIONAL_PROPERTIES_FIXTURE,
    );
    expect(officialResults.some((r) => r.kind === 'inmueble')).toBe(true);
  });
});
