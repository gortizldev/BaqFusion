import type {
  AuditedDatasetBaseline,
  DataConfidenceMetric,
  HazardType,
  OverviewSnapshot,
} from '@/types/domain';

export const DEMO_DATA_DISCLAIMER =
  'Referencia estática auditada (DATA-002) y filas ilustrativas de demostración. El cálculo explicable de riesgo (RISK-001) y el backend operativo (API-001) aún no están conectados.';

/**
 * Conteos confirmados por DATA-002 (referencia estática de muestra sintética).
 * No representan una conexión activa con backend ni resultados de riesgo.
 */
export const DATA_002_BASELINE: AuditedDatasetBaseline = {
  datasetLabel: 'Muestra sintética auditada · DATA-002',
  propertiesCount: 910,
  householdsCount: 1220,
  totalPopulation: 4560,
  zonesCount: 14,
  historicalEventsCount: 139,
  rainObservationsCount: 2880,
  childrenUnderFiveCount: 865,
  olderAdultsCount: 431,
  disabilityCount: 85,
  overlapNotice:
    'Los grupos poblacionales pueden solaparse en una misma persona u hogar y corresponden al total registrado en la muestra, distinto de la población expuesta por amenaza.',
};

/**
 * Hallazgos confirmados de calidad de información (BAQ Data Confidence).
 * Evalúan completitud y consistencia espacial; NO son probabilidad ni nivel de riesgo.
 */
export const DATA_002_CONFIDENCE_METRICS: DataConfidenceMetric[] = [
  {
    id: 'incomplete-structure',
    label: 'Inmuebles con información estructural incompleta',
    count: 37,
    totalReference: 910,
    plainExplanation:
      'Faltan variables físicas de la edificación (como materialidad, pisos o estado), lo que aumenta la incertidumbre del puntaje futuro.',
    operationalAction: 'Priorizar verificación en formulario técnico o visita de campo.',
  },
  {
    id: 'recent-constructions',
    label: 'Construcciones recientes registradas',
    count: 41,
    totalReference: 910,
    plainExplanation:
      'Edificaciones nuevas que pueden haber cambiado las condiciones reales de ocupación frente a registros previos.',
    operationalAction: 'Contrastar con normativa de retiro y ocupación territorial.',
  },
  {
    id: 'recent-no-inspection',
    label: 'Construcciones recientes sin inspección válida',
    count: 39,
    totalReference: 41,
    plainExplanation:
      'De las 41 construcciones recientes, 39 todavía no cuentan con verificación válida en terreno.',
    operationalAction: 'Agendar inspección prioritaria para validar vulnerabilidad física.',
  },
  {
    id: 'no-spatial-match',
    label: 'Inmuebles sin coincidencia espacial en su zona declarada',
    count: 153,
    totalReference: 910,
    plainExplanation:
      'Su coordenada o ubicación registrada no coincide geométricamente con el polígono de la zona declarada en el registro.',
    operationalAction: 'Depurar georreferenciación antes de asignar medidas por zona.',
  },
  {
    id: 'multiple-spatial-matches',
    label: 'Inmuebles con múltiples coincidencias espaciales',
    count: 13,
    totalReference: 910,
    plainExplanation:
      'Registros cuyo punto o geometría intersecta más de una zona al mismo tiempo y requiere regla de desempate.',
    operationalAction: 'Validar límite territorial para evitar doble conteo.',
  },
];

