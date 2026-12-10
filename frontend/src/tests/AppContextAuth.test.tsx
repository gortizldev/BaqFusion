import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useAppContext } from '@/app/providers/AppContext';
import { clearAuthClientState, fetchJson } from '@/services/apiClient';
import { mockServerSession } from './serverSessionMock';

function IdentityView() {
  const { authStatus, session } = useAppContext();
  return <p>{authStatus}:{session?.user.email ?? 'anonymous'}</p>;
}

afterEach(() => { cleanup(); clearAuthClientState(); vi.unstubAllGlobals(); });

describe('recuperación de sesión y CSRF en cliente', () => {
  it('recupera la identidad oficial desde la API y solicita CSRF sin almacenamiento web', async () => {
    const api = mockServerSession();
    render(<AppProvider><IdentityView /></AppProvider>);
    expect(await screen.findByText('authenticated:official@baq.test')).toBeInTheDocument();
    expect(api.mock.calls.some(([url]) => String(url).endsWith('/auth/session'))).toBe(true);
    expect(api.mock.calls.some(([url]) => String(url).endsWith('/auth/csrf'))).toBe(true);
    expect(Object.keys(window.localStorage).length).toBe(0);
    expect(Object.keys(window.sessionStorage).length).toBe(0);
  });

  it('serializa mutaciones simultáneas y rota CSRF antes de cada una', async () => {
    const route = vi.fn(async () => Response.json({ ok: true }));
    const api = mockServerSession(route);
    const init = { method: 'POST', body: '{}' };
    await Promise.all([
      fetchJson('/simular', init),
      fetchJson('/optimizar', init),
    ]);

    const mutations = api.mock.calls.filter(([, request]) => request?.method === 'POST');
    expect(mutations).toHaveLength(2);
    expect(mutations.map(([, request]) => new Headers(request?.headers).get('X-CSRF-Token')))
      .toEqual(['csrf-test-1', 'csrf-test-2']);
    expect(mutations.every(([, request]) => request?.credentials === 'include')).toBe(true);
    expect(mutations.every(([, request]) => !new Headers(request?.headers).has('Authorization'))).toBe(true);
    expect(route).toHaveBeenCalledTimes(2);
  });

  it('marca como expirada la sesión cuando FastAPI responde 401 en una solicitud protegida', async () => {
    const route = vi.fn(async () => Response.json({ mensaje: 'Sesión vencida.' }, { status: 401 }));
    mockServerSession(route);
    render(<AppProvider><IdentityView /></AppProvider>);
    expect(await screen.findByText('authenticated:official@baq.test')).toBeInTheDocument();
    await expect(fetchJson('/inmuebles')).rejects.toThrow();
    expect(await screen.findByText('expired:anonymous')).toBeInTheDocument();
  });
});
