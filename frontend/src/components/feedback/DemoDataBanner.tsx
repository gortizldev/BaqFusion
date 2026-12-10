import { Info } from 'lucide-react';

interface DemoDataBannerProps {
  message?: string;
}

export function DemoDataBanner({
  message = 'La aplicación usa datos sintéticos para la demostración territorial.',
}: DemoDataBannerProps) {
  return (
    <div
      role="region"
      aria-label="Aviso de datos de demostración"
      className="border-b border-border bg-accent/60 px-4 py-2 text-xs text-accent-foreground sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-primary dark:text-petrol-300" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Entorno de demostración:</strong> {message}
        </p>
      </div>
    </div>
  );
}
