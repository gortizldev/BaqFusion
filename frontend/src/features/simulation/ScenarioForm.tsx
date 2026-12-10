import { useEffect, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import {
  availableMeasures, candidates, configurationKey, findScenario, measureNames, measuresConflict,
  profileNames, scenarios, territoryZones, validateConfiguration,
} from './configuration';
import { availableHazards, defaultHazards } from './territory';
import { profiles, type Configuration, type StrategyPreview, type TwinCatalog } from './types';
import { ResolvedMeasures, StrategyCards } from './Strategies';

export const selectClass = 'min-h-10 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring';

interface Props {
  config: Configuration;
  onChange: (next: Configuration) => void;
  onRun: () => void;
  onReset: () => void;
  loading: boolean;
  catalog?: TwinCatalog;
  previewScenario?: (config: Configuration, signal: AbortSignal) => Promise<StrategyPreview>;
}

export function ScenarioForm({ config, onChange, onRun, onReset, loading, catalog, previewScenario }: Props) {
  const source = catalog?.candidates ?? candidates;
  const zones = catalog ? [...new Map(catalog.zones.features.map(({ properties }) => [properties.id_zona, properties])).values()] : territoryZones;
  const selected = source.filter((measure) => config.measures.includes(measure.id_intervencion));
  const available = availableMeasures(config, source);
  const validation = validateConfiguration(config, source);
  const [advanced, setAdvanced] = useState(false);
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<{ key: string; result?: StrategyPreview; error?: string }>({ key: '' });
  const [previewRequest, setPreviewRequest] = useState<{ key: string; config: Configuration }>();
  const key = configurationKey(config);
  const reviewing = previewRequest?.key === key && preview.key !== key;
  const resolution = preview.key === key ? preview.result : undefined;
  const [confirmation, setConfirmation] = useState(false);
  const requiresPreview = !!catalog && (selected.length > 0 || !!config.strategies?.length);
  const blocked = requiresPreview && (!resolution || resolution.bloqueos.length > 0);
  const strategies = catalog?.estrategias.filter((item) =>
    item.id_zona === config.zone && config.hazards.includes(item.tipo_amenaza)) ?? [];

  useEffect(() => {
    if (!previewScenario || !previewRequest || previewRequest.key !== key) return;
    const controller = new AbortController();
    previewScenario(previewRequest.config, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setPreview({ key, result });
        setConfirmation(result.requiere_confirmacion);
      }
    }).catch((error: Error) => {
      if (!controller.signal.aborted) setPreview({ key, error: error.message });
    });
    return () => controller.abort();
  }, [key, previewRequest, previewScenario]);

  function requestPreview() {
    setPreview({ key: '' });
    setConfirmation(false);
    setPreviewRequest({ key, config });
  }

  function changeScope(next: Configuration) {
    const eligible = availableMeasures(next, source);
    onChange({
      ...next,
      strategies: next.zone === config.zone ? (next.strategies ?? []).filter((id) =>
        catalog?.estrategias.some((item) => item.id_estrategia === id && item.id_zona === next.zone
          && next.hazards.includes(item.tipo_amenaza))) : [],
      acceptConditions: false,
      measures: next.measures.filter((id) => eligible.some((measure) => measure.id_intervencion === id)),
    });
  }

  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle>Configurar escenario</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (!validation && !blocked && !loading) onRun(); }}>
          {!catalog && <label className="grid gap-1.5 text-sm font-medium">
            Caso precalculado
            <select className={selectClass} value={findScenario(config)?.id ?? ''} onChange={(event) => {
              const preset = scenarios.find(({ id }) => id === event.target.value);
              if (preset) onChange({ ...preset.config, profile: config.profile });
            }}>
              <option value="" disabled>Configuración personalizada</option>
              {scenarios.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          <label className="grid gap-1.5 text-sm font-medium">
            Zona territorial
            <select className={selectClass} value={config.zone} onChange={(event) => {
              const zone = event.target.value;
              changeScope({ ...config, zone, hazards: defaultHazards(zone, catalog) });
            }}>
              <option value="">Todas las zonas</option>
              {zones.map((zone) => (
                <option key={zone.id_zona} value={zone.id_zona}>{zone.id_zona} · {zone.nombre_zona}</option>
              ))}
            </select>
          </label>
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-medium">Amenazas</legend>
            {availableHazards(config.zone, catalog).map((hazard) => {
              const { icon: Icon, shortLabel } = AMENAZA_CONTRACT_META[hazard];
              return (
                <label key={hazard} className="flex min-h-8 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[#147486] dark:accent-[#7ebfce]" checked={config.hazards.includes(hazard)}
                    onChange={(event) => changeScope({
                      ...config,
                      hazards: event.target.checked ? [...config.hazards, hazard] : config.hazards.filter((item) => item !== hazard),
                    })} />
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />{shortLabel}
                </label>
              );
            })}
          </fieldset>
          {catalog && <StrategyCards strategies={strategies} config={config} onChange={onChange} />}
          {catalog && <details className="rounded-lg border border-border p-2.5"
            onToggle={(event) => setAdvanced(event.currentTarget.open)}>
            <summary className="cursor-pointer text-sm font-medium">Modo avanzado · Medidas individuales ({selected.length})</summary>
            {advanced && <label className="mt-2 grid gap-1 text-xs">Buscar medida o inmueble
              <input className={selectClass} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>}
            {advanced && renderMeasures()}
          </details>}
          {!catalog && renderMeasures()}
          <label className="grid gap-1.5 text-sm font-medium">
            Perfil de efecto
            <select className={selectClass} value={config.profile} onChange={(event) => {
              const profile = profiles.find((value) => value === event.target.value);
              if (profile) onChange({ ...config, profile });
            }}>
              {profiles.map((profile) => <option key={profile} value={profile}>{profileNames[profile]}</option>)}
            </select>
          </label>
          {requiresPreview && <>
            {resolution && <ResolvedMeasures preview={resolution} />}
            {(resolution?.requiere_confirmacion || (reviewing && confirmation)) && <label className="flex items-start gap-2 text-xs">
              <input type="checkbox" checked={!!config.acceptConditions} onChange={(event) => {
                const next = { ...config, acceptConditions: event.target.checked };
                onChange(next);
                setPreviewRequest({ key: configurationKey(next), config: next });
              }} />
              Acepto los supuestos de revisión, dependencias o traslado para este ensayo hipotético.
            </label>}
            {preview.key === key && preview.error && <p role="alert" className="text-sm">{preview.error}</p>}
            <Button type="button" variant="outline" disabled={!!validation || reviewing || loading} onClick={requestPreview}>
              {reviewing ? 'Resolviendo medidas…' : 'Revisar medidas propuestas'}
            </Button>
          </>}
          <div className="grid gap-2 border-t border-border pt-4">
            {validation && <p className="text-sm text-muted-foreground" role="status">{validation}</p>}
            <Button type="submit" className="bg-petrol-800 text-white hover:bg-petrol-700 dark:bg-petrol-300 dark:text-petrol-950 dark:hover:bg-petrol-200" disabled={!!validation || blocked || loading}>
              <Play aria-hidden="true" /> {loading ? 'Cargando escenario…' : 'Simular escenario'}
            </Button>
            <Button variant="ghost" type="button" onClick={onReset}><RotateCcw aria-hidden="true" /> Restablecer escenario</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );

  function renderMeasures() {
    const filtered = catalog ? available.filter((measure) =>
      [measureNames[measure.id_medida], measure.id_intervencion].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
      : available;
    return <fieldset className={catalog ? "mt-2 max-h-72 min-w-0 overflow-y-auto" : "min-w-0"}>
            <legend className="mb-1.5 text-sm font-medium">Medidas candidatas</legend>
            {filtered.length === 0 && <p className="text-sm text-muted-foreground">Sin medidas candidatas para esta selección.</p>}
            {filtered.map((measure) => {
              const id = measure.id_intervencion;
              const checked = config.measures.includes(id);
              const conflict = !checked && selected.some((item) => measuresConflict(item, measure));
              return (
                <label key={id} className="mb-1.5 flex items-start gap-2 rounded-lg border border-border p-2.5 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#147486] dark:accent-[#7ebfce]" checked={checked} disabled={conflict}
                    onChange={(event) => onChange({
                      ...config, acceptConditions: false, measures: event.target.checked ? [...config.measures, id] : config.measures.filter((item) => item !== id),
                    })} />
                  <span>
                    {measureNames[measure.id_medida] ?? measure.id_medida.replaceAll('_', ' ')}
                    <span className="block text-xs text-muted-foreground">
                      {measure.id_zona}{measure.alcance === 'individual' ? ` · ${measure.inmuebles_objetivo[0]}` : ''} · {conflict ? 'Incompatible con la selección' : 'Sujeta a revisión técnica'}
                    </span>
                  </span>
                </label>
              );
            })}
            <p className="mt-1 text-xs text-muted-foreground" role="status">Medidas seleccionadas ({selected.length})</p>
            {selected.length > 0 && <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
              {selected.map((measure) => <li key={measure.id_intervencion}>{measureNames[measure.id_medida] ?? measure.id_medida.replaceAll('_', ' ')} · {measure.id_zona}</li>)}
            </ul>}
          </fieldset>;
  }
}
