import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
            <CardTitle>Prioridades territoriales (agregado de demostración)</CardTitle>
            <CardDescription>
              Tabla preparada para resultados operativos por zona. Separa las filas
              demostrativas de los conteos estáticos de DATA-002 y nunca expone hogares
              individuales.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="petrol">Solo agregados por zona</Badge>
            <Badge variant="pending">Filas ilustrativas demo</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Vista tabla en pantallas medianas y grandes */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="px-4">Zona</TableHead>
                <TableHead className="px-3">Amenaza</TableHead>
                <TableHead className="px-3">Nivel de riesgo</TableHead>
                <TableHead className="px-3 text-right">Población</TableHead>
                <TableHead className="px-3">Calidad de información</TableHead>
                <TableHead className="px-3">Prioridad de intervención</TableHead>
                <TableHead className="px-4">Acción recomendada</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {zones.map((zone) => {
                const hazard = HAZARD_META[zone.dominantHazard];
                const HazardIcon = hazard.icon;
                return (
                  <TableRow key={zone.id} className="align-top">
                    <TableCell className="whitespace-normal px-4 py-3.5">
                      <p className="font-semibold text-foreground">{zone.zoneName}</p>
                      <p className="text-xs text-muted-foreground">
                        {zone.barrio} · {zone.localidad}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-primary dark:text-petrol-300">
                        {zone.zoneCode} · Demo
                      </p>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                        <HazardIcon
                          className="h-3.5 w-3.5 text-primary dark:text-petrol-300"
                          aria-hidden="true"
                        />
                        {hazard.shortLabel}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <RiskLevelBadge level={zone.riskLevel} score={zone.riskScore} />
                    </TableCell>
                    <TableCell className="px-3 py-3.5 text-right tabular-nums">
                      <p className="font-semibold text-foreground">
                        ~{formatNumber(zone.estimatedPopulation)} pers.
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatNumber(zone.affectedProperties)} inm. ·{' '}
                        {formatNumber(zone.vulnerablePopulation)} vuln.
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-normal px-3 py-3.5 text-xs">
                      <p className="font-medium text-foreground">
                        {zone.dataQualityStatus}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {zone.uncertaintyNote}
                      </p>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <Badge variant="outline">{zone.interventionPriority}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal px-4 py-3.5 text-xs leading-relaxed">
                      <p className="font-medium text-foreground">
                        {zone.recommendedMeasure}
                      </p>
                      <p className="mt-1 text-muted-foreground">{zone.mainFactor}</p>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
                    <p className="font-semibold text-foreground">{zone.zoneName}</p>
                    <p className="text-xs text-muted-foreground">
                      {zone.barrio} · {zone.localidad}
                    </p>
                  </div>
                  <RiskLevelBadge level={zone.riskLevel} score={zone.riskScore} />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <HazardIcon
                      className="h-3.5 w-3.5 text-primary dark:text-petrol-300"
                      aria-hidden="true"
                    />
                    {hazard.shortLabel}
                  </span>
                  <Badge variant="outline">{zone.interventionPriority}</Badge>
                  <span className="tabular-nums">
                    ~{formatNumber(zone.estimatedPopulation)} personas ·{' '}
                    {formatNumber(zone.affectedProperties)} inm.
                  </span>
                </div>

                <p className="text-xs text-muted-foreground">
                  <strong className="font-medium text-foreground">
                    Calidad de información:
                  </strong>{' '}
                  {zone.dataQualityStatus}
                </p>
                <p className="text-xs text-muted-foreground">
                  <strong className="font-medium text-foreground">
                    Acción recomendada:
                  </strong>{' '}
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
