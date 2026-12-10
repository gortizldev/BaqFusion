import { fetchJson } from '@/services/apiClient';
import { adaptFixture, adaptResponse } from './adapters';
import { findScenario, validateConfiguration } from './configuration';
import { fixture } from './fixtures';
import type { Configuration, LocalResult, StrategyPreview, TwinCatalog, TwinRequestV1, TwinResponseV1 } from './types';

export type RunResult = { kind: 'ready'; data: LocalResult } | { kind: 'unsupported'; message: string };
export type SimulationService = (config: Configuration, signal: AbortSignal) => Promise<RunResult>;

export async function replaySimulation(config: Configuration): Promise<RunResult> {
  const error = validateConfiguration(config);
  if (error) throw new Error(error);
  const preset = findScenario(config);
  if (!preset) return {
    kind: 'unsupported',
    message: 'Esta combinación requiere un backend conectado. Puedes elegir un caso precalculado para continuar.',
  };
  const entry = fixture.scenarios[preset.id];
  return { kind: 'ready', data: adaptFixture(fixture.baseline, entry.profiles[config.profile], entry.sensitivity) };
}

export async function postSimulationV1(request: TwinRequestV1, token: string, signal?: AbortSignal) {
  return adaptResponse(await fetchJson<TwinResponseV1>('/simular', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(request),
    signal,
  }));
}

export function loadTwinCatalog(token: string, signal: AbortSignal) {
  return fetchJson<TwinCatalog>('/simular/catalogo', {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
}

function scenarioBody(catalog: TwinCatalog, config: Configuration) {
  return JSON.stringify({
    snapshot: catalog.snapshot,
    id_zona: config.zone || null,
    amenazas: config.hazards,
    ids_intervencion: config.measures,
    perfil: config.profile,
    ids_estrategia: config.strategies ?? [],
    aceptar_validacion_condicionada: !!config.acceptConditions,
  });
}

export function previewSimulation(catalog: TwinCatalog, token: string, config: Configuration, signal: AbortSignal) {
  return fetchJson<StrategyPreview>('/simular/previsualizar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    body: scenarioBody(catalog, config),
  });
}

export function connectedSimulation(catalog: TwinCatalog, token: string): SimulationService {
  return async (config, signal) => {
    const result = await fetchJson<LocalResult>('/simular', {
      method: 'POST',
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      headers: { Authorization: `Bearer ${token}` },
      body: scenarioBody(catalog, config),
    });
    return { kind: 'ready', data: result };
  };
}
