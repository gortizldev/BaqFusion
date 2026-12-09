import { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { cn } from '@/utils/cn';

interface TooltipHintProps {
  label: string;
  content: string;
  align?: 'right' | 'left';
  className?: string;
}

/**
 * Ayuda contextual accesible por teclado y pantalla táctil (sin depender solo de hover).
 */
export function TooltipHint({
  label,
  content,
  align = 'right',
  className,
}: TooltipHintProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-flex flex-col items-start', className)}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Ayuda contextual: ${label}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label={`Detalle de ${label}`}
          className={cn(
            'absolute top-full z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover p-3 text-xs leading-relaxed text-popover-foreground shadow-lg sm:w-72',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <p>{content}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Cerrar ayuda de ${label}`}
              className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
