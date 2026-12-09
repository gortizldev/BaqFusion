import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';

interface LoadingStateProps {
  title?: string;
  description?: string;
}

export function LoadingState({
  title = 'Cargando información territorial...',
  description = 'Estamos preparando los indicadores agregados y las zonas de referencia.',
}: LoadingStateProps) {
  return (
    <Card role="status" aria-live="polite" className="border-border">
      <CardContent className="space-y-5 py-6">
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-petrol-800"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-ink">{title}</p>
            <p className="text-sm text-ink-muted">{description}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="space-y-3 rounded-lg border border-border bg-canvas p-4"
            >
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-border" />
              <div className="h-7 w-1/2 animate-pulse rounded bg-border-strong/60" />
              <div className="h-3 w-full animate-pulse rounded bg-border/80" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
