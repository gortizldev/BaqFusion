import { Link } from 'react-router-dom';
import { ArrowUpRight, Database } from 'lucide-react';
import type { Evidence, EvidenceNature, EvidenceRecord } from './copilotService';

const sources: Record<string, string> = {
  consultar_indicadores: '/panorama',
  consultar_zonas: '/mapa-riesgos',
  consultar_riesgo_inmueble: '/inmuebles',
  consultar_plan_prevencion: '/planes-prevencion',
  consultar_simulacion: '/simulador',
  consultar_optimizacion: '/optimizacion',
  consultar_alertas: '/monitoreo',
  consultar_eventos_historicos: '/analisis-historico',
  consultar_resultados_ml: '/laboratorio-ml',
};

const kinds: Record<EvidenceNature, string> = {
  resultado_sintetico: 'Resultado sintético',
  simulacion_hipotetica: 'Escenario hipotético',
  replay_sintetico: 'Replay sintético',
  experimento_ml: 'Experimento ML',
};

const formatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 6 });
const labels: Record<string, string> = {
  items: 'Registros', id_zona: 'Zona', id_plan: 'Plan', id_inmueble: 'Inmueble',
  tipo_amenaza: 'Amenaza', presupuesto_cop: 'Presupuesto (COP)', costo_total_cop: 'Costo total (COP)',
  operational_enabled: 'Uso operativo habilitado', validation: 'Validación', test: 'Prueba',
};

function EvidenceValue({ value }: { value: EvidenceRecord[string] }) {
  if (value === null) return 'Sin dato';
  if (typeof value === 'number') return formatter.format(value);
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    if (!value.length) return 'Sin registros';
    return (
      <ul className="grid gap-2">
        {value.map((item, index) => (
          <li key={index} className="border-l-2 border-border pl-2">
            <EvidenceValue value={item} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <dl className="grid gap-1.5">
      {Object.entries(value).map(([key, field]) => (
        <div key={key} className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground first-letter:uppercase">
            {labels[key] ?? key.replaceAll('_', ' ')}
          </dt>
          <dd className="break-words text-sm"><EvidenceValue value={field} /></dd>
        </div>
      ))}
    </dl>
  );
}

export function EvidenceCard({ evidence }: { evidence: Evidence }) {
  const path = sources[evidence.herramienta];
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card text-card-foreground">
      <details className="group">
        <summary className="min-h-12 cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring">
          <Database aria-hidden="true" className="mx-1 inline size-3.5 text-muted-foreground" />
          {evidence.id} · {evidence.modulo}
          <span className="ml-2 font-normal text-muted-foreground">{kinds[evidence.naturaleza]}</span>
        </summary>
        <div className="grid gap-3 border-t border-border p-3">
          <p className="break-all text-xs text-muted-foreground">
            Corte {evidence.fecha_corte} · Snapshot {evidence.snapshot}
          </p>
          <EvidenceValue value={evidence.datos} />
          {path && (
            <Link to={path} className="flex min-h-12 w-fit items-center gap-1 rounded text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
              Abrir {evidence.modulo} <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          )}
        </div>
      </details>
    </div>
  );
}
