import { useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  Info,
  Layers,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  TERRITORIAL_LAYERS,
  VISUALIZATION_MODES,
} from '@/features/map-explorer/layersConfig';
import type {
  BasemapStyleId,
  MapViewDimension,
  MapVisualizationMode,
  TerritorialLayerId,
} from '@/types/contracts';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';
import {
  DISPLAY_RISK_META,
  DISPLAY_RISK_ORDER,
  NIVEL_AMENAZA_META,
} from '@/utils/contractMeta';

interface MapFloatingControlsProps {
  role: UserRole;
  dimension: MapViewDimension;
  onDimensionChange: (dim: MapViewDimension) => void;
  vizMode: MapVisualizationMode;
  onVizModeChange: (mode: MapVisualizationMode) => void;
  layers: Record<TerritorialLayerId, boolean>;
  onToggleLayer: (id: TerritorialLayerId) => void;
  basemap: BasemapStyleId;
  onBasemapChange: (basemap: BasemapStyleId) => void;
  basemapUnavailable: boolean;
  mapTone: 'auto' | 'claro' | 'oscuro';
  onMapToneChange: (tone: 'auto' | 'claro' | 'oscuro') => void;
  mapReady: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onResetNorth: () => void;
  onResetCamera: () => void;
  hasDetailPanelOpen: boolean;
}

