import { ArrowRight, Compass, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

export function HeroPurposeBanner() {
  return (
    <Card className="overflow-hidden border-petrol-200 bg-surface">
      <div className="h-1.5 w-full bg-petrol-800" aria-hidden="true" />
      <CardContent className="flex flex-col justify-between gap-6 py-6 lg:flex-row lg:items-center">
        <div className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="petrol">Prevención territorial multiamenaza</Badge>
            <Badge variant="neutral">3 amenazas · Explicable · Accesible</Badge>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Anticipa riesgos, entiende sus causas y prioriza medidas preventivas en el
            territorio
          </h2>

          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
            <strong>BAQ Fusion</strong> integra información territorial para identificar
            zonas e inmuebles vulnerables frente a{' '}
            <span className="font-medium text-ink">
              inundaciones por desbordamiento, deslizamientos e incendios de cobertura
              vegetal
            </span>
            . Su diseño permite a funcionarios y ciudadanía comprender por qué existe un
            riesgo y qué acciones preventivas pueden reducirlo sin requerir conocimientos
            de Machine Learning.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
          <Link to="/consulta-publica">
            <Button variant="primary" size="md" className="w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Ir a consulta pública
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>

          <Link to="/mapa-riesgos">
            <Button variant="secondary" size="md" className="w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Compass className="h-4 w-4 text-petrol-800" aria-hidden="true" />
                Ver mapa de riesgos (próximo)
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
