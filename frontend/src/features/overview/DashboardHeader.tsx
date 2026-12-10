import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Command,
  FilterX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { HazardSelector } from '@/components/hazards/HazardSelector';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  DashboardConnectionStatus,
  DashboardFilters,
  PriorityZoneSnapshot,
} from '@/types/dashboard';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { HAZARD_META } from '@/utils/riskMeta';

const UI_STATE_OPTIONS: Array<{ id: UiPreviewState; label: string }> = [
  { id: 'ready', label: 'Vista activa' },
  { id: 'loading', label: 'Cargando' },
  { id: 'error', label: 'Error' },
  { id: 'empty', label: 'Sin datos' },
];

interface DashboardHeaderProps {
  role: UserRole;
  fechaCorte: string;
  versionModelo: string;
  isSynthetic: boolean;
  connectionStatus: DashboardConnectionStatus;
  connectionLabel: string;
  filters: DashboardFilters;
  zonesCatalog: PriorityZoneSnapshot[];
  availableLocalidades: string[];
  localidadFilterAvailable: boolean;
  hasActiveFilters: boolean;
  uiPreviewState: UiPreviewState;
  onUiPreviewStateChange: (state: UiPreviewState) => void;
  onHazardChange: (hazard: HazardType) => void;
  onLocalidadChange: (localidad: string | null) => void;
  onZoneChange: (zoneId: string | null) => void;
  onResetFilters: () => void;
}

export function DashboardHeader({
  role,
  fechaCorte,
  versionModelo,
  isSynthetic,
  connectionStatus,
  connectionLabel,
  filters,
  zonesCatalog,
  availableLocalidades,
  localidadFilterAvailable,
  hasActiveFilters,
  uiPreviewState,
  onUiPreviewStateChange,
  onHazardChange,
  onLocalidadChange,
  onZoneChange,
  onResetFilters,
}: DashboardHeaderProps) {
  const hazardMeta = HAZARD_META[filters.hazard];

  return (
    <section
      aria-labelledby="panorama-heading"
      className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="max-w-3xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Centro de Inteligencia Territorial
            </span>
            <Badge variant="petrol">
              <CalendarClock className="h-3 w-3" aria-hidden="true" />
              Corte: {fechaCorte}
            </Badge>
            {isSynthetic ? (
              <Badge variant="outline">Datos sintéticos · muestra validada</Badge>
            ) : null}
            <Badge
              variant={connectionStatus === 'connected' ? 'info' : 'pending'}
              title={connectionLabel}
            >
              {connectionStatus === 'connected' ? (
                <Wifi className="h-3 w-3" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              )}
              {connectionLabel}
            </Badge>
          </div>

          <h2
            id="panorama-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Panorama territorial
          </h2>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Resumen operativo para identificar exposición de inmuebles y personas,
            distribución de riesgo explicable (RISK-001 v{versionModelo}), prioridades
            zonales (PLAN-001) e inspecciones urgentes en{' '}
            <span className="font-medium text-foreground">
              {role === 'publico' ? 'consulta pública agregada' : 'modo funcionario'}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-col items-start gap-2.5 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/mapa-riesgos"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Abrir mapa 2D/3D
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }),
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Abrir paleta de comandos y búsqueda rápida"
            >
              <Command className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Buscar</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div
            role="group"
            aria-label="Simulación de estados de interfaz"
            className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 sm:flex-nowrap"
          >
            <span className="whitespace-nowrap px-2 text-[11px] font-medium text-muted-foreground">
              Estado UI:
            </span>
            {UI_STATE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={uiPreviewState === option.id}
                onClick={() => onUiPreviewStateChange(option.id)}
                className={cn(
                  'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  uiPreviewState === option.id
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filtros operativos alineados a ARCH-001 (amenaza, localidad, id_zona) */}
      <div className="mt-5 space-y-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Filtro de amenaza activo:{' '}
            <strong className="font-semibold text-foreground">{hazardMeta.label}</strong>
          </span>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-7 gap-1.5 px-2 text-xs"
            >
              <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer filtros
            </Button>
          ) : null}
        </div>

        <HazardSelector value={filters.hazard} onChange={onHazardChange} compact />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label
              htmlFor="dashboard-filter-localidad"
              className="block text-xs font-medium text-foreground"
            >
              Localidad
            </label>
            <select
              id="dashboard-filter-localidad"
              value={filters.localidad ?? ''}
              disabled={!localidadFilterAvailable}
              onChange={(e) => onLocalidadChange(e.target.value || null)}
              aria-describedby="dashboard-filter-localidad-hint"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-65"
            >
              <option value="">
                {localidadFilterAvailable
                  ? 'Todas las localidades'
                  : 'No publicada en snapshot actual'}
              </option>
              {availableLocalidades.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <p
              id="dashboard-filter-localidad-hint"
              className="text-[11px] text-muted-foreground"
            >
              {localidadFilterAvailable
                ? 'Segmentación territorial provista por GET /api/v1/zonas.'
                : 'La desagregación por localidad se habilitará al conectar API-001.'}
            </p>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="dashboard-filter-zona"
              className="block text-xs font-medium text-foreground"
            >
              Zona de amenaza (PLAN-001)
            </label>
            <select
              id="dashboard-filter-zona"
              value={filters.zoneId ?? ''}
              onChange={(e) => onZoneChange(e.target.value || null)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">
                Todas las zonas ({zonesCatalog.length})
              </option>
              {zonesCatalog.map((zone) => {
                const amenazaLabel = AMENAZA_CONTRACT_META[zone.tipo_amenaza].shortLabel;
                return (
                  <option key={zone.id_zona} value={zone.id_zona}>
                    #{zone.orden} · {zone.id_zona} ({amenazaLabel})
                  </option>
                );
              })}
            </select>
            <p className="text-[11px] text-muted-foreground">
              Ordenadas según criterio preventivo PLAN-001 (1 a 14).
            </p>
          </div>

          <div className="flex flex-col justify-center rounded-lg border border-border/80 bg-background px-3 py-2 text-xs">
            <span className="font-medium text-foreground">
              Contratos preparados (ARCH-001)
            </span>
            <span className="mt-0.5 text-[11px] text-muted-foreground">
              {role === 'publico'
                ? 'GET /api/v1/public/indicadores · /public/zonas'
                : 'GET /api/v1/indicadores · /zonas · /riesgos'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
