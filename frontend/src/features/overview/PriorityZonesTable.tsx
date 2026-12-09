import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import type { PriorityZoneSummary } from '@/types/domain';
import { formatNumber } from '@/utils/format';
import { HAZARD_META } from '@/utils/riskMeta';

interface PriorityZonesTableProps {
  zones: PriorityZoneSummary[];
}

export function PriorityZonesTable({ zones }: PriorityZonesTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Zonas territoriales prioritarias (agregado de demostración)</CardTitle>
            <CardDescription>
              Resumen por zona y barrio. No expone datos personales, teléfonos ni hogares
              individuales.
            </CardDescription>
          </div>
          <Badge variant="neutral">Solo agregados por zona</Badge>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Vista tabla en pantallas medianas y grandes */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-3">
                  Zona / Barrio
                </th>
                <th scope="col" className="px-4 py-3">
                  Amenaza principal
                </th>
                <th scope="col" className="px-4 py-3">
                  Nivel de riesgo
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Inmuebles / Personas
                </th>
                <th scope="col" className="px-5 py-3">
                  Por qué requiere atención y medida sugerida
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {zones.map((zone) => {
                const hazard = HAZARD_META[zone.dominantHazard];
                const HazardIcon = hazard.icon;
                return (
                  <tr key={zone.id} className="align-top hover:bg-canvas/60">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-ink">{zone.zoneName}</p>
                      <p className="text-xs text-ink-muted">
                        {zone.barrio} · {zone.localidad}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-petrol-800">
                        {zone.zoneCode} · Demo
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink">
                        <HazardIcon className="h-3.5 w-3.5 text-petrol-800" aria-hidden="true" />
                        {hazard.shortLabel}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <RiskLevelBadge level={zone.riskLevel} score={zone.riskScore} />
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      <p className="font-semibold text-ink">
                        {formatNumber(zone.affectedProperties)} inm.
                      </p>
                      <p className="text-xs text-ink-muted">
                        ~{formatNumber(zone.estimatedPopulation)} personas
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs leading-relaxed text-ink">
                      <p>{zone.mainFactor}</p>
                      <p className="mt-1 text-ink-muted">
                        <strong className="font-medium text-ink">Acción sugerida:</strong>{' '}
                        {zone.recommendedMeasure}
                      </p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {zone.uncertaintyNote}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Vista tarjetas en móvil */}
        <ul className="divide-y divide-border md:hidden">
          {zones.map((zone) => {
            const hazard = HAZARD_META[zone.dominantHazard];
            const HazardIcon = hazard.icon;
            return (
              <li key={zone.id} className="space-y-2.5 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{zone.zoneName}</p>
                    <p className="text-xs text-ink-muted">
                      {zone.barrio} · {zone.localidad}
                    </p>
                  </div>
                  <RiskLevelBadge level={zone.riskLevel} score={zone.riskScore} />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                    <HazardIcon className="h-3.5 w-3.5 text-petrol-800" aria-hidden="true" />
                    {hazard.shortLabel}
                  </span>
                  <span className="tabular-nums">
                    {formatNumber(zone.affectedProperties)} inmuebles · ~
                    {formatNumber(zone.estimatedPopulation)} personas
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-ink">{zone.mainFactor}</p>
                <p className="text-xs text-ink-muted">
                  <strong className="font-medium text-ink">Acción sugerida:</strong>{' '}
                  {zone.recommendedMeasure}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
