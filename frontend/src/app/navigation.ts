import type { UserRole } from '@/types/domain';
import type { NavGroupMeta, NavModuleItem } from '@/types/navigation';

export const NAV_GROUPS: NavGroupMeta[] = [
  { id: 'panorama', label: 'Panorama territorial' },
  { id: 'decisiones', label: 'Prevención y decisiones' },
  { id: 'seguimiento', label: 'Seguimiento y territorio' },
  { id: 'gestion', label: 'Gestión' },
];

export const NAV_MODULES: NavModuleItem[] = [
  {
    id: 'overview',
    path: '/panorama',
    label: 'Panorama general',
    shortDescription:
      'Estado general del territorio, calidad de datos e indicadores clave.',
    group: 'panorama',
    status: 'implemented',
    iconName: 'LayoutDashboard',
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'risk-map',
    path: '/mapa-riesgos',
    label: 'Mapa de riesgos',
    shortDescription:
      'Polígonos, cauces e inmuebles por nivel de riesgo con filtros territoriales.',
    group: 'panorama',
    status: 'pending',
    iconName: 'Map',
    allowedRoles: ['funcionario', 'publico'],
    roadmapTask: 'UI-002',
    plannedCapabilities: [
      'Visualización interactiva con Leaflet y capas alternativas sin dependencia obligatoria de teselas externas.',
      'Capas de amenaza (inundaciones, deslizamientos e incendios vegetales), cauces y zonas priorizadas.',
      'Sincronización bidireccional entre mapa y listado de prioridad.',
    ],
    integrationNote:
      'En consulta pública solo mostrará polígonos y resúmenes agregados por zona o barrio, sin puntos individuales de viviendas.',
  },
  {
    id: 'properties',
    path: '/inmuebles',
    label: 'Inmuebles',
    shortDescription:
      'Ranking operativo de inmuebles vulnerables y explicación individual de factores.',
    group: 'panorama',
    status: 'pending',
    iconName: 'Building2',
    allowedRoles: ['funcionario'],
    roadmapTask: 'UI-002',
    plannedCapabilities: [
      'Listado priorizado por localidad, barrio, zona y amenaza.',
      'Ficha explicativa individual: aporte de amenaza, vulnerabilidad física, vulnerabilidad social y exposición.',
      'Indicadores de incertidumbre y registros faltantes para inspección.',
    ],
    integrationNote:
      'Acceso exclusivo para funcionarios autorizados mediante validación en backend (API-001).',
  },
  {
    id: 'prevention-plans',
    path: '/planes-prevencion',
    label: 'Plan preventivo',
    shortDescription:
      'Medidas propuestas por zona (mitigar, reubicar, vigilar, comunicar) y cobertura.',
    group: 'decisiones',
    status: 'pending',
    iconName: 'ClipboardList',
    allowedRoles: ['funcionario', 'publico'],
    roadmapTask: 'UI-003',
    plannedCapabilities: [
      'Plan preventivo estructurado para las 14 zonas territoriales.',
      'Clasificación de medidas: mitigación física, reubicación segura, control de ocupación y comunicación.',
      'Metas de cobertura de inmuebles y población antes y después de intervenir.',
    ],
  },
  {
    id: 'simulator',
    path: '/simulador',
    label: 'Simulador',
    shortDescription:
      'Comparación antes y después de escenarios hipotéticos por inmueble y zona.',
    group: 'decisiones',
    status: 'pending',
    iconName: 'SlidersHorizontal',
    allowedRoles: ['funcionario'],
    roadmapTask: 'UI-003',
    plannedCapabilities: [
      'Selección de intervenciones compatibles con supuestos documentados.',
      'Recálculo por inmueble y agregación sin duplicar beneficiarios.',
      'Comparativa clara de reducción hipotética del puntaje de riesgo.',
    ],
  },
  {
    id: 'budget-optimization',
    path: '/optimizacion',
    label: 'Optimización',
    shortDescription:
      'Distribución eficiente de recursos bajo restricciones de presupuesto y compatibilidad.',
    group: 'decisiones',
    status: 'pending',
    iconName: 'Wallet',
    allowedRoles: ['funcionario'],
    roadmapTask: 'UI-004',
    plannedCapabilities: [
      'Configuración de tope presupuestario y prioridades de cobertura.',
      'Comparación de carteras factibles de intervención generadas por el motor de optimización.',
      'Justificación transparente del beneficio preventivo estimado por peso invertido.',
    ],
  },
  {
    id: 'hazard-monitoring',
    path: '/monitoreo',
    label: 'Monitoreo',
    shortDescription:
      'Seguimiento de precipitaciones (2.880 observaciones en DATA-002) y alertas preventivas.',
    group: 'seguimiento',
    status: 'pending',
    iconName: 'CloudRain',
    allowedRoles: ['funcionario', 'publico'],
    roadmapTask: 'UI-004',
    plannedCapabilities: [
      'Replay de episodios de lluvia y umbrales de activación preventiva.',
      'Alertas generales por zona separadas de avisos dirigidos.',
      'Preparado para integrar sensores o futuras capas satelitales (CNN / FeatureProvider).',
    ],
  },
  {
    id: 'historical-analysis',
    path: '/analisis-historico',
    label: 'Histórico',
    shortDescription:
      'Análisis de los 139 eventos históricos auditados y evaluación experimental de impactos.',
    group: 'seguimiento',
    status: 'pending',
    iconName: 'History',
    allowedRoles: ['funcionario', 'publico'],
    roadmapTask: 'UI-004',
    plannedCapabilities: [
      'Exploración de los 139 eventos históricos sintéticos auditados por amenaza y periodo.',
      'Comparación con resultados experimentales de Machine Learning (Random Forest / MLP) sin acoplamiento.',
      'Métricas reales de error y notas de incertidumbre visibles.',
    ],
  },
  {
    id: 'field-visits',
    path: '/visitas-campo',
    label: 'Visitas de campo',
    shortDescription:
      'Priorización de inspecciones en terreno, incluyendo las 39 construcciones sin inspección válida.',
    group: 'seguimiento',
    status: 'pending',
    iconName: 'Footprints',
    allowedRoles: ['funcionario'],
    roadmapTask: 'UI-004',
    plannedCapabilities: [
      'Agenda sugerida de visitas según tiempo disponible e incertidumbre del registro.',
      'Ficha resumida imprimible para equipos en territorio.',
      'Registro de validación humana antes de ejecutar medidas.',
    ],
  },
  {
    id: 'reports',
    path: '/reportes',
    label: 'Informes',
    shortDescription:
      'Exportación de listados priorizados, fichas imprimibles y resúmenes ejecutivos.',
    group: 'gestion',
    status: 'pending',
    iconName: 'FileBarChart2',
    allowedRoles: ['funcionario'],
    roadmapTask: 'UI-003 / QA-001',
    plannedCapabilities: [
      'Exportación CSV de priorización (id_inmueble, puntaje, nivel, posicion).',
      'Generación de resúmenes por zona y metas para toma de decisiones.',
      'Control de privacidad para evitar salida de datos personales.',
    ],
  },
  {
    id: 'administration',
    path: '/administracion',
    label: 'Administración',
    shortDescription:
      'Configuración de pesos, umbrales, catálogo de intervenciones y control de roles.',
    group: 'gestion',
    status: 'pending',
    iconName: 'ShieldCheck',
    allowedRoles: ['funcionario'],
    roadmapTask: 'API-001',
    plannedCapabilities: [
      'Visualización y versionado de pesos y umbrales del motor explicable.',
      'Auditoría de calidad de datos (BAQ Data Confidence) y trazabilidad de supuestos.',
      'Gestión de sesiones y autorización en servidor (FastAPI).',
    ],
  },
  {
    id: 'public-lookup',
    path: '/consulta-publica',
    label: 'Consulta pública',
    shortDescription:
      'Información ciudadana agregada por zona o barrio y recomendaciones de prevención.',
    group: 'gestion',
    status: 'implemented',
    iconName: 'Users',
    allowedRoles: ['funcionario', 'publico'],
  },
];

export function getModuleByPath(pathname: string): NavModuleItem | undefined {
  return NAV_MODULES.find((item) => item.path === pathname);
}

export function getGroupForModule(module: NavModuleItem): NavGroupMeta | undefined {
  return NAV_GROUPS.find((group) => group.id === module.group);
}

export function isModuleAllowedForRole(module: NavModuleItem, role: UserRole): boolean {
  return module.allowedRoles.includes(role);
}
