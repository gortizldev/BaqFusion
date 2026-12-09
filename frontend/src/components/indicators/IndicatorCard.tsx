import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
        ? 'border-l-4 border-l-primary'
        : '';

  const badgeVariant =
    indicator.provenance === 'data_002_static'
      ? 'petrol'
      : indicator.provenance === 'pending_risk_001'
        ? 'pending'
        : 'neutral';

  return (
    <Card className={cn('h-full transition-shadow hover:shadow-sm', accentClass)}>
      <CardContent className="flex h-full flex-col justify-between gap-3 py-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">{indicator.label}</p>
          <div className="flex shrink-0 items-center gap-1">
            <Badge variant={badgeVariant}>{indicator.provenanceLabel}</Badge>
            <TooltipHint label={indicator.label} content={indicator.description} />
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p
            className={cn(
              'tabular-nums tracking-tight text-foreground',
              indicator.displayValue
                ? 'text-xl font-semibold text-muted-foreground'
                : 'text-3xl font-bold',
            )}
          >
            {indicator.displayValue ?? formatNumber(indicator.value)}
            {indicator.unit && !indicator.displayValue ? (
              <span className="ml-1.5 text-sm font-medium text-muted-foreground">
                {indicator.unit}
              </span>
            ) : null}
          </p>
          {indicator.riskLevel ? (
            <RiskLevelBadge level={indicator.riskLevel} />
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          {indicator.helperText}
        </p>
      </CardContent>
    </Card>
  );
}
