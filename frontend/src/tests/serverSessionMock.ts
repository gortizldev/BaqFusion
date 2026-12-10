import { vi } from 'vitest';

export type MockPortal = 'government' | 'citizen';

const governmentPermissions = [
  'territory:read', 'properties:read', 'risk:read', 'plans:read', 'simulation:execute',
  'optimization:execute', 'monitoring:read', 'history:read', 'ml_lab:read', 'copilot:use',
  'field_visits:read', 'field_visits:write', 'reports:read', 'reports:generate',
  'users:manage', 'roles:manage', 'audit:read',
  'field_visits:review', 'alerts:read', 'alerts:create', 'alerts:send', 'alerts:manage',
];

function identity(portal: MockPortal, email: string) {
  return {
    user: { id: portal === 'citizen' ? '202' : '101', email, portal },
    roles: [portal === 'citizen' ? 'citizen' : 'official_manager'],
    permissions: portal === 'citizen' ? ['territory:read'] : governmentPermissions,
  };
}

/** Simulates FastAPI's cookie session endpoints while delegating module calls to a test route. */
export function mockServerSession(
  route?: typeof fetch,
  options: { portal?: MockPortal; authenticated?: boolean } = {},
) {
  const delegate = route ?? (async () => Response.json({}));
  const portal = options.portal ?? 'government';
  let active = options.authenticated === false ? null : identity(portal, portal === 'citizen' ? 'citizen@baq.test' : 'official@baq.test');
  let csrf = 'csrf-test-0';
  let csrfVersion = 0;

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://127.0.0.1:8002');
    const method = (init?.method ?? 'GET').toUpperCase();
    if (url.pathname.endsWith('/auth/session') && method === 'GET') {
      return active ? Response.json(active) : Response.json({ mensaje: 'Sesión no encontrada.' }, { status: 401 });
    }
    if (url.pathname.endsWith('/auth/csrf') && method === 'GET') {
      if (!active) return Response.json({ mensaje: 'Sesión no encontrada.' }, { status: 401 });
      csrf = `csrf-test-${++csrfVersion}`;
      return Response.json({ csrf_token: csrf });
    }
    if (url.pathname.endsWith('/auth/login') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string };
      active = identity('government', body.email ?? 'official@baq.test');
      csrf = `csrf-test-${++csrfVersion}`;
      return Response.json({ csrf_token: csrf });
    }
    if (url.pathname.endsWith('/auth/register') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string };
      active = identity('citizen', body.email ?? 'citizen@baq.test');
      csrf = `csrf-test-${++csrfVersion}`;
      return Response.json({ csrf_token: csrf });
    }
    if (url.pathname.endsWith('/auth/logout') && method === 'POST') {
      active = null;
      return Response.json({ ok: true });
    }
    if (MUTATING.has(method) && init?.headers) {
      const headers = new Headers(init.headers);
      if (headers.has('Authorization')) throw new Error('El cliente no debe enviar Bearer.');
      if (!headers.has('X-CSRF-Token')) throw new Error('La mutación debe incluir CSRF.');
      if (headers.get('X-CSRF-Token') !== csrf) throw new Error('La mutación debe usar el token CSRF más reciente.');
    }
    return delegate(input, init);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
