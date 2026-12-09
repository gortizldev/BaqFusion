import { FileWarning, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface InsufficientDataStateProps {
  title?: string;
  description?: string;
  onReviewConfidence?: () => void;
}

export function InsufficientDataState({
  title = 'Información insuficiente para calcular o mostrar esta vista',
  description = 'Algunos registros presentan variables estructurales incompletas o sin coincidencia espacial confirmada. Revisa BAQ Data Confidence antes de tomar decisiones operativas.',
  onReviewConfidence,
}: InsufficientDataStateProps) {
  return (
    <Card role="status" aria-live="polite" className="border-dashed border-input">
      <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-lg border border-border bg-secondary p-2.5 text-muted-foreground">
            <FileWarning className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
            <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {onReviewConfidence ? (
          <Button variant="secondary" onClick={onReviewConfidence} className="shrink-0">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Volver a vista activa
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
