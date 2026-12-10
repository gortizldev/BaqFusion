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
    requiredPermission: 'territory:read',
  },
  {
    id: 'risk-map',
    path: '/mapa-riesgos',
    label: 'Mapa de riesgos',
    shortDescription:
      'Explorador territorial 2D/3D con zonas, cauces e inmuebles según rol autorizado.',
    group: 'panorama',
    status: 'implemented',
    iconName: 'Map',
    allowedRoles: ['funcionario', 'publico'],
    requiredPermission: 'territory:read',
    roadmapTask: 'UI-002',
    plannedCapabilities: [
      'Visualización interactiva 2D/3D con MapLibre GL JS y capas alternativas sin conexión.',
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
    status: 'implemented',
    iconName: 'Building2',
    allowedRoles: ['funcionario'],
    requiredPermission: 'properties:read',
    roadmapTask: 'UI-003',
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
    status: 'implemented',
    iconName: 'ClipboardList',
    allowedRoles: ['funcionario'],
    requiredPermission: 'plans:read',
    roadmapTask: 'UI-003',
    plannedCapabilities: [
      'Plan preventivo estructurado para las 14 zonas territoriales.',
      'Clasificación de medidas: mitigación física, reubicación segura, control de ocupación y comunicación.',
      'Metas de cobertura de inmuebles y población antes y después de intervenir.',
    ],
  },
  {
    id: 'copilot',
    path: '/copilot',
    label: 'BAQ Copilot',
    shortDescription: 'Consultas conversacionales con evidencia de los motores territoriales.',
    group: 'decisiones',
    status: 'implemented',
    iconName: 'ClipboardList',
    allowedRoles: ['funcionario'],
    requiredPermission: 'copilot:use',
  },
  {
    id: 'simulator',
    path: '/simulador',
    label: 'Simulador',
    shortDescription:
      'Comparación antes y después de escenarios hipotéticos por inmueble y zona.',
    group: 'decisiones',
    status: 'implemented',
    iconName: 'SlidersHorizontal',
    allowedRoles: ['funcionario'],
    requiredPermission: 'simulation:execute',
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
    status: 'implemented',
    iconName: 'Wallet',
    allowedRoles: ['funcionario'],
    requiredPermission: 'optimization:execute',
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
    label: 'BAQ Monitor',
    shortDescription: 'Reproducción histórica de precipitación, umbrales y alertas sintéticas.',
    group: 'seguimiento',
    status: 'implemented',
    iconName: 'CloudRain',
    allowedRoles: ['funcionario'],
    requiredPermission: 'monitoring:read',
  },
  {
    id: 'historical-analysis',
    path: '/analisis-historico',
    label: 'BAQ TimeLens',
    shortDescription: 'Exploración de eventos sintéticos e impactos registrados.',
    group: 'seguimiento',
    status: 'implemented',
    iconName: 'History',
    allowedRoles: ['funcionario'],
    requiredPermission: 'history:read',
  },
  {
    id: 'field-visits',
    path: '/visitas-campo',
    label: 'Visitas de campo',
    shortDescription:
      'Gestión operativa de inspecciones en terreno a partir de las prioridades reales de RISK-001.',
    group: 'seguimiento',
    status: 'implemented',
    iconName: 'Footprints',
    allowedRoles: ['funcionario'],
    requiredPermission: 'field_visits:read',
    roadmapTask: 'FIELD-001',
    plannedCapabilities: [
      'Bandeja priorizada de inspecciones y agenda de visitas sobre SQLite independiente.',
      'Formulario mobile-first alineado al diccionario DATA-002.',
      'Revisión técnica posterior sin sobrescribir el snapshot oficial.',
    ],
  },
  {
    id: 'alerts',
    path: '/alertas',
    label: 'BAQ Alerts',
    shortDescription:
      'Emisión controlada de simulacros por localidad y verificación de recepción/lectura vía SSE.',
    group: 'seguimiento',
    status: 'implemented',
    iconName: 'CloudRain',
    allowedRoles: ['funcionario'],
    requiredPermission: 'alerts:read',
    roadmapTask: 'ALERT-001',
  },
  {
    id: 'ml-lab',
    path: '/laboratorio-ml',
    label: 'Laboratorio ML',
    shortDescription:
      'Exploración de solo lectura del experimento ML-001: baseline, modelos, validación y evidencia.',
    group: 'gestion',
    status: 'implemented',
    iconName: 'FlaskConical',
    allowedRoles: ['funcionario'],
    requiredPermission: 'ml_lab:read',
    roadmapTask: 'ML-001',
    integrationNote:
      'No ejecuta inferencia ni habilita uso operativo; presenta el informe experimental y sus gráficas.',
  },
  {
    id: 'reports',
    path: '/informes',
    label: 'Informes',
    shortDescription: 'Generación de PDF y exportación CSV desde el snapshot territorial.',
    group: 'gestion',
    status: 'implemented',
    iconName: 'FileBarChart2',
    allowedRoles: ['funcionario'],
    requiredPermission: 'reports:read',
    roadmapTask: 'REPORT-001',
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
    shortDescription: 'Gestión de usuarios, roles, sesiones y auditoría de acceso.',
    group: 'gestion',
    status: 'implemented',
    iconName: 'ShieldCheck',
    allowedRoles: ['funcionario'],
    requiredPermission: 'users:manage',
    roadmapTask: 'SEC-003',
    plannedCapabilities: [
      'Búsqueda de cuentas y visualización de permisos asignados.',
      'Activación, desactivación, asignación controlada de roles y revocación de sesiones.',
      'Registro de acciones administrativas con actor, objetivo y fecha.',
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

export function isModuleAllowedForSession(module: NavModuleItem, role: UserRole, permissions: ReadonlySet<string>): boolean {
  return isModuleAllowedForRole(module, role)
    && (!module.requiredPermission || permissions.has(module.requiredPermission));
}
