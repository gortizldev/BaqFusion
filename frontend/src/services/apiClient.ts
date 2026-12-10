/** Cookie authenticated API client. Session credentials remain in the HttpOnly cookie. */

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

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8002/api/v1';
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let csrfTokenMemory = '';
let authenticatedInMemory = false;
let mutationQueue: Promise<unknown> = Promise.resolve();

export function getApiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;
}

export function setCsrfToken(token: string): void {
  csrfTokenMemory = token;
}

export function setAuthSessionActive(active: boolean): void {
  authenticatedInMemory = active;
}

export function clearAuthClientState(): void {
  csrfTokenMemory = '';
  authenticatedInMemory = false;
}

function notifyStatus(response: Response, path: string): void {
  if (typeof window === 'undefined') return;
  if (response.status === 401 && authenticatedInMemory
      && !['/auth/session', '/auth/login', '/auth/register'].includes(path)) {
    window.dispatchEvent(new CustomEvent('baq:session-expired'));
  } else if (response.status === 403) {
    window.dispatchEvent(new CustomEvent('baq:access-denied'));
  }
}

async function parseError(response: Response, path: string): Promise<ApiError> {
  notifyStatus(response, path);
  const error: { mensaje?: unknown } | null = await response.json().catch(() => null);
  return new ApiError(
    response.status,
    typeof error?.mensaje === 'string'
      ? error.mensaje
      : `No fue posible completar la consulta (código ${response.status}).`,
  );
}

async function refreshCsrfToken(signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal: signal ?? undefined,
  });
  if (!response.ok) throw await parseError(response, '/auth/csrf');
  const result = await response.json() as { csrf_token: string };
  csrfTokenMemory = result.csrf_token;
  return csrfTokenMemory;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const endpoint = path.split('?')[0];
  const headers = new Headers(init?.headers);
  headers.delete('Authorization');
  headers.set('Accept', 'application/json');
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const isPublicAuth = endpoint === '/auth/login' || endpoint === '/auth/register';
  if (MUTATING.has(method) && !isPublicAuth) {
    // One shared queue serializes token refresh + mutation across all feature services.
    const run = mutationQueue.then(async () => {
      if (init?.signal?.aborted) throw new DOMException('La solicitud fue cancelada.', 'AbortError');
      const csrf = csrfTokenMemory || await refreshCsrfToken(init?.signal ?? undefined);
      csrfTokenMemory = '';
      headers.set('X-CSRF-Token', csrf);
      return doRequest<T>(path, init, headers, method);
    });
    mutationQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  return doRequest<T>(path, init, headers, method);
}

async function doRequest<T>(path: string, init: RequestInit | undefined, headers: Headers, method: string): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  }).catch((error: unknown) => {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con BAQ Fusion API.', { cause: error });
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('La API territorial tardó demasiado en responder.', { cause: error });
    }
    throw error;
  });

  if (!response.ok) throw await parseError(response, path.split('?')[0]);
  return (await response.json()) as T;
}


/** Authorized fetch for non-JSON responses (reports/files). Keeps cookies and CSRF handling. */
export async function fetchResponse(path: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const endpoint = path.split('?')[0];
  const headers = new Headers(init?.headers);
  headers.delete('Authorization');
  if (MUTATING.has(method)) {
    const run = mutationQueue.then(async () => {
      if (init?.signal?.aborted) throw new DOMException('La solicitud fue cancelada.', 'AbortError');
      const csrf = csrfTokenMemory || await refreshCsrfToken(init?.signal ?? undefined);
      csrfTokenMemory = '';
      headers.set('X-CSRF-Token', csrf);
      return fetch(`${getApiBaseUrl()}${path}`, {
        ...init,
        method,
        headers,
        credentials: 'include',
      });
    });
    mutationQueue = run.then(() => undefined, () => undefined);
    const response = await run;
    if (!response.ok) throw await parseError(response, endpoint);
    return response;
  }
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  }).catch((error: unknown) => {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con BAQ Fusion API.', { cause: error });
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('La API territorial tardó demasiado en responder.', { cause: error });
    }
    throw error;
  });
  if (!response.ok) throw await parseError(response, endpoint);
  return response;
}

export function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(path, init);
}

/** Download an authorized binary resource without putting credentials in its URL. */
export async function fetchBlob(path: string, init?: RequestInit): Promise<Blob> {
  const headers = new Headers(init?.headers);
  headers.delete('Authorization');
  headers.set('Accept', 'image/png');
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  }).catch((error: unknown) => {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar con BAQ Fusion API.', { cause: error });
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('La API territorial tardó demasiado en responder.', { cause: error });
    }
    throw error;
  });

  if (!response.ok) throw await parseError(response, path.split('?')[0]);
  return response.blob();
}
