import type {
  AmenazaCodigo,
  CalidadInformacionDTO,
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  EvaluacionRiesgoDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  InmuebleDTO,
  MetaContratoDTO,
  NivelAmenaza,
  NivelRiesgoDTO,
  PrioridadNivel,
  ZonasOperativasGeoJSON,
} from '@/types/contracts';

/**
 * Fixtures sintéticos reproducibles para UI-002 alineados con DATA-002 y ARCH-001:
 * - 14 zonas
 * - 910 inmuebles (480 inundación, 340 deslizamiento, 90 incendio_forestal)
 * - 41 construcciones recientes, 39 pendientes de inspección, 37 estructura incompleta
 * - 4 cauces y 4 estaciones de lluvia
 *
 * NOTA: Los puntajes mostrados en evaluaciones de demostración son fixtures etiquetados
 * ("fixture_ui002_pendiente_risk001") hasta integrar el motor real RISK-001 + API-001.
 */

export const FIXTURE_META: MetaContratoDTO = {
  version_contrato: '1.0.0',
  datos_sinteticos: true,
  fecha_corte: '2026-12-09',
  fuentes: [
    {
      conjunto: 'fixture_sintetico_ui002_data002',
      version: '1.0.0',
      fecha_corte: '2026-12-09',
    },
  ],
};

interface ZoneBlueprint {
  id_zona: string;
  nombre_zona: string;
  localidad: string;
  barrios: string[];
  tipo_amenaza: AmenazaCodigo;
  nivel_amenaza: NivelAmenaza;
  umbral_lluvia_mm_h: number | null;
  targetCount: number;
  suppressedInPublic: boolean;
  center: [number, number]; // [lon, lat] EPSG:4326
  halfWidth: number;
  halfHeight: number;
}

