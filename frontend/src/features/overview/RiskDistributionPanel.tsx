import { AlertCircle, BarChart3, CheckCircle2, HelpCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type {
  PriorityZoneSnapshot,
  RiskLevelCounts,
  ThreatBreakdownRow,
} from '@/types/dashboard';
import { AMENAZA_CONTRACT_META, DISPLAY_RISK_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

interface RiskDistributionPanelProps {
  distribution: RiskLevelCounts;
  threatComparison: ThreatBreakdownRow[];
  priorityZones: PriorityZoneSnapshot[];
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string | null) => void;
}

const LEVEL_SEGMENTS: Array<{
  key: keyof RiskLevelCounts;
  barClass: string;
  scoreRange: string;
}> = [
  { key: 'critico', barClass: 'bg-risk-critical-solid', scoreRange: '75–100' },
  { key: 'alto', barClass: 'bg-risk-high-solid', scoreRange: '50–74' },
  { key: 'moderado', barClass: 'bg-risk-moderate-solid', scoreRange: '25–49' },
  { key: 'bajo', barClass: 'bg-risk-low-solid', scoreRange: '0–24' },
  { key: 'no_evaluable', barClass: 'bg-risk-none-solid', scoreRange: 'Sin puntaje' },
];

function pct(part: number, total: number): string {
  if (total <= 0) return '0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

export function RiskDistributionPanel({
  distribution,
  threatComparison,
  priorityZones,
  selectedZoneId,
  onSelectZone,
}: RiskDistributionPanelProps) {
  const totalPairs =
    distribution.bajo +
    distribution.moderado +
    distribution.alto +
    distribution.critico +
    distribution.no_evaluable;

  const evaluables =
    distribution.bajo +
    distribution.moderado +
    distribution.alto +
    distribution.critico;

  const topConcentrationZones = [...priorityZones]
    .sort(
      (a, b) =>
        b.riesgo.alto * 100 +
        b.riesgo.moderado -
        (a.riesgo.alto * 100 + a.riesgo.moderado),
    )
    .slice(0, 6);

  return (
    <div className="space-y-4">
      {/* 1. Distribución por nivel + evaluables vs no evaluables */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3
                className="h-4 w-4 text-primary dark:text-petrol-300"
                aria-hidden="true"
              />
              <CardTitle>Distribución de riesgo (RISK-001)</CardTitle>
            </div>
            <Badge variant="petrol">
              {formatNumber(totalPairs)} evaluaciones
            </Badge>
          </div>
          <CardDescription>
            Resultados calculados sobre pares inmueble–amenaza. Se conservan las{' '}
            {formatNumber(distribution.critico)} evaluaciones críticas observadas sin
            alterar escalas.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Barra apilada accesible por nivel */}
          <div className="space-y-2">
            <div
              className="flex h-4 w-full overflow-hidden rounded-full border border-border bg-secondary"
              role="img"
              aria-label={LEVEL_SEGMENTS.map((seg) => {
                const meta = DISPLAY_RISK_META[seg.key];
                const count = distribution[seg.key];
                return `${meta.label}: ${formatNumber(count)} (${pct(count, totalPairs)})`;
              }).join(', ')}
            >
              {LEVEL_SEGMENTS.map((seg) => {
                const count = distribution[seg.key];
                if (count <= 0 || totalPairs <= 0) return null;
                const widthPct = (count / totalPairs) * 100;
                return (
                  <div
                    key={seg.key}
                    style={{ width: `${Math.max(widthPct, 1.5)}%` }}
                    className={cn(
                      'h-full border-r border-card last:border-r-0',
                      seg.barClass,
                    )}
                    title={`${DISPLAY_RISK_META[seg.key].label}: ${formatNumber(count)} (${pct(count, totalPairs)})`}
                  />
                );
              })}
            </div>

            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {LEVEL_SEGMENTS.map((seg) => {
                const meta = DISPLAY_RISK_META[seg.key];
                const Icon = meta.icon;
                const count = distribution[seg.key];
                return (
                  <li
                    key={seg.key}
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
                          Escala {seg.scoreRange}
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-sm font-bold text-foreground">
                        {formatNumber(count)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {pct(count, totalPairs)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Evaluables vs no evaluables */}
          <div className="rounded-lg border border-border bg-background p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground">
                Cobertura de cálculo (calculadas vs. no evaluables)
              </span>
              <span className="tabular-nums text-muted-foreground">
                {formatNumber(evaluables)} / {formatNumber(totalPairs)} calculadas
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-md border border-border/70 bg-card px-2.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-risk-low-fg"
                    aria-hidden="true"
                  />
                  Calculadas
                </span>
                <span className="tabular-nums font-semibold text-foreground">
                  {formatNumber(evaluables)} ({pct(evaluables, totalPairs)})
                </span>
              </div>
              <div className="flex items-center justify-between rounded-md border border-border/70 bg-card px-2.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <HelpCircle
                    className="h-3.5 w-3.5 text-risk-none-fg"
                    aria-hidden="true"
                  />
                  No evaluables
                </span>
                <span className="tabular-nums font-semibold text-foreground">
                  {formatNumber(distribution.no_evaluable)} (
                  {pct(distribution.no_evaluable, totalPairs)})
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Comparación entre amenazas y concentración territorial */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Comparación entre amenazas</CardTitle>
            <CardDescription>
              Pares evaluados, puntaje máximo observado y niveles de riesgo por amenaza.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {threatComparison.map((row) => {
              const threatMeta = AMENAZA_CONTRACT_META[row.amenaza];
              const ThreatIcon = threatMeta.icon;
              const rowTotal = row.paresTotales;
              return (
                <div
                  key={row.amenaza}
                  className="space-y-2 rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex h-7 w-7 items-center justify-center rounded-md border',
                          threatMeta.softClasses,
                        )}
                      >
                        <ThreatIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          {row.label}
                        </p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">
                          {formatNumber(row.inmueblesUnicos)} inm. únicos ·{' '}
                          {formatNumber(row.paresTotales)} pares · {row.zonas} zonas
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-xs font-semibold text-foreground">
                        Máx. {row.puntajeMaximo !== null ? row.puntajeMaximo.toFixed(2) : '—'}/100
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {row.riesgo.alto} altas · {row.riesgo.critico} críticas
                      </p>
                    </div>
                  </div>

                  {/* Barra proporcional por amenaza */}
                  <div
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary"
                    role="img"
                    aria-label={`${row.label}: ${row.riesgo.alto} altas, ${row.riesgo.moderado} moderadas, ${row.riesgo.bajo} bajas, ${row.riesgo.no_evaluable} no evaluables`}
                  >
                    {LEVEL_SEGMENTS.map((seg) => {
                      const val = row.riesgo[seg.key];
                      if (val <= 0 || rowTotal <= 0) return null;
                      return (
                        <div
                          key={seg.key}
                          style={{ width: `${(val / rowTotal) * 100}%` }}
                          className={seg.barClass}
                          title={`${DISPLAY_RISK_META[seg.key].label}: ${val}`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Concentración territorial por zona
            </CardTitle>
            <CardDescription>
              Zonas con mayor presencia de evaluaciones altas y moderadas (haz clic para
              enfocar el filtro).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {topConcentrationZones.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                Sin zonas disponibles para el filtro actual.
              </p>
            ) : (
              topConcentrationZones.map((zone) => {
                const highMod = zone.riesgo.alto + zone.riesgo.moderado;
                const highPct = zone.pares > 0 ? (zone.riesgo.alto / zone.pares) * 100 : 0;
                const modPct =
                  zone.pares > 0 ? (zone.riesgo.moderado / zone.pares) * 100 : 0;
                const isSelected = selectedZoneId === zone.id_zona;
                return (
                  <button
                    key={zone.id_zona}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectZone(isSelected ? null : zone.id_zona)}
                    className={cn(
                      'flex w-full flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'border-primary bg-accent/60'
                        : 'border-border bg-background hover:bg-secondary/60',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        #{zone.orden} · {zone.id_zona}{' '}
                        <span className="font-normal text-muted-foreground">
                          ({AMENAZA_CONTRACT_META[zone.tipo_amenaza].shortLabel})
                        </span>
                      </span>
                      <span className="tabular-nums text-[11px] font-medium text-foreground">
                        {zone.riesgo.alto} altas · {zone.riesgo.moderado} mod. (
                        {pct(highMod, zone.pares)} de {zone.pares} pares)
                      </span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                      {highPct > 0 ? (
                        <div
                          style={{ width: `${Math.max(highPct, 2)}%` }}
                          className="bg-risk-high-solid"
                        />
                      ) : null}
                      {modPct > 0 ? (
                        <div
                          style={{ width: `${Math.max(modPct, 2)}%` }}
                          className="bg-risk-moderate-solid"
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
