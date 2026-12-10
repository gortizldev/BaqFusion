import {
  AlertCircle,
  AlertTriangle,
  CircleDashed,
  Flame,
  Mountain,
  ShieldAlert,
  ShieldCheck,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type {
  AmenazaCodigo,
  EstadoEvaluacionDTO,
  NivelAmenaza,
  NivelRiesgoDTO,
  PrioridadNivel,
} from '@/types/contracts';
import type { HazardType } from '@/types/domain';

export interface AmenazaContractMeta {
  codigo: AmenazaCodigo;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  colorHex: string;
  softClasses: string;
}

export const AMENAZA_CONTRACT_META: Record<AmenazaCodigo, AmenazaContractMeta> = {
  inundacion: {
    codigo: 'inundacion',
    label: 'Inundación por desbordamiento',
    shortLabel: 'Inundaciones',
    icon: Waves,
    colorHex: '#0284c7',
    softClasses: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  deslizamiento: {
    codigo: 'deslizamiento',
    label: 'Deslizamiento',
    shortLabel: 'Deslizamientos',
    icon: Mountain,
    colorHex: '#7c3aed',
    softClasses: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30',
  },
  incendio_forestal: {
    codigo: 'incendio_forestal',
    label: 'Incendio de cobertura vegetal',
    shortLabel: 'Incendios vegetales',
    icon: Flame,
    colorHex: '#c026d3',
    softClasses: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30',
  },
};

export function hazardTypeToAmenazaCodigo(hazard: HazardType): AmenazaCodigo | null {
  switch (hazard) {
    case 'flood':
      return 'inundacion';
    case 'landslide':
      return 'deslizamiento';
    case 'wildfire':
      return 'incendio_forestal';
    case 'all':
      return null;
  }
}

export type DisplayRiskState = NivelRiesgoDTO | 'pendiente' | 'no_evaluable';

export interface DisplayRiskMeta {
  key: DisplayRiskState;
  label: string;
  colorHex: string;
  badgeClasses: string;
  icon: LucideIcon;
}

export const DISPLAY_RISK_ORDER: DisplayRiskState[] = [
  'critico',
  'alto',
  'moderado',
  'bajo',
  'pendiente',
  'no_evaluable',
];

export const DISPLAY_RISK_META: Record<DisplayRiskState, DisplayRiskMeta> = {
  critico: {
    key: 'critico',
    label: 'Crítico',
    colorHex: '#dc2626',
    badgeClasses: 'bg-risk-critical-bg text-risk-critical-fg border-risk-critical-border',
    icon: ShieldAlert,
  },
  alto: {
    key: 'alto',
    label: 'Alto',
    colorHex: '#ea580c',
    badgeClasses: 'bg-risk-high-bg text-risk-high-fg border-risk-high-border',
    icon: AlertTriangle,
  },
  moderado: {
    key: 'moderado',
    label: 'Moderado',
    colorHex: '#eab308',
    badgeClasses: 'bg-risk-moderate-bg text-risk-moderate-fg border-risk-moderate-border',
    icon: AlertCircle,
  },
  bajo: {
    key: 'bajo',
    label: 'Bajo',
    colorHex: '#16a34a',
    badgeClasses: 'bg-risk-low-bg text-risk-low-fg border-risk-low-border',
    icon: ShieldCheck,
  },
  pendiente: {
    key: 'pendiente',
    label: 'Pendiente',
    colorHex: '#64748b',
    badgeClasses: 'bg-risk-none-bg text-risk-none-fg border-risk-none-border',
    icon: CircleDashed,
  },
  no_evaluable: {
    key: 'no_evaluable',
    label: 'No evaluable',
    colorHex: '#475569',
    badgeClasses: 'bg-risk-none-bg text-risk-none-fg border-risk-none-border',
    icon: CircleDashed,
  },
};

export function resolveDisplayRiskState(
  estado: EstadoEvaluacionDTO,
  nivel: NivelRiesgoDTO | null,
): DisplayRiskState {
  if (estado === 'evaluable' && nivel) {
    return nivel;
  }
  return estado === 'no_evaluable' ? 'no_evaluable' : 'pendiente';
}

export const NIVEL_AMENAZA_META: Record<
  NivelAmenaza,
  { label: string; badgeClasses: string; fillHex: string; strokeHex: string }
> = {
  alta: {
    label: 'Amenaza alta',
    badgeClasses: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/35',
    fillHex: '#0e7490',
    strokeHex: '#083344',
  },
  media: {
    label: 'Amenaza media',
    badgeClasses: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/35',
    fillHex: '#0d9488',
    strokeHex: '#134e4a',
  },
  baja: {
    label: 'Amenaza baja',
    badgeClasses: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30',
    fillHex: '#64748b',
    strokeHex: '#334155',
  },
};

export const PRIORIDAD_META: Record<
  PrioridadNivel,
  { label: string; badgeClasses: string }
> = {
  urgente: {
    label: 'Urgente',
    badgeClasses: 'bg-risk-critical-bg text-risk-critical-fg border-risk-critical-border',
  },
  alta: {
    label: 'Alta',
    badgeClasses: 'bg-risk-high-bg text-risk-high-fg border-risk-high-border',
  },
  media: {
    label: 'Media',
    badgeClasses: 'bg-risk-moderate-bg text-risk-moderate-fg border-risk-moderate-border',
  },
  baja: {
    label: 'Baja',
    badgeClasses: 'bg-risk-low-bg text-risk-low-fg border-risk-low-border',
  },
};
