import type {
  MapVisualizationMode,
  TerritorialLayerId,
} from '@/types/contracts';
import type { UserRole } from '@/types/domain';

export interface TerritorialLayerConfig {
  id: TerritorialLayerId;
  label: string;
  description: string;
  category: 'base' | 'amenazas' | 'calidad' | 'futuras';
  status: 'active' | 'pending';
  roadmapTask?: string;
  defaultVisible: boolean;
  allowedRoles: UserRole[];
}

export const TERRITORIAL_LAYERS: TerritorialLayerConfig[] = [
  {
    id: 'zonas_amenaza',
    label: 'Zonas de amenaza',
    description: 'Polígonos territoriales de las 14 zonas del lote.',
    category: 'base',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'inmuebles',
    label: 'Inmuebles (910)',
    description: 'Puntos operativos de riesgo; huellas 3D proceden de OpenFreeMap y no se asocian al lote sintético.',
    category: 'base',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario'],
  },
  {
    id: 'cauces',
    label: 'Cauces y arroyos',
    description: 'Trazado referencial de cauces principales asociados a zonas hídricas.',
    category: 'base',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'inundaciones',
    label: 'Amenaza: Inundaciones',
    description: 'Polígonos de zonas con exposición a desbordamiento.',
    category: 'amenazas',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'deslizamientos',
    label: 'Amenaza: Deslizamientos',
    description: 'Polígonos de laderas y pendientes evaluadas por remoción en masa.',
    category: 'amenazas',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'incendios',
    label: 'Amenaza: Incendios vegetales',
    description: 'Polígonos de interfaz urbano-rural con cobertura vegetal seca.',
    category: 'amenazas',
    status: 'active',
    defaultVisible: true,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'estaciones_lluvia',
    label: 'Estaciones de lluvia',
    description: 'Ubicación de las 4 estaciones pluviométricas de referencia.',
    category: 'calidad',
    status: 'active',
    defaultVisible: false,
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'calidad_informacion',
    label: 'Calidad de información',
    description: 'Destaca registros con datos estructurales incompletos o cruce sin coincidencia.',
    category: 'calidad',
    status: 'active',
    defaultVisible: false,
    allowedRoles: ['funcionario'],
  },
  {
    id: 'inspecciones_pendientes',
    label: 'Inspecciones pendientes',
    description: 'Construcciones recientes y predios prioritarios sin inspección vigente.',
    category: 'calidad',
    status: 'active',
    defaultVisible: false,
    allowedRoles: ['funcionario'],
  },
  {
    id: 'vulnerabilidad_social',
    label: 'Vulnerabilidad social por zona',
    description: 'Índice espacial consolidado de vulnerabilidad social.',
    category: 'futuras',
    status: 'pending',
    roadmapTask: 'RISK-001',
    defaultVisible: false,
    allowedRoles: ['funcionario'],
  },
  {
    id: 'intervenciones_preventivas',
    label: 'Intervenciones preventivas',
    description: 'Cobertura territorial de obras, reubicaciones y medidas simuladas.',
    category: 'futuras',
    status: 'pending',
    roadmapTask: 'PLAN-001 / SIM-001',
    defaultVisible: false,
    allowedRoles: ['funcionario'],
  },
];

export interface VisualizationModeConfig {
  id: MapVisualizationMode;
  label: string;
  description: string;
  status: 'active' | 'pending';
  roadmapTask?: string;
  allowedRoles: UserRole[];
}

export const VISUALIZATION_MODES: VisualizationModeConfig[] = [
  {
    id: 'riesgo',
    label: 'Riesgo',
    description: 'Clasificación de riesgo territorial por inmueble y zona.',
    status: 'active',
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'amenazas',
    label: 'Amenazas',
    description: 'Enfoque en tipo y nivel de amenaza territorial (sin confundir con riesgo).',
    status: 'active',
    allowedRoles: ['funcionario', 'publico'],
  },
  {
    id: 'concentracion',
    label: 'Concentración',
    description: 'Mapa de densidad térmica de registros en riesgo alto y crítico.',
    status: 'active',
    allowedRoles: ['funcionario'],
  },
  {
    id: 'inspecciones',
    label: 'Inspecciones',
    description: 'Prioridad de visita en campo y estado de calidad DATA-002.',
    status: 'active',
    allowedRoles: ['funcionario'],
  },
  {
    id: 'vulnerabilidad',
    label: 'Vulnerabilidad',
    description: 'Desglose espacial físico/social desde el motor RISK-001.',
    status: 'pending',
    roadmapTask: 'RISK-001',
    allowedRoles: ['funcionario'],
  },
  {
    id: 'comparacion',
    label: 'Antes / Después',
    description: 'Comparativa territorial de escenarios simulados.',
    status: 'pending',
    roadmapTask: 'SIM-001',
    allowedRoles: ['funcionario'],
  },
];

export function createInitialLayerVisibility(): Record<TerritorialLayerId, boolean> {
  return TERRITORIAL_LAYERS.reduce(
    (acc, layer) => {
      acc[layer.id] = layer.defaultVisible;
      return acc;
    },
    {} as Record<TerritorialLayerId, boolean>,
  );
}
