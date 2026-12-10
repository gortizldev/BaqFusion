import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import type { Configuration, Strategy, StrategyPreview } from './types';

const components: Record<string, string> = {
  amenaza: 'Amenaza', vulnerabilidad_fisica: 'Vulnerabilidad física', exposicion: 'Exposición',
};

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function StrategyCards({ strategies, config, onChange }: {
  strategies: Strategy[];
  config: Configuration;
  onChange: (config: Configuration) => void;
}) {
  const selected = config.strategies ?? [];
  return <fieldset className="min-w-0 space-y-2">
    <legend className="mb-1.5 text-sm font-medium">Estrategias de intervención</legend>
    {!config.zone && <p className="text-sm text-muted-foreground">Elige una zona para ver sus estrategias.</p>}
    {config.zone && strategies.length === 0 && <p className="text-sm text-muted-foreground">Sin estrategias para este ámbito.</p>}
    {strategies.length > 0 && <p className="text-xs text-muted-foreground">Cada estrategia propone una medida priorizada para esta zona.</p>}
    {strategies.map((strategy) => {
      const id = strategy.id_estrategia;
      const checked = selected.includes(id);
      const affected = [...new Set(strategy.tipos.map(({ componente }) =>
        componente ? components[componente] ?? componente : 'Sin efecto directo en el índice'))];
      return <div key={id} className={`rounded-lg border p-2.5 text-xs ${checked ? 'border-ring bg-muted/70' : 'border-border'}`}>
        <label className="flex items-start gap-2 text-sm font-medium">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#147486] dark:accent-[#7ebfce]"
            checked={checked} disabled={!strategy.elegibles}
            onChange={(event) => onChange({
              ...config, acceptConditions: false,
              strategies: event.target.checked ? [...selected, id] : selected.filter((key) => key !== id),
            })} />
          <span>{strategy.nombre} · {AMENAZA_CONTRACT_META[strategy.tipo_amenaza].shortLabel}</span>
        </label>
        <p className="mt-1 text-muted-foreground">{affected.join(' · ')}</p>
        <p className="mt-1">{strategy.candidatas} candidatas · {strategy.elegibles} simulables</p>
        <p>Cobertura potencial: {strategy.cobertura.inmuebles} inmuebles · {strategy.cobertura.personas ?? 'Personas sin dato'}</p>
        <details className="mt-1">
          <summary className="cursor-pointer font-medium">Medidas, costos y validaciones</summary>
          <ul className="mt-1 space-y-1">
            {strategy.tipos.map((type) => <li key={type.id_medida}><strong>{type.nombre}.</strong> {type.descripcion}</li>)}
          </ul>
          <p className="mt-1">Referencias de alternativas: {cop.format(strategy.costos.subtotal_conocido_cop)} conocidos · {strategy.costos.lineas_pendientes} líneas pendientes.</p>
          <p>{strategy.requieren_validacion} candidatas requieren validación.</p>
          {[...new Set([...strategy.restricciones, ...strategy.validaciones])].map((line) => <p key={line}>{line}</p>)}
        </details>
      </div>;
    })}
  </fieldset>;
}

export function ResolvedMeasures({ preview }: { preview: StrategyPreview }) {
  return <section aria-label="Medidas resueltas" className="space-y-2 rounded-lg border border-border p-2.5 text-xs">
    <h3 className="text-sm font-medium">Medidas propuestas ({preview.medidas.length})</h3>
    <ul className="space-y-2">
      {preview.medidas.map((measure) => <li key={measure.id_intervencion}>
        <strong>{measure.nombre}</strong> · {measure.objetivo}
        {measure.requiere_validacion && <p>Requiere validación antes de ejecutar en campo.</p>}
        {[...new Set([...measure.dependencias, ...measure.validaciones, ...measure.restricciones])]
          .map((line) => <p className="text-muted-foreground" key={line}>{line}</p>)}
      </li>)}
    </ul>
    <p>{preview.cobertura.inmuebles} inmuebles únicos · {preview.cobertura.personas ?? 'Personas sin dato'}</p>
    <p>{cop.format(preview.costos.subtotal_conocido_cop)} conocidos · {preview.costos.lineas_pendientes} líneas pendientes</p>
    {preview.bloqueos.length > 0 && <ul role="alert" className="space-y-1">
      {preview.bloqueos.map((issue) => <li key={issue}>{issue}</li>)}
    </ul>}
  </section>;
}
