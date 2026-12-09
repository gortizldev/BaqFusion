import { FolderSearch, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

interface EmptyStateProps {
  title?: string;
  description?: string;
  onReset?: () => void;
  resetLabel?: string;
}

export function EmptyState({
  title = 'No hay registros disponibles para esta selección',
  description = 'No se encontraron zonas o indicadores que coincidan con el filtro aplicado. Ajusta la amenaza o restablece la vista general.',
  onReset,
  resetLabel = 'Restablecer filtros',
}: EmptyStateProps) {
  return (
    <Card className="border-dashed border-border-strong bg-surface">
      <CardContent className="flex flex-col items-center justify-center gap-4 py-10 text-center">
        <div className="rounded-full border border-border bg-canvas p-3 text-petrol-800">
          <FolderSearch className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="max-w-lg space-y-1">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <p className="text-sm text-ink-muted">{description}</p>
        </div>
        {onReset ? (
          <Button variant="secondary" onClick={onReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {resetLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
