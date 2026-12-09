/**
 * Cliente HTTP base preparado para integrar FastAPI, contratos REST/JSON/GeoJSON (ARCH-001)
 * y posteriormente TanStack Query sin acoplar componentes visuales.
 */

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiResponseMeta {
  contractVersion: string;
  isSyntheticData: boolean;
}

const DEFAULT_API_BASE_URL = 'http://localhost:8000/api/v1';

export function getApiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;
}

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `No fue posible completar la consulta territorial (código ${response.status}).`,
    );
  }

  return (await response.json()) as T;
}
