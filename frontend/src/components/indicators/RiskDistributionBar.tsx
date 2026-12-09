import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { RiskDistributionItem } from '@/types/domain';
import { cn } from '@/utils/cn';
import { formatNumber, formatPercentage } from '@/utils/format';
import { RISK_LEVEL_META } from '@/utils/riskMeta';

interface RiskDistributionBarProps {
  items: RiskDistributionItem[];
  title?: string;
  description?: string;
}

export function RiskDistributionBar({
  items,
  title = 'Distribución ilustrativa por nivel de riesgo (demo)',
  description = 'Proporciones de demostración mientras RISK-001 calcula los puntajes reales sobre los 910 inmuebles.',
}: RiskDistributionBarProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{title}</CardTitle>
          <Badge variant="pending">Datos demo · Pendiente RISK-001</Badge>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="flex h-4 w-full overflow-hidden rounded-full border border-border bg-secondary"
          role="img"
          aria-label={items
            .map((item) => {
              const meta = RISK_LEVEL_META[item.level];
              return `${meta.label}: ${formatPercentage(item.percentage)} (${formatNumber(item.count)} inmuebles)`;
            })
            .join(', ')}
        >
          {items.map((item) => {
            const meta = RISK_LEVEL_META[item.level];
            return (
              <div
                key={item.level}
                style={{ width: `${Math.max(item.percentage, 2)}%` }}
                className={cn(
                  'h-full border-r border-card last:border-r-0',
                  meta.solidClass,
                )}
                title={`${meta.label}: ${formatPercentage(item.percentage)}`}
              />
            );
          })}
        </div>

        <ul className="grid gap-2.5 sm:grid-cols-2">
          {items.map((item) => {
            const meta = RISK_LEVEL_META[item.level];
            const Icon = meta.icon;
            return (
              <li
                key={item.level}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-md border',
                      meta.badgeClasses,
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {meta.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Escala {meta.scoreRange}
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-foreground">
                    {formatPercentage(item.percentage)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatNumber(item.count)} inm.
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
