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
  }).catch((error: unknown) => {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con la API territorial.', { cause: error });
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('La API territorial tardó demasiado en responder.', { cause: error });
    }
    throw error;
  });

  if (!response.ok) {
    const error: { mensaje?: unknown } | null = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      typeof error?.mensaje === 'string' ? error.mensaje : `No fue posible completar la consulta territorial (código ${response.status}).`,
    );
  }

  return (await response.json()) as T;
}
