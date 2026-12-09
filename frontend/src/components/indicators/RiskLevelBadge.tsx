import type { RiskLevel } from '@/types/domain';
import { cn } from '@/utils/cn';
import { formatRiskScore } from '@/utils/format';
import { RISK_LEVEL_META } from '@/utils/riskMeta';

interface RiskLevelBadgeProps {
  level: RiskLevel;
  score?: number;
  className?: string;
}

/**
 * Comunica el nivel de riesgo combinando color, icono y etiqueta textual explícita
 * para cumplir con WCAG 2.2 AA (no depender exclusivamente del color).
 */
export function RiskLevelBadge({ level, score, className }: RiskLevelBadgeProps) {
  const meta = RISK_LEVEL_META[level];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        meta.badgeClasses,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
      {typeof score === 'number' ? (
        <span className="tabular-nums font-normal opacity-90">
          · {formatRiskScore(score)}
        </span>
      ) : null}
    </span>
  );
}