export function MapFloatingControls({
  role,
  dimension,
  onDimensionChange,
  vizMode,
  onVizModeChange,
  layers,
  onToggleLayer,
  basemap,
  onBasemapChange,
  basemapUnavailable,
  mapTone,
  onMapToneChange,
  mapReady,
  onZoomIn,
  onZoomOut,
  onRotateLeft,
  onRotateRight,
  onResetNorth,
  onResetCamera,
  hasDetailPanelOpen,
}: MapFloatingControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  const availableModes = VISUALIZATION_MODES.filter((m) =>
    m.allowedRoles.includes(role),
  );
  const availableLayers = TERRITORIAL_LAYERS.filter((l) =>
    l.allowedRoles.includes(role),
  );

  return (
    <>
      {/* Fila superior flotante: modos a la izquierda, 2D/3D y cámara a la derecha */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2 transition-[right] duration-200',
          hasDetailPanelOpen && 'lg:right-[426px]',
        )}
      >
        {/* Modos de visualización */}
        <div
          role="group"
          aria-label="Modos de visualización territorial"
          className="pointer-events-auto flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-border bg-card/92 p-1 shadow-md backdrop-blur-xs sm:flex-wrap"
        >
          {availableModes.map((mode) => {
            const isActive = vizMode === mode.id;
            const isPending = mode.status === 'pending';

            return (
              <button
                key={mode.id}
                type="button"
                disabled={isPending}
                aria-pressed={isActive}
                title={
                  isPending
                    ? `${mode.description} (Pendiente ${mode.roadmapTask})`
                    : mode.description
                }
                onClick={() => onVizModeChange(mode.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : isPending
                      ? 'cursor-not-allowed text-muted-foreground/65'
                      : 'text-foreground hover:bg-secondary',
                )}
              >
                <span>{mode.label}</span>
                {isPending ? (
                  <span className="rounded bg-secondary px-1 py-0.2 text-[9px] font-semibold text-muted-foreground">
                    {mode.roadmapTask}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Selector 2D/3D y controles de cámara */}
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
        {/* Selector 2D / 3D */}
        <div
          role="group"
          aria-label="Modo de dimensión 2D o 3D"
          className="inline-flex items-center rounded-xl border border-border bg-card/95 p-1 shadow-md backdrop-blur-xs"
        >
          <button
            type="button"
            aria-pressed={dimension === '2d'}
            onClick={() => onDimensionChange('2d')}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
              dimension === '2d'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            2D
          </button>
          <button
            type="button"
            disabled={!mapReady}
            aria-pressed={dimension === '3d'}
            onClick={() => onDimensionChange('3d')}
            title={mapReady ? 'Vista 3D con huellas urbanas del mapa base; puntos de riesgo aparte' : 'La vista 3D requiere que MapLibre/WebGL esté disponible'}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
              !mapReady
                ? 'cursor-not-allowed text-muted-foreground/50'
                : dimension === '3d'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            3D
          </button>
        </div>

        {/* Controles de cámara */}
        <div
          role="group"
          aria-label="Controles de cámara del mapa"
          className="flex flex-col overflow-hidden rounded-xl border border-border bg-card/95 shadow-md backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Acercar mapa"
            title="Acercar"
            className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground hover:bg-secondary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Alejar mapa"
            title="Alejar"
            className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground hover:bg-secondary"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRotateLeft}
            aria-label="Rotar mapa a la izquierda"
            title="Rotar izquierda"
            className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground hover:bg-secondary"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRotateRight}
            aria-label="Rotar mapa a la derecha"
            title="Rotar derecha"
            className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground hover:bg-secondary"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetNorth}
            aria-label="Orientar al norte"
            title="Orientar al norte"
            className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground hover:bg-secondary"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Restablecer vista inicial"
            title="Restablecer cámara"
            className="flex h-8 w-8 items-center justify-center text-[10px] font-bold text-primary hover:bg-secondary"
          >
            1:1
          </button>
        </div>

        </div>
      </div>

      {/* Aviso obligatorio en modo 3D */}
      {dimension === '3d' ? (
        <div
          role="note"
          className="pointer-events-auto absolute left-3 top-16 z-20 max-w-sm rounded-lg border border-primary/30 bg-card/95 px-3 py-1.5 text-[11px] text-foreground shadow-sm backdrop-blur-xs"
        >
          <span className="font-semibold text-primary">Edificios 3D:</span>{' '}
          huellas del mapa base con alturas de calidad variable; no son un levantamiento
          catastral. Los puntos muestran riesgo de demostración y no se asocian a esos edificios.
        </div>
      ) : null}

      {/* Selector de capas y leyenda (abajo izquierda) */}
      <div className="pointer-events-auto absolute bottom-12 left-3 z-20 flex flex-col items-start gap-2">
        <div role="status" className={basemapUnavailable ? undefined : 'sr-only'}>
          {basemapUnavailable ? (
            <p className="max-w-64 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground shadow-md">
              OpenFreeMap no está disponible. Se muestra el mapa local.
            </p>
          ) : null}
        </div>
        {layersOpen ? (
          <div
            role="region"
            aria-label="Selector de capas territoriales"
            className="w-76 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card/96 p-3 shadow-xl backdrop-blur-xs"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground">
                Capas territoriales
              </p>
              <button
                type="button"
                onClick={() => setLayersOpen(false)}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Cerrar
              </button>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {availableLayers.map((layer) => {
                const isPending = layer.status === 'pending';
                const checked = Boolean(layers[layer.id]);

                return (
                  <label
                    key={layer.id}
                    className={cn(
                      'flex items-start gap-2 rounded-lg border border-transparent px-2 py-1.5 text-xs',
                      isPending
                        ? 'cursor-not-allowed opacity-65'
                        : 'cursor-pointer hover:bg-secondary/60',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isPending}
                      onChange={() => onToggleLayer(layer.id)}
                      className="mt-0.5 h-3.5 w-3.5 accent-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-foreground">
                          {layer.label}
                        </span>
                        {isPending ? (
                          <Badge variant="pending" className="text-[9px]">
                            Pendiente · {layer.roadmapTask}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-[11px] leading-snug text-muted-foreground">
                        {layer.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-2.5 border-t border-border pt-2.5">
              <p className="mb-1.5 text-[11px] font-semibold text-foreground">
                Mapa base
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={basemap === 'local'}
                  onClick={() => onBasemapChange('local')}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] font-medium',
                    basemap === 'local'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground',
                  )}
                >
                  Local (sin conexión)
                </button>
                <button
                  type="button"
                  aria-pressed={basemap === 'osm_carto'}
                  onClick={() => onBasemapChange('osm_carto')}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] font-medium',
                    basemap === 'osm_carto'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground',
                  )}
                >
                  OpenFreeMap
                </button>
              </div>
              {basemap === 'osm_carto' ? (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors (ODbL)
                </p>
              ) : null}
              <p className="mb-1.5 mt-2 text-[11px] font-semibold text-foreground">
                Apariencia del mapa
              </p>
              <div role="group" aria-label="Apariencia del mapa" className="grid grid-cols-3 gap-1">
                {(['auto', 'claro', 'oscuro'] as const).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    aria-pressed={mapTone === tone}
                    onClick={() => onMapToneChange(tone)}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] font-medium capitalize',
                      mapTone === tone
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground',
                    )}
                  >
                    {tone === 'auto' ? 'Automático' : tone}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Vista satelital no disponible: no hay una fuente autorizada configurada.
              </p>
            </div>
          </div>
        ) : null}

        {legendOpen ? (
          <div
            role="region"
            aria-label="Leyenda de riesgo y amenaza"
            className="w-76 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur-xs"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                Leyenda territorial
              </p>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Ocultar
              </button>
            </div>

            {role === 'funcionario' ? (
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Nivel de riesgo (inmuebles · 0–100)
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {DISPLAY_RISK_ORDER.map((key) => {
                    const meta = DISPLAY_RISK_META[key];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={key}
                        className="flex items-center gap-1.5 text-[11px] text-foreground"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.colorHex }}
                          aria-hidden="true"
                        />
                        <Icon className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate">{meta.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className={cn('space-y-1', role === 'funcionario' && 'mt-2 border-t border-border pt-2')}>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Nivel de amenaza (polígonos de zona)
              </p>
              <div className="flex flex-wrap gap-2 text-[11px] text-foreground">
                {(['alta', 'media', 'baja'] as const).map((lvl) => (
                  <span key={lvl} className="inline-flex items-center gap-1">
                    <span
                      className="inline-block h-2.5 w-3.5 rounded-xs border border-dashed"
                      style={{
                        backgroundColor: `${NIVEL_AMENAZA_META[lvl].fillHex}35`,
                        borderColor: NIVEL_AMENAZA_META[lvl].strokeHex,
                      }}
                      aria-hidden="true"
                    />
                    {NIVEL_AMENAZA_META[lvl].label.replace('Amenaza ', '')}
                  </span>
                ))}
              </div>
            </div>

            <p className="mt-2 flex items-start gap-1 text-[10px] leading-snug text-muted-foreground">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Amenaza ≠ riesgo. El puntaje (0–100) prioriza prevención; no es probabilidad
                de desastre.
                {dimension === '3d'
                  ? ' En 3D las columnas representan el puntaje de riesgo analítico, nunca altura real de edificios.'
                  : ''}
              </span>
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={layersOpen}
            onClick={() => setLayersOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-xs hover:bg-secondary"
          >
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Capas
          </button>

          <button
            type="button"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-xs hover:bg-secondary"
          >
            <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Leyenda
          </button>
        </div>
      </div>
    </>
  );
}