const ZONE_BLUEPRINTS: ZoneBlueprint[] = [
  {
    id_zona: 'ZONA-01',
    nombre_zona: 'Sector Cauce Sur',
    localidad: 'Suroriente',
    barrios: ['Las Brisas', 'La Magdalena'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: 42,
    targetCount: 95,
    suppressedInPublic: false,
    center: [-74.782, 10.952],
    halfWidth: 0.011,
    halfHeight: 0.0085,
  },
  {
    id_zona: 'ZONA-02',
    nombre_zona: 'Corredor Arroyo Don Juan',
    localidad: 'Suroccidente',
    barrios: ['San José', 'Alfonso López'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: 38,
    targetCount: 88,
    suppressedInPublic: false,
    center: [-74.805, 10.964],
    halfWidth: 0.01,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-03',
    nombre_zona: 'Franja Baja del Caño',
    localidad: 'Centro Histórico',
    barrios: ['Barrio Abajo', 'Villanueva'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 50,
    targetCount: 82,
    suppressedInPublic: false,
    center: [-74.778, 10.986],
    halfWidth: 0.0095,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-04',
    nombre_zona: 'Ladera Alta Norte',
    localidad: 'Riomar',
    barrios: ['Mirador del Cerro', 'Altos de Riomar'],
    tipo_amenaza: 'deslizamiento',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: 45,
    targetCount: 84,
    suppressedInPublic: false,
    center: [-74.828, 11.012],
    halfWidth: 0.0105,
    halfHeight: 0.0085,
  },
  {
    id_zona: 'ZONA-05',
    nombre_zona: 'Escarpe Occidental',
    localidad: 'Suroccidente',
    barrios: ['La Paz', 'Ciudad Modesto'],
    tipo_amenaza: 'deslizamiento',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: 40,
    targetCount: 78,
    suppressedInPublic: false,
    center: [-74.838, 10.976],
    halfWidth: 0.011,
    halfHeight: 0.009,
  },
  {
    id_zona: 'ZONA-06',
    nombre_zona: 'Cuenca Media Oriental',
    localidad: 'Metropolitana',
    barrios: ['Las Américas', 'Santodomingo'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 48,
    targetCount: 76,
    suppressedInPublic: false,
    center: [-74.802, 10.942],
    halfWidth: 0.011,
    halfHeight: 0.0075,
  },
  {
    id_zona: 'ZONA-07',
    nombre_zona: 'Humedal Central',
    localidad: 'Norte-Centro',
    barrios: ['San Martín', 'El Prado Sur'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: 44,
    targetCount: 74,
    suppressedInPublic: false,
    center: [-74.796, 10.985],
    halfWidth: 0.009,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-08',
    nombre_zona: 'Talud La Colina',
    localidad: 'Suroccidente',
    barrios: ['La Colina', 'Nueva Granada'],
    tipo_amenaza: 'deslizamiento',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 52,
    targetCount: 68,
    suppressedInPublic: false,
    center: [-74.822, 10.988],
    halfWidth: 0.0095,
    halfHeight: 0.0075,
  },
  {
    id_zona: 'ZONA-09',
    nombre_zona: 'Borde Forestal Oriente',
    localidad: 'Riomar',
    barrios: ['Bosques del Este', 'Villa Carolina Norte'],
    tipo_amenaza: 'incendio_forestal',
    nivel_amenaza: 'alta',
    umbral_lluvia_mm_h: null,
    targetCount: 42,
    suppressedInPublic: false,
    center: [-74.794, 11.018],
    halfWidth: 0.0105,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-10',
    nombre_zona: 'Ronda Arroyo El Salao',
    localidad: 'Metropolitana',
    barrios: ['El Bosque', '7 de Abril'],
    tipo_amenaza: 'inundacion',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 46,
    targetCount: 65,
    suppressedInPublic: false,
    center: [-74.822, 10.953],
    halfWidth: 0.011,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-11',
    nombre_zona: 'Loma Las Flores',
    localidad: 'Riomar',
    barrios: ['Las Flores', 'Siape'],
    tipo_amenaza: 'deslizamiento',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 49,
    targetCount: 60,
    suppressedInPublic: false,
    center: [-74.814, 11.026],
    halfWidth: 0.01,
    halfHeight: 0.0075,
  },
  {
    id_zona: 'ZONA-12',
    nombre_zona: 'Pendiente Sur Occidente',
    localidad: 'Suroccidente',
    barrios: ['El Pueblo', 'Los Olivos'],
    tipo_amenaza: 'deslizamiento',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: 55,
    targetCount: 50,
    suppressedInPublic: true,
    center: [-74.844, 10.996],
    halfWidth: 0.0095,
    halfHeight: 0.008,
  },
  {
    id_zona: 'ZONA-13',
    nombre_zona: 'Interfaz Vegetal Sur',
    localidad: 'Metropolitana',
    barrios: ['Carrizal', 'Buenos Aires'],
    tipo_amenaza: 'incendio_forestal',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: null,
    targetCount: 28,
    suppressedInPublic: false,
    center: [-74.79, 10.935],
    halfWidth: 0.0095,
    halfHeight: 0.007,
  },
  {
    id_zona: 'ZONA-14',
    nombre_zona: 'Reserva Seca Norte',
    localidad: 'Riomar',
    barrios: ['La Playa', 'Corredor Universitario'],
    tipo_amenaza: 'incendio_forestal',
    nivel_amenaza: 'media',
    umbral_lluvia_mm_h: null,
    targetCount: 20,
    suppressedInPublic: true,
    center: [-74.842, 11.025],
    halfWidth: 0.009,
    halfHeight: 0.007,
  },
];

function createZonePolygon(zone: ZoneBlueprint): [number, number][][] {
  const [lon, lat] = zone.center;
  const w = zone.halfWidth;
  const h = zone.halfHeight;
  // Polígono irregular ligero de 6 vértices (EPSG:4326 [lon, lat])
  return [
    [
      [Number((lon - w).toFixed(5)), Number((lat - h * 0.65).toFixed(5))],
      [Number((lon - w * 0.35).toFixed(5)), Number((lat - h).toFixed(5))],
      [Number((lon + w * 0.85).toFixed(5)), Number((lat - h * 0.75).toFixed(5))],
      [Number((lon + w).toFixed(5)), Number((lat + h * 0.55).toFixed(5))],
      [Number((lon + w * 0.2).toFixed(5)), Number((lat + h).toFixed(5))],
      [Number((lon - w * 0.85).toFixed(5)), Number((lat + h * 0.7).toFixed(5))],
      [Number((lon - w).toFixed(5)), Number((lat - h * 0.65).toFixed(5))],
    ],
  ];
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return function next() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface OperationalPropertyRecord {
  inmueble: InmuebleDTO;
  evaluacion: EvaluacionRiesgoDTO;
}

export const ZONAS_OPERATIVAS_FIXTURE: ZonasOperativasGeoJSON = {
  type: 'FeatureCollection',
  features: ZONE_BLUEPRINTS.map((zone) => ({
    type: 'Feature',
    id: zone.id_zona,
    geometry: {
      type: 'Polygon',
      coordinates: createZonePolygon(zone),
    },
    properties: {
      id_zona: zone.id_zona,
      tipo_amenaza: zone.tipo_amenaza,
      nombre_zona: zone.nombre_zona,
      localidad: zone.localidad,
      elemento: 'zona',
      nivel_amenaza: zone.nivel_amenaza,
      barrios: zone.barrios,
      fuente: 'fixture_sintetico_ui002',
      umbral_lluvia_mm_h: zone.umbral_lluvia_mm_h,
      estado_umbral_lluvia: zone.umbral_lluvia_mm_h ? 'disponible' : 'desconocido',
    },
  })),
  meta: FIXTURE_META,
};

export const CAUCES_FIXTURE: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'CAUCE-01',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-74.814, 10.968],
          [-74.802, 10.961],
          [-74.788, 10.955],
          [-74.773, 10.949],
        ],
      },
      properties: {
        id_cauce: 'CAUCE-01',
        nombre: 'Arroyo Suroriental',
        tipo: 'arroyo',
        id_zona_asociada: 'ZONA-01',
      },
    },
    {
      type: 'Feature',
      id: 'CAUCE-02',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-74.828, 10.962],
          [-74.815, 10.964],
          [-74.801, 10.965],
          [-74.789, 10.97],
        ],
      },
      properties: {
        id_cauce: 'CAUCE-02',
        nombre: 'Arroyo Don Juan',
        tipo: 'arroyo',
        id_zona_asociada: 'ZONA-02',
      },
    },
    {
      type: 'Feature',
      id: 'CAUCE-03',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-74.804, 10.989],
          [-74.792, 10.986],
          [-74.78, 10.985],
          [-74.769, 10.988],
        ],
      },
      properties: {
        id_cauce: 'CAUCE-03',
        nombre: 'Caño Oriental',
        tipo: 'cano',
        id_zona_asociada: 'ZONA-03',
      },
    },
    {
      type: 'Feature',
      id: 'CAUCE-04',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-74.835, 10.948],
          [-74.822, 10.952],
          [-74.808, 10.945],
          [-74.794, 10.94],
        ],
      },
      properties: {
        id_cauce: 'CAUCE-04',
        nombre: 'Arroyo El Salao',
        tipo: 'arroyo',
        id_zona_asociada: 'ZONA-10',
      },
    },
  ],
  meta: FIXTURE_META,
};

