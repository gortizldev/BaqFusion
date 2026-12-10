import { fetchBlob, fetchJson } from '@/services/apiClient';
import type { MlLab } from './types';

export function loadLab(token: string, signal: AbortSignal): Promise<MlLab> {
  return fetchJson<MlLab>('/laboratorio-ml', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}

export function loadPlot(id: string, token: string, signal: AbortSignal): Promise<Blob> {
  return fetchBlob(`/laboratorio-ml/graficas/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}
