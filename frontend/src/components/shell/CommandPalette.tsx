import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Building2,
  Command,
  MapPin,
  Search,
  Shield,
  Users,
  Waves,
  Mountain,
  Flame,
  Layers3,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { NAV_MODULES, isModuleAllowedForRole } from '@/app/navigation';
import { searchTerritorialEntities } from '@/services/mapService';
import type { MapSearchResult } from '@/types/contracts';
import type { HazardType, UserRole } from '@/types/domain';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import { cn } from '@/utils/cn';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenDiagnostics: () => void;
}

interface PaletteCommand {
  id: string;
  title: string;
  detail: string;
  group: string;
  kind: 'module' | 'hazard' | 'role' | 'map-view' | 'diagnostics';
  value?: string;
  icon?: ReactNode;
  searchText: string;
}

const HAZARD_COMMANDS: Array<{ id: HazardType; label: string; icon: typeof Waves }> = [
  { id: 'all', label: 'Todas las amenazas', icon: Layers3 },
  { id: 'flood', label: 'Inundación por desbordamiento', icon: Waves },
  { id: 'landslide', label: 'Deslizamiento', icon: Mountain },
  { id: 'wildfire', label: 'Incendio de cobertura vegetal', icon: Flame },
];

const ROLE_COMMANDS: Array<{ id: UserRole; label: string; icon: typeof Shield }> = [
  { id: 'funcionario', label: 'Vista operativa', icon: Shield },
  { id: 'publico', label: 'Consulta pública', icon: Users },
];

