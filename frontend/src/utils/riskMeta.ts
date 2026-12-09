import {
  AlertCircle,
  AlertTriangle,
  CircleDashed,
  Flame,
  Layers,
  Mountain,
  ShieldAlert,
  ShieldCheck,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type { HazardType, RiskLevel } from '@/types/domain';

export interface RiskLevelMeta {
  level: RiskLevel;
  label: string;
  scoreRange: string;
  meaning: string;
  recommendedPosture: string;
  badgeClasses: string;
  solidClass: string;
  borderAccentClass: string;
  icon: LucideIcon;
}

export const RISK_LEVEL_ORDER: RiskLevel[] = [
  'critico',
  'alto',
  'moderado',
  'bajo',
  'sin_evaluacion',
];

export const RISK_LEVEL_META: Record<RiskLevel, RiskLevelMeta> = {
  critico: {
    level: 'critico',
    label: 'Crítico',
    scoreRange: '75–100',
    meaning:
      'Alta coincidencia de amenaza, exposición y vulnerabilidad física o social. Requiere atención prioritaria.',
    recommendedPosture: 'Priorizar mitigación estructural, reubicación segura o control inmediato.',
    badgeClasses:
      'bg-risk-critical-bg text-risk-critical-fg border-risk-critical-border',
    solidClass: 'bg-risk-critical-solid',
    borderAccentClass: 'border-l-risk-critical-solid',
    icon: ShieldAlert,
  },
  alto: {
    level: 'alto',
    label: 'Alto',
    scoreRange: '50–74',
    meaning:
      'Exposición relevante ante la amenaza seleccionada con vulnerabilidades identificadas que requieren plan preventivo.',
    recommendedPosture: 'Programar obras de mitigación y seguimiento técnico en el corto plazo.',
    badgeClasses: 'bg-risk-high-bg text-risk-high-fg border-risk-high-border',
    solidClass: 'bg-risk-high-solid',
    borderAccentClass: 'border-l-risk-high-solid',
    icon: AlertTriangle,
  },
  moderado: {
    level: 'moderado',
    label: 'Moderado',
    scoreRange: '25–49',
    meaning:
      'Condiciones intermedias que ameritan mantenimiento, monitoreo preventivo y preparación comunitaria.',
    recommendedPosture: 'Mantener vigilancia, mantenimiento preventivo y comunicación comunitaria.',
    badgeClasses:
      'bg-risk-moderate-bg text-risk-moderate-fg border-risk-moderate-border',
    solidClass: 'bg-risk-moderate-solid',
    borderAccentClass: 'border-l-risk-moderate-solid',
    icon: AlertCircle,
  },
  bajo: {
    level: 'bajo',
    label: 'Bajo',
    scoreRange: '0–24',
    meaning:
      'Menor exposición o vulnerabilidad relativa en la escala actual. No implica ausencia total de riesgo.',
    recommendedPosture: 'Conservar monitoreo general y verificar cambios en inspecciones periódicas.',
    badgeClasses: 'bg-risk-low-bg text-risk-low-fg border-risk-low-border',
    solidClass: 'bg-risk-low-solid',
    borderAccentClass: 'border-l-risk-low-solid',
    icon: ShieldCheck,
  },
  sin_evaluacion: {
    level: 'sin_evaluacion',
    label: 'Sin evaluación',
    scoreRange: 'Pendiente',
    meaning:
      'Inmuebles o zonas que aún no cuentan con puntaje calculado por el motor RISK-001 o tienen datos insuficientes.',
    recommendedPosture: 'Completar auditoría espacial/estructural o esperar ejecución de RISK-001.',
    badgeClasses: 'bg-risk-none-bg text-risk-none-fg border-risk-none-border',
    solidClass: 'bg-risk-none-solid',
    borderAccentClass: 'border-l-risk-none-solid',
    icon: CircleDashed,
  },
};

export interface HazardMeta {
  id: HazardType;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}

export const HAZARD_ORDER: HazardType[] = ['all', 'flood', 'landslide', 'wildfire'];

export const HAZARD_META: Record<HazardType, HazardMeta> = {
  all: {
    id: 'all',
    label: 'Consolidado',
    shortLabel: 'Consolidado',
    description:
      'Panorama integrado de inundaciones, deslizamientos e incendios de cobertura vegetal.',
    icon: Layers,
  },
  flood: {
    id: 'flood',
    label: 'Inundaciones',
    shortLabel: 'Inundaciones',
    description:
      'Zonas cercanas a cauces, drenajes insuficientes y anegamiento por lluvias intensas.',
    icon: Waves,
  },
  landslide: {
    id: 'landslide',
    label: 'Deslizamientos',
    shortLabel: 'Deslizamientos',
    description:
      'Laderas con pendiente pronunciada, inestabilidad del suelo y ocupación en retiros.',
    icon: Mountain,
  },
  wildfire: {
    id: 'wildfire',
    label: 'Incendios de cobertura vegetal',
    shortLabel: 'Incendios de cobertura vegetal',
    description:
      'Bordes urbano-rurales con vegetación seca y condiciones de propagación térmica.',
    icon: Flame,
  },
};
