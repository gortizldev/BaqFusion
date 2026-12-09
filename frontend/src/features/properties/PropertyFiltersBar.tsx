import { ArrowUpDown, FilterX, Info, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type {
  AmenazaCodigo,
  EstadoEvaluacionDTO,
  NivelRiesgoDTO,
  PrioridadNivel,
} from '@/types/contracts';
import type {
  PropertyFilters,
  PropertyQualityFilter,
  PropertySortField,
} from '@/types/properties';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';

interface PropertyFiltersBarProps {
  searchInput: string;
  filters: PropertyFilters;
  totalRows: number;
  hasActiveFilters: boolean;
  clientOnlyFiltersActive: string[];
  filterOptions: {
    localidades: string[];
    barrios: string[];
    zonas: string[];
  };
  onSearchChange: (value: string) => void;
  onUpdateFilter: <K extends keyof PropertyFilters>(
    key: K,
    value: PropertyFilters[K],
  ) => void;
  onResetFilters: () => void;
}

export function PropertyFiltersBar({
  searchInput,
  filters,
  totalRows,
  hasActiveFilters,
  clientOnlyFiltersActive,
  filterOptions,
  onSearchChange,
  onUpdateFilter,
  onResetFilters,
}: PropertyFiltersBarProps) {
  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];

  if (filters.search.trim()) {
    activeChips.push({
      key: 'search',
      label: `Búsqueda: "${filters.search.trim()}"`,
      onClear: () => onSearchChange(''),
    });
  }
  if (filters.amenaza !== 'all') {
    activeChips.push({
      key: 'amenaza',
      label: `Amenaza: ${AMENAZA_CONTRACT_META[filters.amenaza].shortLabel}`,
      onClear: () => onUpdateFilter('amenaza', 'all'),
    });
  }
  if (filters.localidad) {
    activeChips.push({
      key: 'localidad',
      label: `Localidad: ${filters.localidad}`,
      onClear: () => onUpdateFilter('localidad', ''),
    });
  }
  if (filters.barrio) {
    activeChips.push({
      key: 'barrio',
      label: `Barrio: ${filters.barrio}`,
      onClear: () => onUpdateFilter('barrio', ''),
    });
  }
  if (filters.id_zona) {
    activeChips.push({
      key: 'zona',
      label: `Zona: ${filters.id_zona}`,
      onClear: () => onUpdateFilter('id_zona', ''),
    });
  }
  if (filters.nivel !== 'all') {
    activeChips.push({
      key: 'nivel',
      label: `Nivel: ${filters.nivel}`,
      onClear: () => onUpdateFilter('nivel', 'all'),
    });
  }
  if (filters.estado_evaluacion !== 'all') {
    activeChips.push({
      key: 'estado',
      label: `Estado eval.: ${filters.estado_evaluacion}`,
      onClear: () => onUpdateFilter('estado_evaluacion', 'all'),
    });
  }
  if (filters.prioridad_inspeccion !== 'all') {
    activeChips.push({
      key: 'inspeccion',
      label: `Inspección: ${filters.prioridad_inspeccion}`,
      onClear: () => onUpdateFilter('prioridad_inspeccion', 'all'),
    });
  }
  if (filters.calidad !== 'all') {
    activeChips.push({
      key: 'calidad',
      label: `Calidad: ${filters.calidad}`,
      onClear: () => onUpdateFilter('calidad', 'all'),
    });
  }
  if (filters.soloRecientes) {
    activeChips.push({
      key: 'recientes',
      label: 'Solo construcciones recientes',
      onClear: () => onUpdateFilter('soloRecientes', false),
    });
  }

  return (
    <Card>
      <CardContent className="space-y-4 py-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1 lg:col-span-2">
            <label
              htmlFor="property-search-input"
              className="block text-xs font-medium text-foreground"
            >
              Buscar inmueble, barrio o zona
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="property-search-input"
                type="search"
                role="searchbox"
                value={searchInput}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Ej. INM-0001, Las Brisas, ZONA-01..."
                className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-amenaza"
              className="block text-xs font-medium text-foreground"
            >
              Amenaza (contrato)
            </label>
            <select
              id="property-filter-amenaza"
              value={filters.amenaza}
              onChange={(e) =>
                onUpdateFilter('amenaza', e.target.value as AmenazaCodigo | 'all')
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todas las amenazas</option>
              <option value="inundacion">Inundaciones</option>
              <option value="deslizamiento">Deslizamientos</option>
              <option value="incendio_forestal">Incendios vegetales</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-nivel"
              className="block text-xs font-medium text-foreground"
            >
              Nivel de riesgo (contrato)
            </label>
            <select
              id="property-filter-nivel"
              value={filters.nivel}
              onChange={(e) =>
                onUpdateFilter('nivel', e.target.value as NivelRiesgoDTO | 'all')
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todos los niveles</option>
              <option value="critico">Crítico</option>
              <option value="alto">Alto</option>
              <option value="moderado">Moderado</option>
              <option value="bajo">Bajo</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          <div className="space-y-1">
            <label
              htmlFor="property-filter-localidad"
              className="block text-xs font-medium text-foreground"
            >
              Localidad
            </label>
            <select
              id="property-filter-localidad"
              value={filters.localidad}
              onChange={(e) => onUpdateFilter('localidad', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas</option>
              {filterOptions.localidades.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-barrio"
              className="block text-xs font-medium text-foreground"
            >
              Barrio
            </label>
            <select
              id="property-filter-barrio"
              value={filters.barrio}
              onChange={(e) => onUpdateFilter('barrio', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todos</option>
              {filterOptions.barrios.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-zona"
              className="block text-xs font-medium text-foreground"
            >
              Zona declarada
            </label>
            <select
              id="property-filter-zona"
              value={filters.id_zona}
              onChange={(e) => onUpdateFilter('id_zona', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas</option>
              {filterOptions.zonas.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-estado"
              className="block text-xs font-medium text-foreground"
            >
              Estado evaluación
            </label>
            <select
              id="property-filter-estado"
              value={filters.estado_evaluacion}
              onChange={(e) =>
                onUpdateFilter(
                  'estado_evaluacion',
                  e.target.value as EstadoEvaluacionDTO | 'all',
                )
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todos</option>
              <option value="evaluable">Evaluable</option>
              <option value="no_evaluable">No evaluable</option>
              <option value="pendiente">Pendiente</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-inspeccion"
              className="block text-xs font-medium text-foreground"
            >
              Prioridad inspección
            </label>
            <select
              id="property-filter-inspeccion"
              value={filters.prioridad_inspeccion}
              onChange={(e) =>
                onUpdateFilter(
                  'prioridad_inspeccion',
                  e.target.value as PrioridadNivel | 'all',
                )
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todas</option>
              <option value="urgente">Urgente</option>
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="property-filter-calidad"
              className="block text-xs font-medium text-foreground"
            >
              Calidad información
            </label>
            <select
              id="property-filter-calidad"
              value={filters.calidad}
              onChange={(e) =>
                onUpdateFilter('calidad', e.target.value as PropertyQualityFilter)
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Todas</option>
              <option value="completa">Estructura completa</option>
              <option value="incompleta">Estructura incompleta</option>
              <option value="con_discrepancia">Con discrepancias</option>
            </select>
          </div>
        </div>

        {/* Fila de opciones, ordenamiento y conteo */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={filters.soloRecientes}
                onChange={(e) => onUpdateFilter('soloRecientes', e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Solo construcciones recientes (≥ 2026)
            </label>

            <div className="flex items-center gap-2">
              <label
                htmlFor="property-sort-by"
                className="text-xs font-medium text-muted-foreground"
              >
                Ordenar por:
              </label>
              <select
                id="property-sort-by"
                value={filters.sortBy}
                onChange={(e) =>
                  onUpdateFilter('sortBy', e.target.value as PropertySortField)
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ranking">Ranking contractual (ARCH-001)</option>
                <option value="id_inmueble">Identificador</option>
                <option value="barrio">Barrio</option>
                <option value="personas">Personas registradas</option>
                <option value="inspeccion">Prioridad de inspección</option>
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 px-2 text-xs"
                onClick={() =>
                  onUpdateFilter('sortDir', filters.sortDir === 'asc' ? 'desc' : 'asc')
                }
                aria-label={`Cambiar orden (${filters.sortDir === 'asc' ? 'ascendente' : 'descendente'})`}
              >
                <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                {filters.sortDir === 'asc' ? 'Asc' : 'Desc'}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums text-xs font-semibold text-foreground">
              {totalRows} {totalRows === 1 ? 'evaluación encontrada' : 'evaluaciones encontradas'}
            </span>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
                className="h-8 gap-1 px-2.5 text-xs"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                Restablecer filtros
              </Button>
            ) : null}
          </div>
        </div>

        {/* Chips de filtros activos */}
        {activeChips.length > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label="Filtros activos"
          >
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary/80"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}

        {clientOnlyFiltersActive.length > 0 ? (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Info className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Refinamiento en cliente ({clientOnlyFiltersActive.join(', ')}):
              OpenAPI v1.0.0 admite en servidor{' '}
              <code className="font-mono">
                amenaza, localidad, id_zona, barrio, nivel, estado_evaluacion
              </code>
              .
            </span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
