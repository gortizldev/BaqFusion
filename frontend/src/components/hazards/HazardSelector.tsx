import { useId } from 'react';
import type { HazardType } from '@/types/domain';
import { cn } from '@/utils/cn';
import { HAZARD_META, HAZARD_ORDER } from '@/utils/riskMeta';

interface HazardSelectorProps {
  value: HazardType;
  onChange: (hazard: HazardType) => void;
  compact?: boolean;
  className?: string;
}

export function HazardSelector({
  value,
  onChange,
  compact = false,
  className,
}: HazardSelectorProps) {
  const baseId = useId();

  return (
    <div
      role="group"
      aria-label="Selector de amenaza territorial"
      className={cn(
        compact
          ? 'flex flex-wrap gap-2'
          : 'grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {HAZARD_ORDER.map((hazardId) => {
        const meta = HAZARD_META[hazardId];
        const Icon = meta.icon;
        const isSelected = value === hazardId;
        const labelId = `${baseId}-${hazardId}-label`;
        const descId = `${baseId}-${hazardId}-desc`;

        return (
          <button
            key={hazardId}
            type="button"
            aria-pressed={isSelected}
            aria-labelledby={labelId}
            aria-describedby={!compact ? descId : undefined}
            onClick={() => onChange(hazardId)}
            className={cn(
              'group flex text-left transition-colors',
              compact
                ? 'min-h-10 items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium'
                : 'min-h-11 flex-col justify-between gap-2 rounded-xl border p-3.5',
              isSelected
                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                : 'border-border bg-card text-foreground hover:border-brand-secondary hover:bg-accent/50',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-semibold">
                <span
                  className={cn(
                    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                    isSelected
                      ? 'bg-white/15 text-white'
                      : 'bg-accent text-primary dark:text-petrol-300',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span id={labelId} className="text-sm">
                  {meta.shortLabel}
                </span>
              </span>
              {!compact && isSelected ? (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">
                  Activa
                </span>
              ) : null}
            </div>
            {!compact ? (
              <p
                id={descId}
                className={cn(
                  'text-xs leading-relaxed',
                  isSelected ? 'text-primary-foreground/85' : 'text-muted-foreground',
                )}
              >
                {meta.description}
              </p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
