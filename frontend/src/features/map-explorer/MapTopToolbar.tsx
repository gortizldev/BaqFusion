import { useState } from 'react';
import { Building2, Layers, MapPin, Search, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import type { MapSearchResult, RiskFilterLevel } from '@/types/contracts';
import type { HazardType, UserRole } from '@/types/domain';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';

interface MapTopToolbarProps {
  role: UserRole;
  selectedHazard: HazardType;
  onHazardChange: (hazard: HazardType) => void;
  riskFilter: RiskFilterLevel;
  onRiskFilterChange: (risk: RiskFilterLevel) => void;
  localidad?: string;
  onLocalidadChange?: (loc: string) => void;
  availableLocalidades?: string[];
  barrio?: string;
  onBarrioChange?: (barrio: string) => void;
  availableBarrios?: string[];
  zoneId?: string;
  onZoneIdChange?: (zoneId: string) => void;
  availableZones?: Array<{ id_zona: string; nombre_zona: string }>;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchResults: MapSearchResult[];
  onSelectSearchResult: (result: MapSearchResult) => void;
  visibleZonesCount: number;
  visiblePropertiesCount: number | null;
  pendingCount: number | null;
  loading?: boolean;
}

export function MapTopToolbar({
  role,
  selectedHazard,
  onHazardChange,
  riskFilter,
  onRiskFilterChange,
  localidad = '',
  onLocalidadChange,
  availableLocalidades = [],
  barrio = '',
  onBarrioChange,
  availableBarrios = [],
  zoneId = '',
  onZoneIdChange,
  availableZones = [],
  searchQuery,
  onSearchQueryChange,
  searchResults,
  onSelectSearchResult,
  visibleZonesCount,
  visiblePropertiesCount,
  pendingCount,
  loading = false,
}: MapTopToolbarProps) {
  const [searchFocused, setSearchFocused] = useState(false);

  const showDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <div className="z-20 border-b border-border bg-card/95 px-3 py-2.5 backdrop-blur-xs sm:px-4">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
        {/* Buscador y filtros */}
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:max-w-[240px]">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => {
                // Breve pausa para permitir clic en resultados
                window.setTimeout(() => setSearchFocused(false), 160);
              }}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={
                role === 'funcionario'
                  ? 'Buscar inmueble (INM-0001), zona o barrio...'
                  : 'Buscar zona o localidad...'
              }
              aria-label="Buscador territorial"
              className="h-9 pl-8 pr-8 text-xs sm:text-sm"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Limpiar búsqueda territorial"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}

            {showDropdown ? (
              <div
                role="listbox"
                aria-label="Resultados de búsqueda territorial"
                className="absolute left-0 right-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
              >
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    Sin coincidencias para "{searchQuery}".
                  </p>
                ) : (
                  searchResults.map((result, idx) => (
                    <button
                      key={`${result.kind}-${result.id}-${idx}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectSearchResult(result);
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-accent"
                    >
                      {result.kind === 'inmueble' ? (
                        <Building2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : result.kind === 'barrio' ? (
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <Layers
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">
                          {result.label}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {result.subtitle} ·{' '}
                          {AMENAZA_CONTRACT_META[result.amenaza].shortLabel}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          {/* Filtro por amenaza */}
          <select
            aria-label="Filtrar por amenaza"
            value={selectedHazard}
            onChange={(e) => onHazardChange(e.target.value as HazardType)}
            className="h-9 max-w-[185px] rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">Todas las amenazas</option>
            <option value="flood">Inundación por desbordamiento</option>
            <option value="landslide">Deslizamiento</option>
            <option value="wildfire">Incendio cobertura vegetal</option>
          </select>

          {/* Filtro por localidad */}
          {onLocalidadChange && availableLocalidades.length > 0 ? (
            <select
              aria-label="Filtrar por localidad"
              value={localidad}
              onChange={(e) => onLocalidadChange(e.target.value)}
              className="h-9 max-w-[165px] rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las localidades</option>
              {availableLocalidades.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          ) : null}

          {/* Filtro por zona */}
          {onZoneIdChange && availableZones.length > 0 ? (
            <select
              aria-label="Filtrar por zona"
              value={zoneId}
              onChange={(e) => onZoneIdChange(e.target.value)}
              className="h-9 max-w-[175px] rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las zonas</option>
              {availableZones.map((z) => (
                <option key={z.id_zona} value={z.id_zona}>
                  {z.id_zona} · {z.nombre_zona}
                </option>
              ))}
            </select>
          ) : null}

          {/* Filtro por barrio (solo vista operativa) */}
          {role === 'funcionario' && onBarrioChange && availableBarrios.length > 0 ? (
            <select
              aria-label="Filtrar por barrio"
              value={barrio}
              onChange={(e) => onBarrioChange(e.target.value)}
              className="h-9 max-w-[165px] rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todos los barrios</option>
              {availableBarrios.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          ) : null}

          {/* Filtro por nivel de riesgo (solo en vista operativa) */}
          {role === 'funcionario' ? (
            <select
              aria-label="Filtrar por nivel de riesgo"
              value={riskFilter}
              onChange={(e) => onRiskFilterChange(e.target.value as RiskFilterLevel)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todos los niveles</option>
              <option value="critico">Riesgo Crítico</option>
              <option value="alto">Riesgo Alto</option>
              <option value="moderado">Riesgo Moderado</option>
              <option value="bajo">Riesgo Bajo</option>
              <option value="pendiente">Pendiente</option>
              <option value="no_evaluable">No evaluable</option>
            </select>
          ) : null}
        </div>

        {/* Indicadores compactos */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {loading ? (
            <Badge variant="outline" className="tabular-nums">
              Actualizando FastAPI…
            </Badge>
          ) : null}

          <Badge variant="petrol" className="tabular-nums">
            {visibleZonesCount} zonas
          </Badge>

          {role === 'funcionario' && visiblePropertiesCount !== null ? (
            <>
              <Badge variant="neutral" className="tabular-nums">
                {formatNumber(visiblePropertiesCount)} inmuebles
              </Badge>
              {pendingCount !== null && pendingCount > 0 ? (
                <Badge variant="pending" className="tabular-nums">
                  {pendingCount} sin evaluación
                </Badge>
              ) : null}
            </>
          ) : (
            <Badge variant="info">Vista pública agregada · sin puntos</Badge>
          )}

          <Badge variant="info" className="inline-flex">
            FastAPI en vivo · Muestra sintética
          </Badge>
          <span className="sr-only">
            Las ubicaciones sintéticas no representan inmuebles ni amenazas reales de Barranquilla.
          </span>
        </div>
      </div>
    </div>
  );
}
