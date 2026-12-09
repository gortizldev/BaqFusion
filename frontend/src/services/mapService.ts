import {
  CAUCES_FIXTURE,
  ESTACIONES_LLUVIA_FIXTURE,
  FIXTURE_META,
  OPERATIONAL_INDICATORS_FIXTURE,
  OPERATIONAL_PROPERTIES_FIXTURE,
  PUBLIC_INDICATORS_FIXTURE,
  ZONAS_OPERATIVAS_FIXTURE,
  type OperationalPropertyRecord,
} from '@/mocks/territorialMapFixtures';
import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  MapSearchResult,
  RiskFilterLevel,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import { hazardTypeToAmenazaCodigo, resolveDisplayRiskState } from '@/utils/contractMeta';
import { getPolygonCentroid } from '@/utils/mapGeometry';
import type { HazardType, UserRole } from '@/types/domain';

export interface MapQueryFilters {
  hazard: HazardType;
  riskFilter?: RiskFilterLevel;
}

export interface OperationalPropertyPointProperties {
  id_inmueble: string;
  id_zona_declarada: string;
  barrio: string;
  localidad: string;
  tipo_amenaza: AmenazaCodigo;
  nivel_amenaza: string;
  puntaje: number | null;
  display_state: string;
  prioridad_inspeccion: string;
  prioridad_intervencion: string;
  color_hex: string;
  comparison_changed?: boolean;
  is_pending_inspection: boolean;
}

function matchesHazardFilter(
  amenaza: AmenazaCodigo,
  hazard: HazardType,
): boolean {
  const code = hazardTypeToAmenazaCodigo(hazard);
  return code === null || amenaza === code;
}

function matchesRiskFilter(
  record: OperationalPropertyRecord,
  riskFilter: RiskFilterLevel = 'all',
): boolean {
  if (riskFilter === 'all') return true;
  const displayState = resolveDisplayRiskState(
    record.evaluacion.estado_evaluacion,
    record.evaluacion.nivel,
  );
  return displayState === riskFilter;
}

/**
 * Proyección pública estricta: SOLO polígonos de zona y lista cerrada de campos.
 * Nunca incluye coordenadas de inmuebles, barrios detallados ni hogares.
 */
export function getPublicZonesGeoJSON(filters: MapQueryFilters): ZonasPublicasGeoJSON {
  return {
    type: 'FeatureCollection',
    features: ZONAS_OPERATIVAS_FIXTURE.features
      .filter((f) => matchesHazardFilter(f.properties.tipo_amenaza, filters.hazard))
      .map((f) => ({
        type: 'Feature',
        id: f.properties.id_zona,
        geometry: f.geometry,
        properties: {
          id_zona: f.properties.id_zona,
          tipo_amenaza: f.properties.tipo_amenaza,
          nombre_zona: f.properties.nombre_zona,
          localidad: f.properties.localidad,
          elemento: 'zona',
          nivel_amenaza: f.properties.nivel_amenaza,
        },
      })),
    meta: FIXTURE_META,
  };
}

export function getPublicIndicators(
  filters: MapQueryFilters,
): IndicadorPublicoItemDTO[] {
  return PUBLIC_INDICATORS_FIXTURE.filter((item) =>
    matchesHazardFilter(item.tipo_amenaza, filters.hazard),
  );
}

export function getOperationalZonesGeoJSON(
  filters: MapQueryFilters,
): ZonasOperativasGeoJSON {
  return {
    type: 'FeatureCollection',
    features: ZONAS_OPERATIVAS_FIXTURE.features.filter((f) =>
      matchesHazardFilter(f.properties.tipo_amenaza, filters.hazard),
    ),
    meta: FIXTURE_META,
  };
}

export function getOperationalIndicators(
  filters: MapQueryFilters,
): IndicadorOperativoItemDTO[] {
  return OPERATIONAL_INDICATORS_FIXTURE.filter((item) =>
    matchesHazardFilter(item.tipo_amenaza, filters.hazard),
  );
}

export function getOperationalPropertyRecords(
  filters: MapQueryFilters,
): OperationalPropertyRecord[] {
  return OPERATIONAL_PROPERTIES_FIXTURE.filter(
    (record) =>
      matchesHazardFilter(record.inmueble.tipo_amenaza, filters.hazard) &&
      matchesRiskFilter(record, filters.riskFilter),
  );
}

