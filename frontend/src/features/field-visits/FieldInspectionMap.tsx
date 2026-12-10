import { useMemo, useRef, useState } from 'react';
import { CalendarPlus, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTheme } from '@/app/providers/ThemeContext';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import {
  getOperationalPropertiesGeoJSON,
  type OperationalMapDataResult,
  type OperationalPropertyPointProperties,
} from '@/services/mapService';
import type {
  EstacionLluviaFeatureProperties,
  GeoJsonFeatureCollection,
  GeoJsonPoint,
  MapViewDimension,
  SelectedMapEntity,
  TerritorialLayerId,
} from '@/types/contracts';
import type { FieldPendingItem, FieldVisitDTO } from './types';

type MapFilterMode = 'todos' | 'pendientes' | 'programadas' | 'realizadas' | 'urgentes';

const EMPTY_STATIONS: GeoJsonFeatureCollection<
  GeoJsonPoint,
  EstacionLluviaFeatureProperties
> = {
  type: 'FeatureCollection',
  features: [],
};

const PRIORITY_COLORS: Record<string, string> = {
  urgente: '#dc2626',
  alta: '#ea580c',
  media: '#ca8a04',
  baja: '#16a34a',
};

const VISIT_STATUS_COLORS: Record<string, string> = {
  pendiente: '#94a3b8',
  programada: '#0284c7',
  pendiente_revision: '#f59e0b',
  realizada: '#16a34a',
  revisada: '#0f766e',
  cancelada: '#64748b',
};

interface FieldInspectionMapProps {
  mapData: OperationalMapDataResult | null;
  inboxItems: FieldPendingItem[];
  visitsHistory: FieldVisitDTO[];
  onOpenSchedule: (item: FieldPendingItem) => void;
  onOpenFieldForm: (visitId: string, item?: FieldPendingItem) => void;
}

