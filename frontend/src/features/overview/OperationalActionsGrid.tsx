import {
  ArrowRight,
  Building2,
  ClipboardList,
  CloudRain,
  Lock,
  Map as MapIcon,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';

interface OperationalActionItem {
  id: string;
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
  statusLabel: string;
  statusVariant: 'petrol' | 'outline' | 'pending';
  funcionarioOnly: boolean;
}

const OPERATIONAL_ACTIONS: OperationalActionItem[] = [
  {
    id: 'risk-map',
    to: '/mapa-riesgos',
    title: 'Mapa de riesgos 2D/3D',
    description:
      'Explora zonas, cauces, estaciones e inmuebles con filtros espaciales por amenaza y riesgo.',
    icon: MapIcon,
    statusLabel: 'Activo',
    statusVariant: 'petrol',
    funcionarioOnly: false,
  },
  {
    id: 'properties',
    to: '/inmuebles',
    title: 'Consulta de inmuebles',
    description:
      'Ranking individual, ficha explicativa de componentes y trazabilidad estructural y social.',
    icon: Building2,
    statusLabel: 'Pendiente UI',
    statusVariant: 'pending',
    funcionarioOnly: true,
  },
  {
    id: 'prevention-plans',
    to: '/planes-prevencion',
    title: 'Planificación preventiva',
    description:
      'Consulta medidas candidatas por zona (mitigación, reubicación, vigilancia y comunicación).',
    icon: ClipboardList,
    statusLabel: 'Pendiente UI',
    statusVariant: 'pending',
    funcionarioOnly: false,
  },
  {
    id: 'simulator',
    to: '/simulador',
    title: 'Simulador BAQ Twin',
    description:
      'Compara escenarios hipotéticos antes y después por inmueble y zona (en desarrollo paralelo).',
    icon: SlidersHorizontal,
    statusLabel: 'En paralelo',
    statusVariant: 'outline',
    funcionarioOnly: true,
  },
  {
    id: 'budget-optimization',
    to: '/optimizacion',
    title: 'Optimización presupuestaria',
    description:
      'Explora portafolios factibles bajo tope presupuestario y restricciones de compatibilidad.',
    icon: Wallet,
    statusLabel: 'Pendiente UI',
    statusVariant: 'pending',
    funcionarioOnly: true,
  },
  {
    id: 'monitoring',
    to: '/monitoreo',
    title: 'Monitoreo ambiental',
    description:
      'Seguimiento de estaciones pluviométricas, acumulación 24 h y umbrales preventivos RAIN-001.',
    icon: CloudRain,
    statusLabel: 'Pendiente UI',
    statusVariant: 'pending',
    funcionarioOnly: false,
  },
];

interface OperationalActionsGridProps {
  role: UserRole;
}

export function OperationalActionsGrid({ role }: OperationalActionsGridProps) {
  return (
    <section aria-labelledby="operational-actions-heading" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3
            id="operational-actions-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Acciones operativas y módulos conectados
          </h3>
          <p className="text-xs text-muted-foreground">
            Accesos directos hacia el explorador cartográfico, consulta de inmuebles,
            planes, gemelo digital BAQ Twin, optimización y monitoreo ambiental.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {OPERATIONAL_ACTIONS.map((action) => {
          const Icon = action.icon;
          const restricted = role === 'publico' && action.funcionarioOnly;
          return (
            <Card
              key={action.id}
              className={cn(
                'flex flex-col justify-between transition-colors',
                !restricted && 'hover:border-primary/60',
              )}
            >
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="rounded-lg border border-border bg-secondary p-2 text-primary dark:text-petrol-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {restricted ? (
                        <Badge variant="outline" className="gap-1">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Solo funcionario
                        </Badge>
                      ) : null}
                      <Badge variant={action.statusVariant}>{action.statusLabel}</Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-foreground">
                      {action.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {action.description}
                    </p>
                  </div>
                </div>

                <Link
                  to={action.to}
                  className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-petrol-300"
                >
                  <span>{restricted ? 'Consultar estado de acceso' : 'Abrir módulo'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
