import { ArrowRight, ClipboardList, CloudRain, SlidersHorizontal, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const PREVENTION_MODULES = [
  {
    step: 'Plan preventivo',
    title: 'Medidas y metas por zona',
    description:
      'Organiza acciones de mitigación, reubicación segura, control de ocupación y comunicación.',
    path: '/planes-prevencion',
    status: 'Pendiente · UI-003',
    icon: ClipboardList,
  },
  {
    step: 'Gemelo digital',
    title: 'Simulador de intervenciones',
    description:
      'Compara escenarios hipotéticos antes y después por inmueble sin duplicar beneficiarios.',
    path: '/simulador',
    status: 'Pendiente · UI-003',
    icon: SlidersHorizontal,
  },
  {
    step: 'Optimización presupuestaria',
    title: 'Carteras factibles bajo presupuesto',
    description:
      'Evalúa asignaciones eficientes respetando tope financiero y compatibilidad de medidas.',
    path: '/optimizacion',
    status: 'Pendiente · UI-004',
    icon: Wallet,
  },
  {
    step: 'Monitoreo',
    title: 'Lluvias, alertas y territorio',
    description:
      'Seguimiento de las 2.880 observaciones de precipitación y umbrales preventivos.',
    path: '/monitoreo',
    status: 'Pendiente · UI-004',
    icon: CloudRain,
  },
];

export function DecisionCycleCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {PREVENTION_MODULES.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.step} className="flex flex-col justify-between">
            <CardContent className="flex h-full flex-col justify-between gap-4 py-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary dark:text-petrol-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.step}
                  </span>
                  <Badge variant="pending">{item.status}</Badge>
                </div>

                <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>

              <Link
                to={item.path}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline dark:text-petrol-300"
              >
                Ver alcance del módulo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
