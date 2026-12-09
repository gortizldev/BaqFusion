import { fetchJson } from '@/services/apiClient';
import { adaptFixture, adaptResponse } from './adapters';
import { findScenario, validateConfiguration } from './configuration';
import { fixture } from './fixtures';
import type { Configuration, LocalResult, TwinRequestV1, TwinResponseV1 } from './types';

export type RunResult = { kind: 'ready'; data: LocalResult } | { kind: 'unsupported'; message: string };
export type SimulationService = (config: Configuration) => Promise<RunResult>;

export const replaySimulation: SimulationService = async (config) => {
  const error = validateConfiguration(config);
  if (error) throw new Error(error);
  const preset = findScenario(config);
  if (!preset) return {
    kind: 'unsupported',
    message: 'Esta combinación requiere un backend conectado. Puedes elegir un caso precalculado para continuar.',
  };
  const entry = fixture.scenarios[preset.id];
  return { kind: 'ready', data: adaptFixture(fixture.baseline, entry.profiles[config.profile], entry.sensitivity) };
};

export async function postSimulationV1(request: TwinRequestV1, token: string, signal?: AbortSignal) {
  return adaptResponse(await fetchJson<TwinResponseV1>('/simular', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(request),
    signal,
  }));
}