export const ESTACIONES_LLUVIA_FIXTURE: GeoJsonFeatureCollection<
  GeoJsonPoint,
  EstacionLluviaFeatureProperties
> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'EST-01',
      geometry: { type: 'Point', coordinates: [-74.783, 10.954] },
      properties: {
        id_estacion: 'EST-01',
        nombre: 'Estación Pluviométrica Suroriente',
        localidad: 'Suroriente',
        umbral_alerta_mm_h: 42,
        estado_serie: 'disponible_replay_sintetico',
      },
    },
    {
      type: 'Feature',
      id: 'EST-02',
      geometry: { type: 'Point', coordinates: [-74.825, 11.01] },
      properties: {
        id_estacion: 'EST-02',
        nombre: 'Estación Pluviométrica Riomar',
        localidad: 'Riomar',
        umbral_alerta_mm_h: 45,
        estado_serie: 'disponible_replay_sintetico',
      },
    },
    {
      type: 'Feature',
      id: 'EST-03',
      geometry: { type: 'Point', coordinates: [-74.812, 10.976] },
      properties: {
        id_estacion: 'EST-03',
        nombre: 'Estación Pluviométrica Suroccidente',
        localidad: 'Suroccidente',
        umbral_alerta_mm_h: 40,
        estado_serie: 'disponible_replay_sintetico',
      },
    },
    {
      type: 'Feature',
      id: 'EST-04',
      geometry: { type: 'Point', coordinates: [-74.788, 10.987] },
      properties: {
        id_estacion: 'EST-04',
        nombre: 'Estación Pluviométrica Centro',
        localidad: 'Centro Histórico',
        umbral_alerta_mm_h: 48,
        estado_serie: 'disponible_replay_sintetico',
      },
    },
  ],
  meta: FIXTURE_META,
};