export function FieldInspectionMap({
  mapData,
  inboxItems,
  visitsHistory,
  onOpenSchedule,
  onOpenFieldForm,
}: FieldInspectionMapProps) {
  const { resolvedTheme } = useTheme();
  const mapRef = useRef<MapCanvasHandle | null>(null);
  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [colorMode, setColorMode] = useState<'prioridad' | 'estado'>('prioridad');
  const [filterMode, setFilterMode] = useState<MapFilterMode>('todos');
  const [selectedEntity, setSelectedEntity] = useState<SelectedMapEntity>(null);

  const visitByProperty = useMemo(() => {
    const map: Record<string, FieldVisitDTO> = {};
    for (const v of visitsHistory) {
      if (!map[v.property_id]) map[v.property_id] = v;
    }
    return map;
  }, [visitsHistory]);

  const itemByProperty = useMemo(() => {
    const map: Record<string, FieldPendingItem> = {};
    for (const item of inboxItems) map[item.id_inmueble] = item;
    return map;
  }, [inboxItems]);

  const decoratedProperties = useMemo<
    GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> | null
  >(() => {
    if (!mapData) return null;
    const basePoints = getOperationalPropertiesGeoJSON(
      mapData.records,
      (record) =>
        PRIORITY_COLORS[record.inmueble.calidad.prioridad_inspeccion ?? 'baja'] ?? '#64748b',
    );
    const features = basePoints.features
      .filter((feature) => {
        const pid = feature.properties.id_inmueble;
        const visit = visitByProperty[pid];
        const status = visit?.status ?? 'pendiente';
        const prio = feature.properties.prioridad_inspeccion ?? 'baja';

        if (filterMode === 'urgentes') return prio === 'urgente';
        if (filterMode === 'pendientes') return status === 'pendiente' || status === 'cancelada';
        if (filterMode === 'programadas') return status === 'programada';
        if (filterMode === 'realizadas') {
          return (
            status === 'realizada' || status === 'pendiente_revision' || status === 'revisada'
          );
        }
        return true;
      })
      .map((feature) => {
        const pid = feature.properties.id_inmueble;
        const visit = visitByProperty[pid];
        const status = visit?.status ?? 'pendiente';
        const prio = feature.properties.prioridad_inspeccion ?? 'baja';
        const color =
          colorMode === 'estado'
            ? VISIT_STATUS_COLORS[status] ?? '#94a3b8'
            : PRIORITY_COLORS[prio] ?? '#64748b';
        return {
          ...feature,
          properties: {
            ...feature.properties,
            color_hex: color,
          },
        };
      });

    return {
      ...basePoints,
      features,
    };
  }, [mapData, visitByProperty, filterMode, colorMode]);

  const layers: Record<TerritorialLayerId, boolean> = {
    zonas_amenaza: true,
    inmuebles: true,
    cauces: true,
    inundaciones: true,
    deslizamientos: true,
    incendios: true,
    estaciones_lluvia: false,
    vulnerabilidad_social: false,
    calidad_informacion: false,
    inspecciones_pendientes: false,
    intervenciones_preventivas: false,
  };

  const selectedPropertyId =
    selectedEntity?.kind === 'inmueble' ? selectedEntity.id : null;
  const selectedItem = selectedPropertyId ? itemByProperty[selectedPropertyId] : null;
  const selectedVisit = selectedPropertyId ? visitByProperty[selectedPropertyId] : null;

  if (!mapData || !decoratedProperties) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Cargando mapa operativo de inspecciones desde FastAPI…
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
              Mapa de inspecciones territoriales
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Reutiliza MapCanvas 2D/3D (con respaldo 2D automático). Selecciona cualquier inmueble
              para abrir su programación o ficha de campo ({decoratedProperties.features.length}{' '}
              visibles).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setColorMode('prioridad')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  colorMode === 'prioridad'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                Por prioridad
              </button>
              <button
                type="button"
                onClick={() => setColorMode('estado')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  colorMode === 'estado'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                Por estado de visita
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              {(['2d', '3d'] as MapViewDimension[]).map((dim) => (
                <button
                  key={dim}
                  type="button"
                  onClick={() => setDimension(dim)}
                  className={`rounded-md px-2.5 py-1 font-medium uppercase ${
                    dimension === dim
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {dim}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filtros rápidos de mapa */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'urgentes', label: 'Prioridad urgente' },
              { id: 'pendientes', label: 'Pendientes' },
              { id: 'programadas', label: 'Programadas' },
              { id: 'realizadas', label: 'Realizadas / revisión' },
            ] as Array<{ id: MapFilterMode; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`rounded-full border px-3 py-1 font-medium ${
                filterMode === f.id
                  ? 'border-primary bg-primary/15 text-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-secondary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="relative h-[460px] w-full overflow-hidden rounded-xl border border-border">
          <MapCanvas
            ref={mapRef}
            role="funcionario"
            isDark={resolvedTheme === 'dark'}
            basemap="local"
            dimension={dimension}
            vizMode="riesgo"
            layers={layers}
            zones={mapData.zonesGeoJSON}
            propertiesGeoJSON={decoratedProperties}
            cauces={mapData.caucesGeoJSON}
            estaciones={EMPTY_STATIONS}
            selectedEntity={selectedEntity}
            onSelectEntity={setSelectedEntity}
          />
        </div>

        {/* Leyenda clara */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px]">
          {colorMode === 'prioridad' ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-foreground">Prioridad:</span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" /> Urgente
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ea580c]" /> Alta
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ca8a04]" /> Media
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#16a34a]" /> Baja
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-foreground">Estado visita:</span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#94a3b8]" /> Pendiente
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" /> Programada
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" /> Pendiente revisión
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#16a34a]" /> Realizada
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0f766e]" /> Revisada
              </span>
            </div>
          )}
          <span className="text-muted-foreground">
            {selectedPropertyId ? `Seleccionado: ${selectedPropertyId}` : 'Haz clic en un inmueble'}
          </span>
        </div>

        {/* Barra de acción rápida para inmueble seleccionado */}
        {selectedPropertyId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-petrol-300 bg-accent/40 p-3.5 text-xs dark:border-petrol-700">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge variant="petrol">{selectedPropertyId}</Badge>
                {selectedVisit ? (
                  <Badge variant="info">{selectedVisit.status}</Badge>
                ) : (
                  <Badge variant="outline">Sin visita registrada</Badge>
                )}
              </div>
              <p className="text-muted-foreground">
                {selectedItem
                  ? `${selectedItem.barrio} · ${selectedItem.motivo_inspeccion}`
                  : 'Inmueble seleccionado en mapa de inspecciones.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedItem ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenSchedule(selectedItem)}
                  className="gap-1.5"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  {selectedVisit ? 'Gestionar agenda' : 'Programar inspección'}
                </Button>
              ) : null}
              {selectedVisit ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenFieldForm(selectedVisit.id, selectedItem ?? undefined)}
                >
                  Abrir ficha de campo
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
