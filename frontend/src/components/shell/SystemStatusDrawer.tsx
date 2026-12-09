import { useEffect, useRef } from 'react';
import { Check, CircleDashed, Database, X } from 'lucide-react';

interface SystemStatusDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function SystemStatusDrawer({ open, onClose }: SystemStatusDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="system-drawer" role="dialog" aria-modal="true" aria-labelledby="system-status-title">
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div>
            <p className="eyebrow">BAQ Fusion · Diagnóstico</p>
            <h2 id="system-status-title" className="mt-1 text-lg font-semibold">Estado de la plataforma</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar diagnóstico" className="icon-button h-9 w-9">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-3 p-5">
          <div className="status-row">
            <span className="status-indicator status-indicator-demo"><Database className="h-4 w-4" aria-hidden="true" /></span>
            <div><p className="text-sm font-medium">Conjunto sintético de demostración</p><p className="text-xs text-muted-foreground">910 inmuebles · 14 zonas · referencia DATA-002</p></div>
            <Check className="ml-auto h-4 w-4 text-brand-coral" aria-label="Disponible" />
          </div>
          <div className="status-row">
            <span className="status-indicator"><CircleDashed className="h-4 w-4" aria-hidden="true" /></span>
            <div><p className="text-sm font-medium">Servicio operativo</p><p className="text-xs text-muted-foreground">No conectado · la interfaz usa fixtures locales</p></div>
            <span className="status-dot status-dot-muted" aria-label="Sin conexión" />
          </div>
          <p className="rounded-md border border-border bg-surface-graphite/50 p-3 text-xs leading-relaxed text-muted-foreground">
            Los puntajes y factores que aparecen en la vista demo son ilustrativos. No sustituyen las evaluaciones del motor de riesgo ni deben usarse para decisiones reales.
          </p>
          <div className="border-t border-border pt-4">
            <p className="eyebrow">Trazabilidad técnica</p>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-xs">
              <dt className="text-muted-foreground">API</dt><dd className="font-mono">No conectada</dd>
              <dt className="text-muted-foreground">Datos personales</dt><dd>Sin conexión activa</dd>
              <dt className="text-muted-foreground">Modo de publicación</dt><dd>Demostración</dd>
            </dl>
          </div>
        </div>
      </aside>
    </div>
  );
}
