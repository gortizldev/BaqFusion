import { FilterX, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { AmenazaCodigo, NivelRiesgoDTO } from '@/types/contracts';
import type {
  PlannerCostFilter,
  PlannerEligibilityFilter,
  PlannerFilters,
  PlannerInspectionPriorityFilter,
} from './types';

interface PlannerFiltersBarProps {
  searchInput: string;
  filters: PlannerFilters;
  filterOptions: {
    localidades: string[];
    barrios: string[];
    zonas: Array<{ id_zona: string; nombre_zona: string; localidad: string; orden: number }>;
    categorias: string[];
    alcances: string[];
  };
  scopedError: string;
  onSearchChange: (value: string) => void;
  onUpdateFilter: <K extends keyof PlannerFilters>(
    key: K,
    value: PlannerFilters[K],
  ) => void;
  onResetFilters: () => void;
}

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function PlannerFiltersBar({
  searchInput,
  filters,
  filterOptions,
  scopedError,
  onSearchChange,
  onUpdateFilter,
  onResetFilters,
}: PlannerFiltersBarProps) {
  const hasFilters =
    searchInput.trim() !== '' ||
    filters.localidad !== '' ||
    filters.barrio !== '' ||
    filters.id_zona !== '' ||
    filters.amenaza !== 'all' ||
    filters.nivelRiesgo !== 'all' ||
    filters.categoria !== '' ||
    filters.alcance !== '' ||
    filters.elegibilidad !== 'all' ||
    filters.prioridad !== 'all' ||
    filters.disponibilidadCosto !== 'all';

  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1 lg:col-span-2">
            <label
              htmlFor="planner-search"
              className="block text-xs font-medium text-foreground"
            >
              Buscar medida, inmueble o zona
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="planner-search"
                type="search"
                role="searchbox"
                value={searchInput}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Ej. INM-0001, control_inundacion, ZI-05..."
                className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-localidad"
              className="block text-xs font-medium text-foreground"
            >
              Localidad
            </label>
            <select
              id="planner-localidad"
              value={filters.localidad}
              onChange={(e) => onUpdateFilter('localidad', e.target.value)}
              className={selectClass}
            >
              <option value="">Todas las localidades</option>
              {filterOptions.localidades.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-zona"
              className="block text-xs font-medium text-foreground"
            >
              Zona prioritaria (PLAN-001)
            </label>
            <select
              id="planner-zona"
              value={filters.id_zona}
              onChange={(e) => onUpdateFilter('id_zona', e.target.value)}
              className={selectClass}
            >
              <option value="">Todas las zonas ({filterOptions.zonas.length})</option>
              {filterOptions.zonas.map((z) => (
                <option key={z.id_zona} value={z.id_zona}>
                  #{z.orden} · {z.id_zona} — {z.nombre_zona}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-barrio"
              className="block text-xs font-medium text-foreground"
            >
              Barrio
            </label>
            <select
              id="planner-barrio"
              value={filters.barrio}
              onChange={(e) => onUpdateFilter('barrio', e.target.value)}
              className={selectClass}
            >
              <option value="">Todos los barrios</option>
              {filterOptions.barrios.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7">
          <div className="space-y-1">
            <label
              htmlFor="planner-amenaza"
              className="block text-xs font-medium text-foreground"
            >
              Amenaza
            </label>
            <select
              id="planner-amenaza"
              value={filters.amenaza}
              onChange={(e) =>
                onUpdateFilter('amenaza', e.target.value as AmenazaCodigo | 'all')
              }
              className={selectClass}
            >
              <option value="all">Todas</option>
              <option value="inundacion">Inundaciones</option>
              <option value="deslizamiento">Deslizamientos</option>
              <option value="incendio_forestal">Incendios vegetales</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-nivel"
              className="block text-xs font-medium text-foreground"
            >
              Nivel de riesgo
            </label>
            <select
              id="planner-nivel"
              value={filters.nivelRiesgo}
              onChange={(e) =>
                onUpdateFilter('nivelRiesgo', e.target.value as NivelRiesgoDTO | 'all')
              }
              className={selectClass}
            >
              <option value="all">Todos</option>
              <option value="critico">Crítico</option>
              <option value="alto">Alto</option>
              <option value="moderado">Moderado</option>
              <option value="bajo">Bajo</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-categoria"
              className="block text-xs font-medium text-foreground"
            >
              Categoría
            </label>
            <select
              id="planner-categoria"
              value={filters.categoria}
              onChange={(e) => onUpdateFilter('categoria', e.target.value)}
              className={selectClass}
            >
              <option value="">Todas</option>
              {filterOptions.categorias.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-alcance"
              className="block text-xs font-medium text-foreground"
            >
              Alcance
            </label>
            <select
              id="planner-alcance"
              value={filters.alcance}
              onChange={(e) => onUpdateFilter('alcance', e.target.value)}
              className={selectClass}
            >
              <option value="">Todos</option>
              {filterOptions.alcances.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-elegibilidad"
              className="block text-xs font-medium text-foreground"
            >
              Elegibilidad
            </label>
            <select
              id="planner-elegibilidad"
              value={filters.elegibilidad}
              onChange={(e) =>
                onUpdateFilter('elegibilidad', e.target.value as PlannerEligibilityFilter)
              }
              className={selectClass}
            >
              <option value="all">Todas</option>
              <option value="elegible">Elegibles</option>
              <option value="requiere_revision_tecnica">Requiere validación</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-prioridad"
              className="block text-xs font-medium text-foreground"
            >
              Prioridad
            </label>
            <select
              id="planner-prioridad"
              value={filters.prioridad}
              onChange={(e) =>
                onUpdateFilter(
                  'prioridad',
                  e.target.value as PlannerInspectionPriorityFilter,
                )
              }
              className={selectClass}
            >
              <option value="all">Todas</option>
              <option value="con_alta_prioridad_riesgo">Top 100 posición riesgo</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="planner-costo"
              className="block text-xs font-medium text-foreground"
            >
              Costo
            </label>
            <select
              id="planner-costo"
              value={filters.disponibilidadCosto}
              onChange={(e) =>
                onUpdateFilter(
                  'disponibilidadCosto',
                  e.target.value as PlannerCostFilter,
                )
              }
              className={selectClass}
            >
              <option value="all">Todos</option>
              <option value="conocido">Costo conocido</option>
              <option value="pendiente">Costo pendiente</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          {scopedError ? (
            <span role="alert" className="text-destructive">
              {scopedError}
            </span>
          ) : (
            <span className="text-muted-foreground">
              Los cambios de territorio cancelan consultas anteriores y actualizan
              estrategias, mapa e indicadores reales.
            </span>
          )}

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-7 gap-1 px-2 text-xs"
            >
              <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer filtros
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
