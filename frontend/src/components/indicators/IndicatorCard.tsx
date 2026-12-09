import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/Card';
import { TooltipHint } from '@/components/ui/TooltipHint';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import type { TerritorialIndicator } from '@/types/domain';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import { RISK_LEVEL_META } from '@/utils/riskMeta';

interface IndicatorCardProps {
  indicator: TerritorialIndicator;
}

export function IndicatorCard({ indicator }: IndicatorCardProps) {
  const accentClass =
    indicator.emphasis === 'risk' && indicator.riskLevel
      ? cn('border-l-4', RISK_LEVEL_META[indicator.riskLevel].borderAccentClass)
      : indicator.emphasis === 'petrol'
        ? 'border-l-4 border-l-petrol-800'
        : '';

  return (
    <Card className={cn('h-full transition-shadow hover:shadow-sm', accentClass)}>
      <CardContent className="flex h-full flex-col justify-between gap-3 py-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-sm font-medium text-ink-muted">{indicator.label}</p>
          </div>
          <div className="flex items-center gap-1">
            {indicator.isDemo ? <Badge variant="neutral">Demo</Badge> : null}
            <TooltipHint label={indicator.label} content={indicator.description} />
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="tabular-nums text-3xl font-bold tracking-tight text-ink">
            {formatNumber(indicator.value)}
            {indicator.unit ? (
              <span className="ml-1 text-sm font-medium text-ink-muted">
                {indicator.unit}
              </span>
            ) : null}
          </p>
          {indicator.riskLevel ? (
            <RiskLevelBadge level={indicator.riskLevel} />
          ) : null}
        </div>

        <p className="text-xs text-ink-muted">{indicator.helperText}</p>
      </CardContent>
    </Card>
  );
}
