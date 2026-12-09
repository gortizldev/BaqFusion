import { ShieldCheck } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { HazardSelector } from '@/components/hazards/HazardSelector';
import { RiskLegend } from '@/components/indicators/RiskLegend';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getPublicZoneSummaries } from '@/services/territorialService';
import { formatNumber } from '@/utils/format';
import { HAZARD_META } from '@/utils/riskMeta';

export function PublicLookupPage() {
  const { selectedHazard, setSelectedHazard } = useAppContext();
  const zones = getPublicZoneSummaries(selectedHazard);

  return (
    <div className="space-y-6">
      <Card className="border-petrol-200 bg-accent/60 dark:border-petrol-800">
        <CardContent className="flex items-start gap-3 py-4">
          <div className="rounded-lg bg-primary p-2 text-primary-foreground">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              Consulta ciudadana agregada por zona y barrio
            </h2>
            <p className="text-sm text-muted-foreground">
              Esta vista muestra exclusivamente resúmenes territoriales agregados.{' '}
              <strong className="text-foreground">
                Los datos visibles son sintéticos: no representan riesgo real en
                Barranquilla ni deben usarse para tomar decisiones. No incluye nombres,
                números telefónicos, direcciones exactas ni información individual de
                hogares; la API todavía no está conectada.
              </strong>
            </p>
          </div>
        </CardContent>
      </Card>

      <section aria-label="Filtro de amenaza para consulta pública" className="space-y-3">
        <SectionHeader
          title="Consulta por amenaza territorial"
          description="Selecciona una amenaza para conocer las zonas priorizadas de demostración y las recomendaciones preventivas."
        />
        <HazardSelector value={selectedHazard} onChange={setSelectedHazard} compact />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {zones.map((zone) => {
          const hazardMeta = HAZARD_META[zone.dominantHazard];
          const HazardIcon = hazardMeta.icon;
          return (
            <Card key={zone.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{zone.zoneName}</CardTitle>
                    <CardDescription>
                      {zone.barrio} · {zone.localidad}
                    </CardDescription>
                  </div>
                  <RiskLevelBadge level={zone.riskLevel} score={zone.riskScore} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="petrol">
                    <HazardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {hazardMeta.shortLabel}
                  </Badge>
                  <Badge variant="neutral">Agregado demo · {zone.zoneCode}</Badge>
                </div>

                <p className="text-foreground">
                  <strong className="font-semibold">Situación observada:</strong>{' '}
                  {zone.mainFactor}
                </p>

                <p className="text-muted-foreground">
                  <strong className="font-semibold text-foreground">
                    Recomendación preventiva:
                  </strong>{' '}
                  {zone.recommendedMeasure}
                </p>

                <p className="tabular-nums text-xs text-muted-foreground">
                  Población estimada en el sector: ~
                  {formatNumber(zone.estimatedPopulation)} personas (dato sintético
                  agregado).
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <RiskLegend />
    </div>
  );
}
