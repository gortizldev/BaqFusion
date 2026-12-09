import { Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import {
  availableMeasures, candidates, findScenario, measureNames, measuresConflict,
  profileNames, scenarios, territoryZones, validateConfiguration,
} from './configuration';
import { availableHazards, defaultHazards } from './territory';
import { profiles, type Configuration } from './types';

export const selectClass = 'min-h-10 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring';

interface Props {
  config: Configuration;
  onChange: (next: Configuration) => void;
  onRun: () => void;
  onReset: () => void;
  loading: boolean;
}

export function ScenarioForm({ config, onChange, onRun, onReset, loading }: Props) {
  const selected = candidates.filter((measure) => config.measures.includes(measure.id_intervencion));
  const available = availableMeasures(config);
  const validation = validateConfiguration(config);

  function changeScope(next: Configuration) {
    const eligible = availableMeasures(next);
    onChange({
      ...next,
      measures: next.measures.filter((id) => eligible.some((measure) => measure.id_intervencion === id)),
    });
  }

  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle>Configurar escenario</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (!validation && !loading) onRun(); }}>
          <label className="grid gap-1.5 text-sm font-medium">
            Caso precalculado
            <select className={selectClass} value={findScenario(config)?.id ?? ''} onChange={(event) => {
              const preset = scenarios.find(({ id }) => id === event.target.value);
              if (preset) onChange({ ...preset.config, profile: config.profile });
            }}>
              <option value="" disabled>Configuración personalizada</option>
              {scenarios.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Zona territorial
            <select className={selectClass} value={config.zone} onChange={(event) => {
              const zone = event.target.value;
              changeScope({ ...config, zone, hazards: defaultHazards(zone) });
            }}>
              <option value="">Todas las zonas</option>
              {territoryZones.map((zone) => (
                <option key={zone.id_zona} value={zone.id_zona}>{zone.id_zona} · {zone.nombre_zona}</option>
              ))}
            </select>
          </label>
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-medium">Amenazas</legend>
            {availableHazards(config.zone).map((hazard) => {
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
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-medium">Medidas candidatas</legend>
            {available.length === 0 && <p className="text-sm text-muted-foreground">Sin candidatas precalculadas para esta selección.</p>}
            {available.map((measure) => {
              const id = measure.id_intervencion;
              const checked = config.measures.includes(id);
              const conflict = !checked && selected.some((item) => measuresConflict(item, measure));
              return (
                <label key={id} className="mb-1.5 flex items-start gap-2 rounded-lg border border-border p-2.5 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#147486] dark:accent-[#7ebfce]" checked={checked} disabled={conflict}
                    onChange={(event) => onChange({
                      ...config, measures: event.target.checked ? [...config.measures, id] : config.measures.filter((item) => item !== id),
                    })} />
                  <span>
                    {measureNames[measure.id_medida]}
                    <span className="block text-xs text-muted-foreground">
                      {measure.id_zona} · {conflict ? 'Incompatible con la selección' : 'Sujeta a revisión técnica'}
                    </span>
                  </span>
                </label>
              );
            })}
            <p className="mt-1 text-xs text-muted-foreground" role="status">Medidas seleccionadas ({selected.length})</p>
            {selected.length > 0 && <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
              {selected.map((measure) => <li key={measure.id_intervencion}>{measureNames[measure.id_medida]} · {measure.id_zona}</li>)}
            </ul>}
          </fieldset>
          <label className="grid gap-1.5 text-sm font-medium">
            Perfil de efecto
            <select className={selectClass} value={config.profile} onChange={(event) => {
              const profile = profiles.find((value) => value === event.target.value);
              if (profile) onChange({ ...config, profile });
            }}>
              {profiles.map((profile) => <option key={profile} value={profile}>{profileNames[profile]}</option>)}
            </select>
          </label>
          <div className="grid gap-2 border-t border-border pt-4">
            {validation && <p className="text-sm text-muted-foreground" role="status">{validation}</p>}
            <Button type="submit" className="bg-petrol-800 text-white hover:bg-petrol-700 dark:bg-petrol-300 dark:text-petrol-950 dark:hover:bg-petrol-200" disabled={!!validation || loading}>
              <Play aria-hidden="true" /> {loading ? 'Cargando escenario…' : 'Simular escenario'}
            </Button>
            <Button variant="ghost" onClick={onReset}><RotateCcw aria-hidden="true" /> Restablecer escenario</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
