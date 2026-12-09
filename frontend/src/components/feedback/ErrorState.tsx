import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

interface ErrorStateProps {
  title?: string;
  description?: string;
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = 'No pudimos cargar la información en este momento',
  description = 'Ocurrió un inconveniente temporal al consultar el resumen territorial. Puedes intentarlo de nuevo sin perder tu selección.',
  detail,
  onRetry,
  retryLabel = 'Reintentar',
}: ErrorStateProps) {
  return (
    <Card role="alert" className="border-risk-high-border bg-risk-high-bg/40">
      <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-lg border border-risk-high-border bg-surface p-2 text-risk-high-fg">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-ink">{title}</h3>
            <p className="max-w-2xl text-sm text-ink-muted">{description}</p>
            {detail ? (
              <p className="text-xs text-ink-muted">Detalle técnico: {detail}</p>
            ) : null}
          </div>
        </div>
        {onRetry ? (
          <Button variant="primary" onClick={onRetry} className="shrink-0">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {retryLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
