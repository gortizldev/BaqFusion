import { ArrowLeft, Clock, Lock, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isModuleAllowedForRole } from '@/app/navigation';
import { useAppContext } from '@/app/providers/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import type { NavModuleItem } from '@/types/navigation';

interface ModulePlaceholderPageProps {
  module: NavModuleItem;
}

export function ModulePlaceholderPage({ module }: ModulePlaceholderPageProps) {
  const { role } = useAppContext();
  const isAllowed = isModuleAllowedForRole(module, role);

  if (!isAllowed) {
    return (
      <Card className="border-petrol-200 dark:border-petrol-800">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock
              className="h-5 w-5 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            <CardTitle>Módulo reservado para funcionarios autorizados</CardTitle>
          </div>
          <CardDescription>
            Estás previsualizando la plataforma en modo{' '}
            <strong>Consulta pública</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            El módulo <strong className="text-foreground">{module.label}</strong> maneja
            información operativa o de planificación interna que no se expone en la vista
            ciudadana. La autorización definitiva se aplicará en el servidor (FastAPI
            en <code>API-001</code>).
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <Link to="/consulta-publica">Ir a consulta pública agregada</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/panorama">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Volver al panorama general
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary dark:text-petrol-300">
                <ModuleIcon name={module.iconName} className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-xl">{module.label}</CardTitle>
                  <Badge variant="pending">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Pendiente de implementación
                  </Badge>
                  {module.roadmapTask ? (
                    <Badge variant="petrol">Tarea {module.roadmapTask}</Badge>
                  ) : null}
                </div>
                <CardDescription className="mt-1">
                  {module.shortDescription}
                </CardDescription>
              </div>
            </div>

            <Button asChild variant="secondary" size="sm">
              <Link to="/panorama">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Volver al panorama general
              </Link>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {module.plannedCapabilities && module.plannedCapabilities.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-foreground">
                Capacidades previstas para este módulo
              </h2>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                {module.plannedCapabilities.map((capability) => (
                  <li key={capability}>{capability}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary/50 p-4 text-xs leading-relaxed text-muted-foreground">
            <Server
              className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Preparación para integración con Intelligence y Backend (ARCH-001)
              </p>
              <p>
                {module.integrationNote ??
                  'La ruta y navegación ya están habilitadas sin acoplar la interfaz a un algoritmo específico. Consumirá contratos REST, JSON y GeoJSON definidos junto a Intelligence.'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