function buildCalidad(
  rng: () => number,
  isRecentPending: boolean,
  isIncompleteStruct: boolean,
  isOutOfZone: boolean,
): CalidadInformacionDTO {
  const motivos: string[] = [];
  if (isRecentPending) motivos.push('construccion_reciente_pendiente_de_inspeccion');
  if (isIncompleteStruct) motivos.push('estructura_sin_material_predominante');
  if (isOutOfZone) motivos.push('cruce_sin_coincidencia');

  const insRoll = rng();
  const estadoInspeccion: CalidadInformacionDTO['estado_inspeccion'] = isRecentPending
    ? 'sin_registro'
    : insRoll < 0.14
      ? 'vigente'
      : insRoll < 0.72
        ? 'vencida'
        : 'sin_registro';

  if (estadoInspeccion === 'vencida') motivos.push('inspeccion_vencida');
  if (estadoInspeccion === 'sin_registro' && !isRecentPending) {
    motivos.push('inspeccion_sin_registro');
  }

  let prioridadInspeccion: PrioridadNivel = 'baja';
  if (isRecentPending) {
    prioridadInspeccion = 'urgente';
  } else if (isOutOfZone) {
    prioridadInspeccion = 'alta';
  } else if (estadoInspeccion === 'vencida' || estadoInspeccion === 'sin_registro') {
    prioridadInspeccion = 'media';
  }

  return {
    estado_coordenadas: 'normal',
    estado_estructural_datos: isIncompleteStruct ? 'incompleta' : 'completa',
    estado_social: isIncompleteStruct ? 'parcial' : 'disponible',
    estado_inspeccion: estadoInspeccion,
    estado_temporal: 'sin_inconsistencia_detectada',
    estado_geoespacial: isOutOfZone ? 'sin_coincidencia' : 'zona_declarada_confirmada',
    construccion_reciente: isRecentPending,
    reciente_pendiente_inspeccion: isRecentPending,
    motivos,
    prioridad_inspeccion: prioridadInspeccion,
  };
}

function classifyFixtureNivel(puntaje: number): NivelRiesgoDTO {
  if (puntaje >= 75) return 'critico';
  if (puntaje >= 50) return 'alto';
  if (puntaje >= 25) return 'moderado';
  return 'bajo';
}

function priorityFromNivel(nivel: NivelRiesgoDTO): PrioridadNivel {
  if (nivel === 'critico') return 'urgente';
  if (nivel === 'alto') return 'alta';
  if (nivel === 'moderado') return 'media';
  return 'baja';
}

