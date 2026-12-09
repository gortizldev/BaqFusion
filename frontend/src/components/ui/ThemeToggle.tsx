import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '@/app/providers/ThemeContext';
import { cn } from '@/utils/cn';

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  shortLabel: string;
  icon: typeof Sun;
}> = [
  { id: 'light', label: 'Tema claro', shortLabel: 'Claro', icon: Sun },
  { id: 'dark', label: 'Tema oscuro', shortLabel: 'Oscuro', icon: Moon },
  { id: 'system', label: 'Tema del sistema', shortLabel: 'Auto', icon: Monitor },
];

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = true, className }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Selector de tema claro u oscuro"
      className={cn(
        'inline-flex items-center rounded-lg border border-border bg-secondary/70 p-0.5',
        className,
      )}
    >
      {THEME_OPTIONS.map((option) => {
        const Icon = option.icon;
        const isActive = theme === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-label={option.label}
            aria-pressed={isActive}
            title={option.label}
            onClick={() => setTheme(option.id)}
            className={cn(
              'inline-flex min-h-8 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
              isActive
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!compact ? <span>{option.shortLabel}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
