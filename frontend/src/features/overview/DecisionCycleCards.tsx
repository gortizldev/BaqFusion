import { ArrowRight, ClipboardList, Layers, SlidersHorizontal, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/Card';

const DECISION_STEPS = [
  {
    step: '1. Identificar',
    title: 'Mapa de riesgos y zonas críticas',
    description:
      'Visualiza dónde coinciden las amenazas con mayor exposición territorial y prioriza sectores.',
    path: '/mapa-riesgos',
    status: 'Pendiente · UI-002',
    icon: Layers,
  },
  {
    step: '2. Explicar',
    title: 'Causas comprensibles del riesgo',
    description:
      'Consulta qué factores físicos, sociales o de exposición elevan el puntaje, sin caja negra.',
    path: '/inmuebles',
    status: 'Pendiente · UI-002',
    icon: ClipboardList,
  },
  {
    step: '3. Simular',
    title: 'Escenarios antes y después',
    description:
      'Evalúa el efecto hipotético de medidas preventivas antes de comprometer recursos.',
    path: '/simulador',
    status: 'Pendiente · UI-003',
    icon: SlidersHorizontal,
  },
  {
    step: '4. Optimizar',
    title: 'Asignación eficiente de presupuesto',
    description:
      'Compara carteras de intervención respetando presupuesto, compatibilidad y cobertura.',
    path: '/optimizacion',
    status: 'Pendiente · UI-004',
    icon: Wallet,
  },
];

export function DecisionCycleCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {DECISION_STEPS.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.step} className="flex flex-col justify-between">
            <CardContent className="flex h-full flex-col justify-between gap-4 py-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-petrol-800">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.step}
                  </span>
                  <Badge variant="pending">{item.status}</Badge>
                </div>

                <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {item.description}
                </p>
              </div>

              <Link
                to={item.path}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-petrol-800 hover:text-petrol-950 hover:underline"
              >
                Ver estado del módulo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
