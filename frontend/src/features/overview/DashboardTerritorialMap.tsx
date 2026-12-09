import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Box,
  Info,
  Map as MapIcon,
  RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/app/providers/ThemeContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import {
  getCaucesGeoJSON,
  getEstacionesLluviaGeoJSON,
  getOperationalPropertiesGeoJSON,
  getOperationalPropertyRecords,
  getOperationalZonesGeoJSON,
  getPublicZonesGeoJSON,
  getZoneFeatureById,
} from '@/services/mapService';
import type {
  MapViewDimension,
  SelectedMapEntity,
} from '@/types/contracts';
import type { HazardType, UserRole } from '@/types/domain';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  NIVEL_AMENAZA_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { getPolygonCentroid } from '@/utils/mapGeometry';

interface DashboardTerritorialMapProps {
  hazard: HazardType;
  role: UserRole;
  selectedPlanZoneId: string | null;
}

const COMPACT_LEGEND = ['critico', 'alto', 'moderado', 'bajo', 'no_evaluable'] as const;

export function DashboardTerritorialMap({
  hazard,
  role,
  selectedPlanZoneId,
}: DashboardTerritorialMapProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const mapRef = useRef<MapCanvasHandle>(null);

  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [mapReady, setMapReady] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<SelectedMapEntity>(null);
  const layers = useMemo(() => createInitialLayerVisibility(), []);

  const zonesGeoJSON = useMemo(
    () =>
      role === 'publico'
        ? getPublicZonesGeoJSON({ hazard })
        : getOperationalZonesGeoJSON({ hazard }),
    [role, hazard],
  );

  const propertiesGeoJSON = useMemo(() => {
    if (role !== 'funcionario') return null;
    const records = getOperationalPropertyRecords({ hazard, riskFilter: 'all' });
    return getOperationalPropertiesGeoJSON(records, (record) => {
      const displayState = resolveDisplayRiskState(
        record.evaluacion.estado_evaluacion,
        record.evaluacion.nivel,
      );
      return DISPLAY_RISK_META[displayState].colorHex;
    });
  }, [role, hazard]);

  const caucesGeoJSON = useMemo(() => getCaucesGeoJSON(), []);
  const estacionesGeoJSON = useMemo(() => getEstacionesLluviaGeoJSON(), []);

  const handleSelectEntity = useCallback(
    (entity: SelectedMapEntity) => {
      setSelectedEntity(entity);
      if (entity?.kind === 'zona') {
        const feature = getZoneFeatureById(entity.id);
        if (feature) {
          const [lon, lat] = getPolygonCentroid(feature.geometry.coordinates);
          mapRef.current?.flyTo(lon, lat, 13.3, dimension === '3d' ? 42 : 0);
        }
      }
    },
    [dimension],
  );

  const selectedZoneDetails = useMemo(() => {
    if (selectedEntity?.kind !== 'zona') return null;
    return getZoneFeatureById(selectedEntity.id) ?? null;
  }, [selectedEntity]);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="border-b border-border/80 pb-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <MapIcon
                className="h-4 w-4 text-primary dark:text-petrol-300"
                aria-hidden="true"
              />
              <CardTitle>Mapa territorial operativo (MapLibre 2D/3D)</CardTitle>
              <Badge variant="petrol">
                {role === 'publico'
                  ? 'Solo polígonos de zona'
                  : 'Zonas + inmuebles demo UI-002'}
              </Badge>
            </div>
            <CardDescription>
              Reutiliza el visor cartográfico oficial sin duplicar motor. Selecciona una
              zona en el mapa para inspeccionar su amenaza o abre el explorador completo.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {role === 'funcionario' ? (
              <div
                role="group"
                aria-label="Dimensión del mapa"
                className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={dimension === '2d'}
                  onClick={() => setDimension('2d')}
                  className={cn(
                    'rounded px-2 py-1 text-xs font-medium transition-colors',
                    dimension === '2d'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  2D
                </button>
                <button
                  type="button"
                  disabled={!mapReady}
                  aria-pressed={dimension === '3d'}
                  onClick={() => setDimension('3d')}
                  title={
                    mapReady
                      ? 'Activar perspectiva 3D'
                      : 'Vista 3D disponible cuando WebGL esté activo'
                  }
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                    dimension === '3d'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Box className="h-3 w-3" aria-hidden="true" />
                  3D
                </button>
              </div>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={() => {
                setSelectedEntity(null);
                mapRef.current?.resetView();
              }}
              aria-label="Restablecer vista del mapa territorial"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer
            </Button>

            <Link
              to={dimension === '3d' ? '/mapa-riesgos?view=3d' : '/mapa-riesgos'}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Mapa completo
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        {selectedPlanZoneId ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant="outline" className="text-[11px]">
              Filtro PLAN-001 activo: {selectedPlanZoneId}
            </Badge>
          </div>
        ) : null}

        {/* Contenedor del mapa reutilizando MapCanvas (con Fallback 2D automático si WebGL no está disponible) */}
        <div className="relative h-[360px] w-full overflow-hidden rounded-lg border border-border bg-background sm:h-[400px]">
          {!mapReady ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 z-20 rounded-md border border-border bg-card/90 px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-xs"
            >
              Inicializando lienzo cartográfico...
            </div>
          ) : null}

          <MapCanvas
            ref={mapRef}
            role={role}
            isDark={isDark}
            basemap="local"
            dimension={role === 'publico' ? '2d' : dimension}
            vizMode="riesgo"
            layers={layers}
            zones={zonesGeoJSON}
            propertiesGeoJSON={propertiesGeoJSON}
            cauces={caucesGeoJSON}
            estaciones={estacionesGeoJSON}
            selectedEntity={selectedEntity}
            onSelectEntity={handleSelectEntity}
            onMapReadyChange={setMapReady}
          />

          {selectedZoneDetails ? (
            <div
              role="region"
              aria-label={`Detalle de zona ${selectedZoneDetails.properties.id_zona}`}
              className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card/95 p-3 shadow-md sm:right-auto sm:max-w-md"
            >
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  {selectedZoneDetails.properties.nombre_zona} (
                  {selectedZoneDetails.properties.id_zona})
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {AMENAZA_CONTRACT_META[selectedZoneDetails.properties.tipo_amenaza].label}{' '}
                  · {NIVEL_AMENAZA_META[selectedZoneDetails.properties.nivel_amenaza].label} ·{' '}
                  {selectedZoneDetails.properties.localidad}
                </p>
              </div>
              <Link
                to={`/mapa-riesgos?focus=${selectedZoneDetails.properties.id_zona}`}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] font-medium text-primary-foreground hover:brightness-110"
              >
                Inspeccionar
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </div>

        {/* Leyenda compacta accesible */}
        <div
          className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2.5"
          aria-label="Leyenda de niveles de riesgo"
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Niveles de riesgo:
          </span>
          {COMPACT_LEGEND.map((key) => {
            const meta = DISPLAY_RISK_META[key];
            const Icon = meta.icon;
            return (
              <span
                key={key}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                  meta.badgeClasses,
                )}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {meta.label}
              </span>
            );
          })}
        </div>

        {/* Distinción cartografía real vs capas sintéticas */}
        <p className="flex items-start gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-foreground">
              Referencia cartográfica vs. datos sintéticos:
            </strong>{' '}
            el lienzo base y la envolvente de Barranquilla son referencia espacial, mientras
            que polígonos, cauces y puntos pertenecen al lote sintético de demostración.
            {role === 'publico'
              ? ' En consulta pública nunca se cargan puntos individuales de inmuebles.'
              : ''}
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