export const DEMO_OVERVIEW_BY_HAZARD: Record<HazardType, OverviewSnapshot> = {
  all: {
    isDemo: true,
    datasetNotice: DEMO_DATA_DISCLAIMER,
    updatedLabel: 'Referencia estática DATA-002 · Motor RISK-001 pendiente',
    hazard: 'all',
    indicators: [
      {
        id: 'evaluated-properties',
        label: 'Inmuebles evaluados',
        value: 910,
        helperText: 'Base auditada DATA-002 (1.220 hogares registrados)',
        description:
          'Cantidad confirmada de inmuebles únicos en la muestra sintética auditada por DATA-002. Su puntaje de riesgo individual se calculará en RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
      {
        id: 'exposed-population',
        label: 'Personas expuestas',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Población total registrada: 4.560 (distinta de expuesta)',
        description:
          'El total de personas registradas es 4.560 (DATA-002), pero la población efectivamente expuesta por amenaza se calculará al conectar RISK-001.',
        emphasis: 'neutral',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'critical-properties',
        label: 'Inmuebles en riesgo crítico',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Escala explicable 0–100 pendiente de motor RISK-001',
        description:
          'No se fabrican conteos de riesgo crítico mientras el motor multiamenaza RISK-001 no esté ejecutado y conectado mediante ARCH-001.',
        emphasis: 'risk',
        riskLevel: 'sin_evaluacion',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'priority-zones',
        label: 'Zonas prioritarias',
        value: 14,
        unit: 'zonas',
        helperText: '14 zonas en DATA-002 · Orden final pendiente RISK-001',
        description:
          'Total de polígonos zonales confirmados en la muestra sintética. El orden definitivo de prioridad dependerá del cálculo RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
    ],
    distribution: [
      { level: 'critico', count: 124, percentage: 14 },
      { level: 'alto', count: 188, percentage: 21 },
      { level: 'moderado', count: 310, percentage: 34 },
      { level: 'bajo', count: 288, percentage: 31 },
    ],
    priorityZones: [
      {
        id: 'demo-z1',
        zoneCode: 'ZONA-01',
        zoneName: 'Sector Cauce Sur',
        localidad: 'Localidad Suroriental',
        barrio: 'Las Brisas',
        dominantHazard: 'flood',
        riskScore: 86,
        riskLevel: 'critico',
        affectedProperties: 98,
        estimatedPopulation: 485,
        vulnerablePopulation: 132,
        dataQualityStatus: 'Coincidencia espacial parcial',
        interventionPriority: 'Prioridad 1 · Demo',
        mainFactor:
          'Proximidad a cauce abierto y drenaje pluvial insuficiente en temporada de lluvias.',
        recommendedMeasure:
          'Mitigación hidráulica, limpieza de cauce y comunicación preventiva.',
        uncertaintyNote: 'Incertidumbre moderada: requiere verificación de cotas en campo.',
        isDemo: true,
      },
      {
        id: 'demo-z4',
        zoneCode: 'ZONA-04',
        zoneName: 'Ladera Alta Norte',
        localidad: 'Localidad Norte',
        barrio: 'Mirador del Cerro',
        dominantHazard: 'landslide',
        riskScore: 81,
        riskLevel: 'critico',
        affectedProperties: 74,
        estimatedPopulation: 340,
        vulnerablePopulation: 96,
        dataQualityStatus: 'Inspección reciente requerida',
        interventionPriority: 'Prioridad 1 · Demo',
        mainFactor:
          'Pendiente pronunciada con saturación del suelo y ocupación en zona de retiro.',
        recommendedMeasure:
          'Estabilización de talud, control de ocupación y evaluación de reubicación.',
        uncertaintyNote: 'Incertidumbre alta: pendiente de inspección geotécnica.',
        isDemo: true,
      },
      {
        id: 'demo-z9',
        zoneCode: 'ZONA-09',
        zoneName: 'Borde Forestal Oriente',
        localidad: 'Localidad Oriental',
        barrio: 'Bosques del Este',
        dominantHazard: 'wildfire',
        riskScore: 68,
        riskLevel: 'alto',
        affectedProperties: 82,
        estimatedPopulation: 390,
        vulnerablePopulation: 104,
        dataQualityStatus: 'Consistencia verificada',
        interventionPriority: 'Prioridad 2 · Demo',
        mainFactor:
          'Cercanía a cobertura vegetal seca y vías estrechas para respuesta de emergencia.',
        recommendedMeasure:
          'Cortafuegos preventivos, manejo de vegetación y puntos de hidrantes.',
        uncertaintyNote: 'Incertidumbre baja en cobertura; pendiente validar accesos.',
        isDemo: true,
      },
      {
        id: 'demo-z7',
        zoneCode: 'ZONA-07',
        zoneName: 'Humedal Central',
        localidad: 'Localidad Centro',
        barrio: 'San Martín',
        dominantHazard: 'flood',
        riskLevel: 'sin_evaluacion',
        affectedProperties: 58,
        estimatedPopulation: 365,
        vulnerablePopulation: 86,
        dataQualityStatus: 'Datos estructurales incompletos',
        interventionPriority: 'Por verificar · Demo',
        mainFactor:
          'Acumulación superficial en zona baja con registros físicos pendientes de validación.',
        recommendedMeasure:
          'Completar levantamiento estructural y revisar capacidad de drenaje.',
        uncertaintyNote: 'Sin evaluación definitiva por datos incompletos.',
        isDemo: true,
      },
    ],
  },
  flood: {
    isDemo: true,
    datasetNotice: DEMO_DATA_DISCLAIMER,
    updatedLabel: 'Filtro: Inundaciones · Referencia DATA-002 y filas demo',
    hazard: 'flood',
    indicators: [
      {
        id: 'evaluated-properties-flood',
        label: 'Inmuebles evaluados',
        value: 910,
        helperText: 'Muestra base DATA-002 (segmentación por amenaza pendiente)',
        description:
          'Total de inmuebles únicos en DATA-002; la exposición específica a inundación se calculará en RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
      {
        id: 'exposed-population-flood',
        label: 'Personas expuestas',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Población total registrada: 4.560 · Exposición pendiente',
        description:
          'Población expuesta a inundación por desbordamiento pendiente del cálculo espacial de RISK-001.',
        emphasis: 'neutral',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'critical-properties-flood',
        label: 'Inmuebles en riesgo crítico',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Cálculo por estrategia hídrica pendiente (RISK-001)',
        description:
          'Los inmuebles críticos por inundación se determinarán mediante la estrategia hídrica en RISK-001.',
        emphasis: 'risk',
        riskLevel: 'sin_evaluacion',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'priority-zones-flood',
        label: 'Zonas prioritarias',
        value: 14,
        unit: 'zonas',
        helperText: '2.880 observaciones de lluvia auditadas en DATA-002',
        description:
          'Las 14 zonas serán priorizadas según el puntaje de inundación y observaciones de lluvia al conectar RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
    ],
    distribution: [
      { level: 'critico', count: 72, percentage: 19 },
      { level: 'alto', count: 84, percentage: 22 },
      { level: 'moderado', count: 128, percentage: 33 },
      { level: 'bajo', count: 102, percentage: 26 },
    ],
    priorityZones: [
      {
        id: 'demo-z1',
        zoneCode: 'ZONA-01',
        zoneName: 'Sector Cauce Sur',
        localidad: 'Localidad Suroriental',
        barrio: 'Las Brisas',
        dominantHazard: 'flood',
        riskScore: 86,
        riskLevel: 'critico',
        affectedProperties: 98,
        estimatedPopulation: 485,
        vulnerablePopulation: 132,
        dataQualityStatus: 'Coincidencia espacial parcial',
        interventionPriority: 'Prioridad 1 · Demo',
        mainFactor:
          'Proximidad a cauce abierto y drenaje pluvial insuficiente en temporada de lluvias.',
        recommendedMeasure:
          'Mitigación hidráulica, limpieza de cauce y comunicación preventiva.',
        uncertaintyNote: 'Incertidumbre moderada: requiere verificación de cotas en campo.',
        isDemo: true,
      },
      {
        id: 'demo-z7',
        zoneCode: 'ZONA-07',
        zoneName: 'Humedal Central',
        localidad: 'Localidad Centro',
        barrio: 'San Martín',
        dominantHazard: 'flood',
        riskLevel: 'sin_evaluacion',
        affectedProperties: 58,
        estimatedPopulation: 365,
        vulnerablePopulation: 86,
        dataQualityStatus: 'Datos estructurales incompletos',
        interventionPriority: 'Por verificar · Demo',
        mainFactor:
          'Acumulación superficial en zona baja con registros físicos pendientes de validación.',
        recommendedMeasure:
          'Completar levantamiento estructural y revisar capacidad de drenaje.',
        uncertaintyNote: 'Sin evaluación definitiva por datos incompletos.',
        isDemo: true,
      },
    ],
  },
  landslide: {
    isDemo: true,
    datasetNotice: DEMO_DATA_DISCLAIMER,
    updatedLabel: 'Filtro: Deslizamientos · Referencia DATA-002 y filas demo',
    hazard: 'landslide',
    indicators: [
      {
        id: 'evaluated-properties-landslide',
        label: 'Inmuebles evaluados',
        value: 910,
        helperText: 'Muestra base DATA-002 (segmentación por ladera pendiente)',
        description:
          'Total de inmuebles únicos en DATA-002; la exposición a remoción en masa se calculará en RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
      {
        id: 'exposed-population-landslide',
        label: 'Personas expuestas',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Población total registrada: 4.560 · Exposición pendiente',
        description:
          'Población expuesta a deslizamientos pendiente del cálculo en RISK-001.',
        emphasis: 'neutral',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'critical-properties-landslide',
        label: 'Inmuebles en riesgo crítico',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Estrategia de remoción en masa pendiente (RISK-001)',
        description:
          'Los inmuebles críticos por deslizamiento se determinarán al conectar RISK-001.',
        emphasis: 'risk',
        riskLevel: 'sin_evaluacion',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'priority-zones-landslide',
        label: 'Zonas prioritarias',
        value: 14,
        unit: 'zonas',
        helperText: '39 construcciones recientes sin inspección en DATA-002',
        description:
          'Zonas sujetas a priorización por pendiente, suelo e inspecciones pendientes.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
    ],
    distribution: [
      { level: 'critico', count: 44, percentage: 17 },
      { level: 'alto', count: 50, percentage: 19 },
      { level: 'moderado', count: 96, percentage: 37 },
      { level: 'bajo', count: 70, percentage: 27 },
    ],
    priorityZones: [
      {
        id: 'demo-z4',
        zoneCode: 'ZONA-04',
        zoneName: 'Ladera Alta Norte',
        localidad: 'Localidad Norte',
        barrio: 'Mirador del Cerro',
        dominantHazard: 'landslide',
        riskScore: 81,
        riskLevel: 'critico',
        affectedProperties: 74,
        estimatedPopulation: 340,
        vulnerablePopulation: 96,
        dataQualityStatus: 'Inspección reciente requerida',
        interventionPriority: 'Prioridad 1 · Demo',
        mainFactor:
          'Pendiente pronunciada con saturación del suelo y ocupación en zona de retiro.',
        recommendedMeasure:
          'Estabilización de talud, control de ocupación y evaluación de reubicación.',
        uncertaintyNote: 'Incertidumbre alta: pendiente de inspección geotécnica.',
        isDemo: true,
      },
      {
        id: 'demo-z11',
        zoneCode: 'ZONA-11',
        zoneName: 'Talud Occidente',
        localidad: 'Localidad Occidental',
        barrio: 'La Colina',
        dominantHazard: 'landslide',
        riskScore: 54,
        riskLevel: 'alto',
        affectedProperties: 20,
        estimatedPopulation: 90,
        vulnerablePopulation: 22,
        dataQualityStatus: 'Múltiples coincidencias espaciales',
        interventionPriority: 'Prioridad 2 · Demo',
        mainFactor:
          'Escorrentía sin canalización sobre talud de baja consolidación.',
        recommendedMeasure:
          'Obras de drenaje en corona y vigilancia de nuevas construcciones.',
        uncertaintyNote: 'Incertidumbre moderada por límite zonal compartido.',
        isDemo: true,
      },
    ],
  },
  wildfire: {
    isDemo: true,
    datasetNotice: DEMO_DATA_DISCLAIMER,
    updatedLabel:
      'Filtro: Incendios de cobertura vegetal · Referencia DATA-002 y filas demo',
    hazard: 'wildfire',
    indicators: [
      {
        id: 'evaluated-properties-wildfire',
        label: 'Inmuebles evaluados',
        value: 910,
        helperText: 'Muestra base DATA-002 (interfaz vegetal pendiente)',
        description:
          'Total de inmuebles únicos en DATA-002; la exposición a incendios de cobertura vegetal se calculará en RISK-001.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
      {
        id: 'exposed-population-wildfire',
        label: 'Personas expuestas',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Población total registrada: 4.560 · Exposición pendiente',
        description:
          'Población expuesta a incendios de cobertura vegetal pendiente del cálculo en RISK-001.',
        emphasis: 'neutral',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'critical-properties-wildfire',
        label: 'Inmuebles en riesgo crítico',
        value: 0,
        displayValue: 'Pendiente',
        helperText: 'Estrategia de cobertura vegetal pendiente (RISK-001)',
        description:
          'Los inmuebles críticos por incendio vegetal se determinarán al conectar RISK-001.',
        emphasis: 'risk',
        riskLevel: 'sin_evaluacion',
        provenance: 'pending_risk_001',
        provenanceLabel: 'Pendiente RISK-001',
        isDemo: false,
      },
      {
        id: 'priority-zones-wildfire',
        label: 'Zonas prioritarias',
        value: 14,
        unit: 'zonas',
        helperText: '139 eventos históricos auditados en DATA-002',
        description:
          'Zonas evaluadas frente a cobertura vegetal seca y antecedentes históricos.',
        emphasis: 'petrol',
        provenance: 'data_002_static',
        provenanceLabel: 'DATA-002',
        isDemo: false,
      },
    ],
    distribution: [
      { level: 'critico', count: 8, percentage: 3 },
      { level: 'alto', count: 54, percentage: 21 },
      { level: 'moderado', count: 86, percentage: 33 },
      { level: 'bajo', count: 116, percentage: 43 },
    ],
    priorityZones: [
      {
        id: 'demo-z9',
        zoneCode: 'ZONA-09',
        zoneName: 'Borde Forestal Oriente',
        localidad: 'Localidad Oriental',
        barrio: 'Bosques del Este',
        dominantHazard: 'wildfire',
        riskScore: 68,
        riskLevel: 'alto',
        affectedProperties: 82,
        estimatedPopulation: 390,
        vulnerablePopulation: 104,
        dataQualityStatus: 'Consistencia verificada',
        interventionPriority: 'Prioridad 2 · Demo',
        mainFactor:
          'Cercanía a cobertura vegetal seca y vías estrechas para respuesta de emergencia.',
        recommendedMeasure:
          'Cortafuegos preventivos, manejo de vegetación y puntos de hidrantes.',
        uncertaintyNote: 'Incertidumbre baja en cobertura; pendiente validar accesos.',
        isDemo: true,
      },
    ],
  },
};