export function getOperationalPropertiesGeoJSON(
  records: OperationalPropertyRecord[],
  colorResolver: (record: OperationalPropertyRecord) => string,
): GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> {
  return {
    type: 'FeatureCollection',
    features: records
      .filter((r) => r.inmueble.ubicacion !== null)
      .map((r) => {
        const displayState = resolveDisplayRiskState(
          r.evaluacion.estado_evaluacion,
          r.evaluacion.nivel,
        );
        return {
          type: 'Feature',
          id: r.inmueble.id_inmueble,
          geometry: r.inmueble.ubicacion!,
          properties: {
            id_inmueble: r.inmueble.id_inmueble,
            id_zona_declarada: r.inmueble.id_zona_declarada,
            barrio: r.inmueble.barrio,
            localidad: r.inmueble.localidad,
            tipo_amenaza: r.inmueble.tipo_amenaza,
            nivel_amenaza: r.inmueble.nivel_amenaza,
            puntaje: r.evaluacion.puntaje,
            display_state: displayState,
            prioridad_inspeccion: r.inmueble.calidad.prioridad_inspeccion ?? 'baja',
            prioridad_intervencion: r.evaluacion.prioridad_intervencion ?? 'pendiente',
            color_hex: colorResolver(r),
            is_pending_inspection:
              r.inmueble.calidad.reciente_pendiente_inspeccion ||
              r.inmueble.calidad.estado_inspeccion === 'sin_registro',
          },
        };
      }),
    meta: FIXTURE_META,
  };
}

export function getFichaInmueble(idInmueble: string): FichaInmuebleDTO | null {
  const found = OPERATIONAL_PROPERTIES_FIXTURE.find(
    (r) => r.inmueble.id_inmueble === idInmueble,
  );
  if (!found) return null;

  return {
    inmueble: found.inmueble,
    evaluaciones: [found.evaluacion],
    intervenciones_sugeridas: null,
    nota_intervenciones:
      'Catálogo de medidas y costos pendiente de PLAN-001. Ninguna medida sustituye validación humana en terreno.',
    meta: FIXTURE_META,
  };
}

export function getZoneFeatureById(idZona: string) {
  return ZONAS_OPERATIVAS_FIXTURE.features.find(
    (f) => f.properties.id_zona === idZona,
  );
}

export function getCaucesGeoJSON(): GeoJsonFeatureCollection<
  GeoJsonLineString,
  CauceFeatureProperties
> {
  return CAUCES_FIXTURE;
}

export function getEstacionesLluviaGeoJSON(): GeoJsonFeatureCollection<
  GeoJsonPoint,
  EstacionLluviaFeatureProperties
> {
  return ESTACIONES_LLUVIA_FIXTURE;
}

export function searchTerritorialEntities(
  query: string,
  role: UserRole,
  filters: MapQueryFilters,
): MapSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const results: MapSearchResult[] = [];
  const zones = ZONAS_OPERATIVAS_FIXTURE.features.filter((z) =>
    matchesHazardFilter(z.properties.tipo_amenaza, filters.hazard),
  );

  for (const zone of zones) {
    const p = zone.properties;
    const centroid = getPolygonCentroid(zone.geometry.coordinates);

    if (
      p.nombre_zona.toLowerCase().includes(normalized) ||
      p.id_zona.toLowerCase().includes(normalized) ||
      p.localidad.toLowerCase().includes(normalized)
    ) {
      results.push({
        kind: 'zona',
        id: p.id_zona,
        label: p.nombre_zona,
        subtitle: `${p.id_zona} · Localidad ${p.localidad}`,
        amenaza: p.tipo_amenaza,
        coordinates: centroid,
        zoom: 13.8,
      });
    }

    if (role === 'funcionario') {
      for (const barrio of p.barrios) {
        if (barrio.toLowerCase().includes(normalized)) {
          results.push({
            kind: 'barrio',
            id: p.id_zona,
            label: `Barrio ${barrio}`,
            subtitle: `${p.nombre_zona} · ${p.localidad}`,
            amenaza: p.tipo_amenaza,
            coordinates: centroid,
            zoom: 14.2,
          });
        }
      }
    }
  }

  // Solo el rol Funcionario puede buscar inmuebles individuales
  if (role === 'funcionario') {
    const props = getOperationalPropertyRecords(filters);
    for (const rec of props) {
      if (results.length >= 10) break;
      const inm = rec.inmueble;
      if (
        inm.ubicacion &&
        (inm.id_inmueble.toLowerCase().includes(normalized) ||
          inm.barrio.toLowerCase().includes(normalized))
      ) {
        results.push({
          kind: 'inmueble',
          id: inm.id_inmueble,
          label: inm.id_inmueble,
          subtitle: `${inm.barrio} · ${inm.id_zona_declarada}`,
          amenaza: inm.tipo_amenaza,
          coordinates: inm.ubicacion.coordinates,
          zoom: 15.8,
        });
      }
    }
  }

  return results.slice(0, 10);
}
