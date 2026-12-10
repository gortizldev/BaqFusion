import { FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { ReportHandoff } from './service';

export function ReportLink({ report, label = 'Preparar informe' }: { report: ReportHandoff; label?: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to="/informes" state={{ report }}>
        <FileText aria-hidden="true" /> {label}
      </Link>
    </Button>
  );
}
