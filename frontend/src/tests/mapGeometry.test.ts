import { describe, expect, it } from 'vitest';
import {
  OPERATIONAL_PROPERTIES_FIXTURE,
  ZONAS_OPERATIVAS_FIXTURE,
} from '@/mocks/territorialMapFixtures';
import {
  getOperationalPropertyRecords,
  getPublicIndicators,
  getPublicZonesGeoJSON,
} from '@/services/mapService';
import {
  BARRANQUILLA_BOUNDS,
  buildAnalyticalColumnsGeoJSON,
  createAnalyticalPrismRing,
} from '@/utils/mapGeometry';

describe('Fixtures ARCH-001 y utilidades geoespaciales (EPSG:4326)', () => {
  it('mantiene cardinalidad DATA-002: 14 zonas y 910 inmuebles (480 / 340 / 90)', () => {
    expect(ZONAS_OPERATIVAS_FIXTURE.features).toHaveLength(14);
    expect(OPERATIONAL_PROPERTIES_FIXTURE).toHaveLength(910);

    const inundacion = OPERATIONAL_PROPERTIES_FIXTURE.filter(
      (r) => r.inmueble.tipo_amenaza === 'inundacion',
    );
    const deslizamiento = OPERATIONAL_PROPERTIES_FIXTURE.filter(
      (r) => r.inmueble.tipo_amenaza === 'deslizamiento',
    );
    const incendio = OPERATIONAL_PROPERTIES_FIXTURE.filter(
      (r) => r.inmueble.tipo_amenaza === 'incendio_forestal',
    );

    expect(inundacion).toHaveLength(480);
    expect(deslizamiento).toHaveLength(340);
    expect(incendio).toHaveLength(90);
  });

  it('usa orden [longitud, latitud] EPSG:4326 válido en zonas e inmuebles', () => {
    for (const rec of OPERATIONAL_PROPERTIES_FIXTURE) {
      const coords = rec.inmueble.ubicacion?.coordinates;
      expect(coords).toBeDefined();
      const [lon, lat] = coords!;
      expect(lon).toBeGreaterThanOrEqual(BARRANQUILLA_BOUNDS.minLon);
      expect(lon).toBeLessThanOrEqual(BARRANQUILLA_BOUNDS.maxLon);
      expect(lat).toBeGreaterThanOrEqual(BARRANQUILLA_BOUNDS.minLat);
      expect(lat).toBeLessThanOrEqual(BARRANQUILLA_BOUNDS.maxLat);
    }
  });

  it('genera prismas analíticos cerrados derivados del puntaje sin inventar geometrías físicas', () => {
    const ring = createAnalyticalPrismRing(-74.8, 10.98);
    expect(ring).toHaveLength(7);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    const columns = buildAnalyticalColumnsGeoJSON([
      {
        id_inmueble: 'INM-DEMO-1',
        tipo_amenaza: 'inundacion',
        coordinates: [-74.8, 10.98],
        puntaje: 80,
        nivel: 'critico',
        estado_evaluacion: 'evaluable',
      },
      {
        id_inmueble: 'INM-DEMO-2',
        tipo_amenaza: 'deslizamiento',
        coordinates: [-74.81, 10.99],
        puntaje: null,
        nivel: null,
        estado_evaluacion: 'pendiente',
      },
    ]);

    expect(columns.features[0].properties.altura_metrica_m).toBe(208);
    expect(columns.features[1].properties.altura_metrica_m).toBe(18);
    expect(columns.features[1].properties.display_state).toBe('pendiente');
  });

  it('proyecta vista pública sin barrios ni campos operativos y respeta estado suprimido', () => {
    const publicZones = getPublicZonesGeoJSON({ hazard: 'all' });
    expect(publicZones.features).toHaveLength(14);
    for (const feat of publicZones.features) {
      expect('barrios' in feat.properties).toBe(false);
      expect('umbral_lluvia_mm_h' in feat.properties).toBe(false);
    }

    const publicIndicators = getPublicIndicators({ hazard: 'all' });
    const suppressed = publicIndicators.filter((i) => i.estado === 'suprimido');
    expect(suppressed.length).toBeGreaterThan(0);
    for (const item of suppressed) {
      expect(item.inmuebles).toBeNull();
      expect(item.personas).toBeNull();
    }

    const criticos = getOperationalPropertyRecords({
      hazard: 'flood',
      riskFilter: 'critico',
    });
    expect(criticos.every((r) => r.inmueble.tipo_amenaza === 'inundacion')).toBe(
      true,
    );
    expect(criticos.every((r) => r.evaluacion.nivel === 'critico')).toBe(true);
  });
});
