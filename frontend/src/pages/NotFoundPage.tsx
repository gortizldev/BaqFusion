import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function NotFoundPage() {
  return (
    <Card>
      <CardContent className="space-y-4 py-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
          Error 404
        </p>
        <h2 className="text-xl font-bold text-foreground">Ruta no encontrada</h2>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          La sección que buscas no existe o cambió de ubicación dentro de BAQ Fusion.
        </p>
        <div>
          <Button asChild variant="primary">
            <Link to="/panorama">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Ir al panorama territorial
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