function generateOperationalProperties(): OperationalPropertyRecord[] {
  const rng = mulberry32(20261209);
  const records: OperationalPropertyRecord[] = [];
  let seq = 1;

  for (const zone of ZONE_BLUEPRINTS) {
    for (let i = 0; i < zone.targetCount; i++) {
      const id = `INM-${String(seq).padStart(4, '0')}`;
      const lonOffset = (rng() * 1.45 - 0.725) * zone.halfWidth;
      const latOffset = (rng() * 1.45 - 0.725) * zone.halfHeight;
      const lon = Number((zone.center[0] + lonOffset).toFixed(5));
      const lat = Number((zone.center[1] + latOffset).toFixed(5));
      const barrio = zone.barrios[i % zone.barrios.length];

      // 39 construcciones recientes pendientes + 37 registros incompletos (sobre 910)
      const isRecentPending = seq % 23 === 0 && seq <= 897; // 39 exactos
      const isIncompleteStruct = !isRecentPending && seq % 24 === 5 && seq <= 893; // 37 exactos
      const isOutOfZone = !isRecentPending && !isIncompleteStruct && rng() < 0.14;

      const calidad = buildCalidad(rng, isRecentPending, isIncompleteStruct, isOutOfZone);

      const numHogares = isIncompleteStruct ? null : 1 + Math.floor(rng() * 2.2);
      const numPersonas =
        numHogares == null ? null : numHogares * (2 + Math.floor(rng() * 2.5));

      const inmueble: InmuebleDTO = {
        id_inmueble: id,
        tipo_amenaza: zone.tipo_amenaza,
        id_zona_declarada: zone.id_zona,
        localidad: zone.localidad,
        barrio,
        nivel_amenaza: zone.nivel_amenaza,
        ubicacion: {
          type: 'Point',
          coordinates: [lon, lat],
        },
        uso: seq % 40 === 0 ? 'Comercial' : 'Residencial',
        material_predominante: isIncompleteStruct
          ? null
          : seq % 3 === 0
            ? 'Mampostería confinada'
            : seq % 3 === 1
              ? 'Mixto madera y bloque'
              : 'Ladrillo estructural',
        estado_estructural: isIncompleteStruct
          ? null
          : zone.nivel_amenaza === 'alta' && rng() < 0.45
            ? 'Regular'
            : 'Bueno',
        num_pisos: 1 + (seq % 3),
        area_construida_m2: 48 + (seq % 7) * 14,
        anio_construccion_aprox: isRecentPending ? 2026 : 1994 + (seq % 28),
        fecha_ultima_visita:
          calidad.estado_inspeccion === 'vigente'
            ? '2026-08-14'
            : calidad.estado_inspeccion === 'vencida'
              ? '2024-11-20'
              : null,
        tiene_alcantarillado: zone.tipo_amenaza === 'inundacion' ? rng() > 0.38 : true,
        tiene_muro_contencion:
          zone.tipo_amenaza === 'deslizamiento' ? rng() > 0.55 : null,
        pendiente_terreno_pct:
          zone.tipo_amenaza === 'deslizamiento'
            ? Number((14 + rng() * 24).toFixed(1))
            : Number((1.5 + rng() * 4).toFixed(1)),
        distancia_cauce_m:
          zone.tipo_amenaza === 'inundacion'
            ? Math.round(12 + rng() * 140)
            : null,
        distancia_vegetacion_m:
          zone.tipo_amenaza === 'incendio_forestal'
            ? Math.round(8 + rng() * 90)
            : null,
        poblacion: {
          num_hogares: numHogares,
          num_personas: numPersonas,
          menores_5: numPersonas != null && rng() < 0.48 ? 1 : 0,
          adultos_mayores: numPersonas != null && rng() < 0.34 ? 1 : 0,
          personas_discapacidad: numPersonas != null && rng() < 0.09 ? 1 : 0,
          estado_poblacion: isIncompleteStruct ? 'parcial' : 'disponible',
        },
        cruce: {
          estado_cruce: calidad.estado_geoespacial,
          poligonos_coincidentes: isOutOfZone ? [] : [zone.id_zona],
          multiples_poligonos: false,
          multiples_zonas: false,
          nivel_declarado_coincide: isOutOfZone ? null : true,
          distancia_cauce_calculada_m:
            zone.tipo_amenaza === 'inundacion'
              ? Math.round(15 + rng() * 130)
              : null,
          estado_distancia_cauce_calculada:
            zone.tipo_amenaza === 'inundacion' ? 'disponible' : 'desconocido',
        },
        calidad,
      };

      let evaluacion: EvaluacionRiesgoDTO;
      if (isRecentPending) {
        evaluacion = {
          id_inmueble: id,
          tipo_amenaza: zone.tipo_amenaza,
          puntaje: null,
          nivel: null,
          estado_evaluacion: 'pendiente',
          componentes: {
            amenaza: null,
            vulnerabilidad_fisica: null,
            vulnerabilidad_social: null,
            vulnerabilidad: null,
            exposicion: null,
          },
          factores: [],
          prioridad_intervencion: null,
          motivo_evaluacion:
            'Construcción reciente pendiente de inspección técnica y cálculo RISK-001.',
          calidad,
          version_modelo: 'fixture_ui002_pendiente_risk001',
          version_configuracion: 'pendiente_risk001',
          fecha_evaluacion: null,
          procedencia: FIXTURE_META.fuentes ?? [],
        };
      } else if (isIncompleteStruct) {
        evaluacion = {
          id_inmueble: id,
          tipo_amenaza: zone.tipo_amenaza,
          puntaje: null,
          nivel: null,
          estado_evaluacion: 'no_evaluable',
          componentes: {
            amenaza: null,
            vulnerabilidad_fisica: null,
            vulnerabilidad_social: null,
            vulnerabilidad: null,
            exposicion: null,
          },
          factores: [],
          prioridad_intervencion: null,
          motivo_evaluacion:
            'Evidencia estructural incompleta para emitir puntaje en el motor de riesgo.',
          calidad,
          version_modelo: 'fixture_ui002_pendiente_risk001',
          version_configuracion: 'pendiente_risk001',
          fecha_evaluacion: null,
          procedencia: FIXTURE_META.fuentes ?? [],
        };
      } else {
        const baseBias = zone.nivel_amenaza === 'alta' ? 48 : 22;
        // La fixture es solo ilustrativa: no presenta casos críticos ficticios.
        const puntaje = Math.min(
          74,
          Math.max(8, Math.round(baseBias + rng() * 44)),
        );
        const nivel = classifyFixtureNivel(puntaje);
        const amenazaComp = zone.nivel_amenaza === 'alta' ? 0.85 : 0.56;
        const vfComp = Number((0.35 + rng() * 0.55).toFixed(2));
        const vsComp = Number((0.28 + rng() * 0.58).toFixed(2));
        const vTotal = Number((0.55 * vfComp + 0.45 * vsComp).toFixed(2));
        const expComp = Number((0.42 + rng() * 0.52).toFixed(2));

        const factorDesc =
          zone.tipo_amenaza === 'inundacion'
            ? 'Proximidad a cauce y drenaje pluvial limitado (fixture de demostración).'
            : zone.tipo_amenaza === 'deslizamiento'
              ? 'Pendiente pronunciada en ladera con retiros reducidos (fixture de demostración).'
              : 'Cercanía a cobertura vegetal seca en interfaz urbano-rural (fixture de demostración).';

        evaluacion = {
          id_inmueble: id,
          tipo_amenaza: zone.tipo_amenaza,
          puntaje,
          nivel,
          estado_evaluacion: 'evaluable',
          componentes: {
            amenaza: amenazaComp,
            vulnerabilidad_fisica: vfComp,
            vulnerabilidad_social: vsComp,
            vulnerabilidad: vTotal,
            exposicion: expComp,
          },
          factores: [
            {
              codigo: `exp_${zone.tipo_amenaza}`,
              componente: 'exposicion',
              descripcion: factorDesc,
              estado: 'disponible',
              valor_normalizado: expComp,
              peso: 0.4,
              fuente: FIXTURE_META.fuentes![0],
            },
            {
              codigo: 'vf_estructura',
              componente: 'vulnerabilidad_fisica',
              descripcion: 'Estado físico y atributos constructivos registrados en DATA-002.',
              estado: 'disponible',
              valor_normalizado: vfComp,
              peso: 0.35,
              fuente: FIXTURE_META.fuentes![0],
            },
            {
              codigo: 'vs_hogares',
              componente: 'vulnerabilidad_social',
              descripcion: 'Composición agregada de hogares con grupos vulnerables.',
              estado: 'disponible',
              valor_normalizado: vsComp,
              peso: 0.25,
              fuente: FIXTURE_META.fuentes![0],
            },
          ],
          prioridad_intervencion: priorityFromNivel(nivel),
          motivo_evaluacion: null,
          calidad,
          version_modelo: 'fixture_ui002_pendiente_risk001',
          version_configuracion: 'pendiente_risk001',
          fecha_evaluacion: '2026-12-09T10:30:00Z',
          procedencia: FIXTURE_META.fuentes ?? [],
        };
      }

      records.push({ inmueble, evaluacion });
      seq += 1;
    }
  }

  return records;
}

