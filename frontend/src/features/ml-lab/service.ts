import { fetchBlob, fetchJson } from '@/services/apiClient';
import type { MlLab } from './types';

export function loadLab(_sessionUserId: string, signal: AbortSignal): Promise<MlLab> {
  return fetchJson<MlLab>('/laboratorio-ml', {
    signal,
  });
}

export function loadPlot(id: string, _sessionUserId: string, signal: AbortSignal): Promise<Blob> {
  return fetchBlob(`/laboratorio-ml/graficas/${encodeURIComponent(id)}`, {
    signal,
  });
}
