import { Info } from 'lucide-react';
import { DEMO_DATA_DISCLAIMER } from '@/mocks/territorialDemoData';

interface DemoDataBannerProps {
  message?: string;
}

export function DemoDataBanner({ message = DEMO_DATA_DISCLAIMER }: DemoDataBannerProps) {
  return (
    <div
      role="region"
      aria-label="Aviso de datos de demostración"
      className="border-b border-border bg-accent/60 px-4 py-2 text-xs text-accent-foreground sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-primary dark:text-petrol-300" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Entorno de demostración:</strong> {message}{' '}
          Contratos definitivos en coordinación mediante{' '}
          <span className="font-semibold">ARCH-001</span>.
        </p>
      </div>
    </div>
  );
}