export const OPERATIONAL_PROPERTIES_FIXTURE: OperationalPropertyRecord[] =
  generateOperationalProperties();

function computeZoneIndicators(): {
  publicItems: IndicadorPublicoItemDTO[];
  operationalItems: IndicadorOperativoItemDTO[];
} {
  const publicItems: IndicadorPublicoItemDTO[] = [];
  const operationalItems: IndicadorOperativoItemDTO[] = [];

  for (const zone of ZONE_BLUEPRINTS) {
    const zoneProps = OPERATIONAL_PROPERTIES_FIXTURE.filter(
      (r) => r.inmueble.id_zona_declarada === zone.id_zona,
    );

    const counts = {
      bajo: 0,
      moderado: 0,
      alto: 0,
      critico: 0,
      pendiente: 0,
      no_evaluable: 0,
    };

    let totalPersonas = 0;
    let menoresCrit = 0;
    let mayoresCrit = 0;
    let discCrit = 0;

    for (const item of zoneProps) {
      if (item.evaluacion.estado_evaluacion === 'pendiente') {
        counts.pendiente += 1;
      } else if (item.evaluacion.estado_evaluacion === 'no_evaluable') {
        counts.no_evaluable += 1;
      } else if (item.evaluacion.nivel) {
        counts[item.evaluacion.nivel] += 1;
      }

      const p = item.inmueble.poblacion;
      if (p.num_personas != null) {
        totalPersonas += p.num_personas;
      }
      if (item.evaluacion.nivel === 'critico') {
        menoresCrit += p.menores_5 ?? 0;
        mayoresCrit += p.adultos_mayores ?? 0;
        discCrit += p.personas_discapacidad ?? 0;
      }
    }

    operationalItems.push({
      id_zona: zone.id_zona,
      tipo_amenaza: zone.tipo_amenaza,
      inmuebles: zoneProps.length,
      personas: totalPersonas,
      inmuebles_por_estado: counts,
      menores_5_en_critico: menoresCrit,
      adultos_mayores_en_critico: mayoresCrit,
      personas_discapacidad_en_critico: discCrit,
    });

    if (zone.suppressedInPublic) {
      publicItems.push({
        id_zona: zone.id_zona,
        tipo_amenaza: zone.tipo_amenaza,
        nombre_zona: zone.nombre_zona,
        localidad: zone.localidad,
        estado: 'suprimido',
        inmuebles: null,
        personas: null,
        inmuebles_por_estado: {
          bajo: null,
          moderado: null,
          alto: null,
          critico: null,
          pendiente: null,
          no_evaluable: null,
        },
      });
    } else {
      publicItems.push({
        id_zona: zone.id_zona,
        tipo_amenaza: zone.tipo_amenaza,
        nombre_zona: zone.nombre_zona,
        localidad: zone.localidad,
        estado: 'publicado',
        inmuebles: zoneProps.length,
        personas: totalPersonas,
        inmuebles_por_estado: counts,
      });
    }
  }

  return { publicItems, operationalItems };
}

const COMPUTED_INDICATORS = computeZoneIndicators();

export const PUBLIC_INDICATORS_FIXTURE: IndicadorPublicoItemDTO[] =
  COMPUTED_INDICATORS.publicItems;

export const OPERATIONAL_INDICATORS_FIXTURE: IndicadorOperativoItemDTO[] =
  COMPUTED_INDICATORS.operationalItems;