export function CommandPalette({ open, onClose, onOpenDiagnostics }: CommandPaletteProps) {
  const { role, setRole, selectedHazard, setSelectedHazard } = useAppContext();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const priorFocus = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    priorFocus.current = document.activeElement as HTMLElement | null;
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const restoreTarget = priorFocus.current;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key === 'Tab') {
        const focusable = Array.from(
          document.querySelectorAll<HTMLElement>('[data-command-palette] button, [data-command-palette] input'),
        ).filter((element) => !element.hasAttribute('disabled'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      restoreTarget?.focus();
    };
  }, [open, onClose]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const normalized = query.trim().toLocaleLowerCase('es');
    const modules: PaletteCommand[] = NAV_MODULES
      .filter((module) => isModuleAllowedForRole(module, role))
      .map((module) => ({
        id: `module:${module.id}`,
        title: module.label,
        detail: module.status === 'pending' ? 'Módulo planificado' : module.shortDescription,
        group: 'Módulos',
        kind: 'module',
        value: module.path,
        icon: <ModuleIcon name={module.iconName} className="h-4 w-4" />,
        searchText: `${module.label} ${module.shortDescription}`,
      }));
    const hazards: PaletteCommand[] = HAZARD_COMMANDS.map((hazard) => {
      const Icon = hazard.icon;
      return {
        id: `hazard:${hazard.id}`,
        title: hazard.label,
        detail: selectedHazard === hazard.id ? 'Amenaza actualmente seleccionada' : 'Filtrar el territorio por amenaza',
        group: 'Filtros',
        kind: 'hazard',
        value: hazard.id,
        icon: <Icon className="h-4 w-4" />,
        searchText: `${hazard.label} amenaza filtro`,
      };
    });
    const roles: PaletteCommand[] = ROLE_COMMANDS.map((item) => {
      const Icon = item.icon;
      return {
        id: `role:${item.id}`,
        title: item.label,
        detail: item.id === role ? 'Vista actual' : 'Cambiar experiencia',
        group: 'Experiencia',
        kind: 'role',
        value: item.id,
        icon: <Icon className="h-4 w-4" />,
        searchText: `${item.label} rol público funcionario`,
      };
    });
    const mapCommands: PaletteCommand[] = [
      {
        id: 'map:3d', title: 'Abrir mapa analítico 3D', detail: 'Explorador territorial',
        group: 'Acciones', kind: 'map-view', value: '3d', icon: <Layers3 className="h-4 w-4" />,
        searchText: 'mapa 3d columnas analíticas',
      },
      {
        id: 'system:diagnostics', title: 'Estado de la plataforma', detail: 'Datos, motor y disponibilidad',
        group: 'Acciones', kind: 'diagnostics', icon: <Command className="h-4 w-4" />,
        searchText: 'estado diagnóstico plataforma datos API',
      },
    ];

    const base = [...modules, ...hazards, ...roles, ...mapCommands];
    const filtered = normalized
      ? base.filter((command) => command.searchText.toLocaleLowerCase('es').includes(normalized))
      : base.filter((command) => command.group === 'Módulos' || command.id === 'system:diagnostics');
    const entities: PaletteCommand[] = normalized
      ? searchTerritorialEntities(normalized, role, { hazard: selectedHazard })
          .slice(0, 8)
          .map((result: MapSearchResult) => ({
            id: `entity:${result.kind}:${result.id}`,
            title: result.label,
            detail: result.subtitle,
            group: result.kind === 'inmueble' ? 'Inmuebles sintéticos' : 'Zonas',
            kind: 'module',
            value: `/mapa-riesgos?focus=${encodeURIComponent(`${result.kind}:${result.id}`)}`,
            icon: result.kind === 'inmueble'
              ? <Building2 className="h-4 w-4" />
              : <MapPin className="h-4 w-4" />,
            searchText: `${result.label} ${result.subtitle}`,
          }))
      : [];
    return [...entities, ...filtered].slice(0, 12);
  }, [query, role, selectedHazard]);

  useEffect(() => setActiveIndex(0), [query]);

  const runCommand = (command: PaletteCommand) => {
    if (command.kind === 'module' && command.value) navigate(command.value);
    if (command.kind === 'hazard' && command.value) setSelectedHazard(command.value as HazardType);
    if (command.kind === 'role' && command.value) setRole(command.value as UserRole);
    if (command.kind === 'map-view') navigate('/mapa-riesgos?view=3d');
    if (command.kind === 'diagnostics') onOpenDiagnostics();
    onClose();
  };

  if (!open) return null;

  const grouped = commands.reduce<Record<string, PaletteCommand[]>>((result, command) => {
    (result[command.group] ??= []).push(command);
    return result;
  }, {});

  return (
    <div
      className="command-backdrop"
      data-command-palette
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="command-dialog" role="dialog" aria-modal="true" aria-labelledby="command-title">
        <h2 id="command-title" className="sr-only">Paleta de comandos</h2>
        <div className="command-search-row">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={commands[activeIndex] ? commands[activeIndex].id : undefined}
            aria-label="Buscar módulos, zonas o inmuebles"
            placeholder="Buscar una zona, inmueble o acción…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActiveIndex((index) => Math.min(index + 1, commands.length - 1));
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              }
              if (event.key === 'Enter' && commands[activeIndex]) {
                event.preventDefault();
                runCommand(commands[activeIndex]);
              }
            }}
          />
          <kbd className="command-key">ESC</kbd>
          <button type="button" aria-label="Cerrar paleta" onClick={onClose} className="icon-button h-8 w-8">×</button>
        </div>
        <div id="command-results" role="listbox" aria-label="Resultados" className="command-results">
          {commands.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No hay resultados para esta búsqueda.</p>
          ) : Object.entries(grouped).map(([group, items]) => (
            <div key={group} className="command-group">
              <p className="command-group-label">{group}</p>
              {items.map((item) => {
                const index = commands.findIndex((command) => command.id === item.id);
                return (
                  <button
                    key={item.id}
                    id={item.id}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runCommand(item)}
                    className={cn('command-option', index === activeIndex && 'is-active')}
                  >
                    <span className="command-option-icon">{item.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>
                    </span>
                    {index === activeIndex ? <ArrowRight className="h-4 w-4 text-brand-coral" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="command-footer">
          <span><kbd className="command-key">↑</kbd> <kbd className="command-key">↓</kbd> navegar</span>
          <span><kbd className="command-key">↵</kbd> abrir</span>
          <span>La búsqueda individual solo aparece en modo funcionario</span>
        </div>
      </section>
    </div>
  );
}
