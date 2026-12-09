import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

export function NotFoundPage() {
  return (
    <Card>
      <CardContent className="space-y-4 py-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-petrol-800">
          Error 404
        </p>
        <h2 className="text-xl font-bold text-ink">Ruta no encontrada</h2>
        <p className="mx-auto max-w-md text-sm text-ink-muted">
          La sección que buscas no existe o cambió de ubicación dentro de BAQ Fusion.
        </p>
        <div>
          <Link to="/">
            <Button variant="primary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Volver al resumen general
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
