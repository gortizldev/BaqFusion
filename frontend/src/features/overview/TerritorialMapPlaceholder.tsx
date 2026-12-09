import { ArrowRight, Layers, Lock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { HazardType, UserRole } from '@/types/domain';
import { HAZARD_META } from '@/utils/riskMeta';

interface TerritorialMapPlaceholderProps {
  hazard: HazardType;
  role: UserRole;
}

export function TerritorialMapPlaceholder({
  hazard,
  role,
}: TerritorialMapPlaceholderProps) {
  const hazardMeta = HAZARD_META[hazard];
  const HazardIcon = hazardMeta.icon;

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Visor geoespacial territorial</CardTitle>
            <CardDescription>
              Espacio reservado para el mapa interactivo con React Leaflet en UI-002.
            </CardDescription>
          </div>
          <Badge variant="pending">Pendiente · UI-002</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="relative flex min-h-72 flex-col justify-between rounded-xl border border-dashed border-input bg-secondary/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="petrol">
              <HazardIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Capa seleccionada: {hazardMeta.shortLabel}
            </Badge>
            <Badge variant="outline">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {role === 'publico'
                ? 'Modo público: solo polígonos agregados'
                : 'Modo operativo: capas y predios tras API-001'}
            </Badge>
          </div>

          <div className="my-6 flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card text-primary shadow-xs dark:text-petrol-300">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-base font-semibold text-foreground">
                Mapa interactivo en preparación (UI-002)
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Aquí se visualizarán los 14 polígonos zonales, la red de cauces y los
                inmuebles evaluados en CRS WGS84 sin simular ubicaciones geográficas
                ficticias. Contará con alternativa offline sin depender de teselas
                externas.
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
              <p className="font-semibold text-foreground">14 zonas</p>
              <p className="text-muted-foreground">Polígonos auditados</p>
            </div>
            <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
              <p className="font-semibold text-foreground">910 inmuebles</p>
              <p className="text-muted-foreground">Sincronizados con ranking</p>
            </div>
            <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
              <p className="flex items-center gap-1 font-semibold text-foreground">
                <Layers className="h-3.5 w-3.5 text-primary dark:text-petrol-300" aria-hidden="true" />
                GeoJSON
              </p>
              <p className="text-muted-foreground">Contrato ARCH-001</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            No se muestran mapas ficticios ni coordenadas reales hasta conectar los
            servicios geoespaciales.
          </span>
          <Button asChild variant="outline" size="sm">
            <Link to="/mapa-riesgos">
              Detalles de UI-002
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
