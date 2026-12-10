import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import { mockServerSession } from './serverSessionMock';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

function renderAuth(fetch?: typeof globalThis.fetch) {
  const api = mockServerSession(fetch, { authenticated: false });
  const view = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider>
        <MemoryRouter initialEntries={['/acceso']}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  return { api, view };
}

describe('Autenticación web con identidad del servidor', () => {
  it('permite mostrar y ocultar la contraseña', async () => {
    const user = userEvent.setup();
    renderAuth();
    const password = screen.getByLabelText(/^contraseña$/i);
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /mostrar contraseña/i }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: /ocultar contraseña/i }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('valida campos y autentica mediante cookie sin guardar credenciales web', async () => {
    const user = userEvent.setup();
    const route = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({}));
    const { api } = renderAuth(route);

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByText(/ingresa tu correo electrónico/i)).toBeInTheDocument();
    expect(screen.getByText(/ingresa tu contraseña/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/correo electrónico/i), 'equipo@municipio.gov.co');
    await user.type(screen.getByLabelText(/^contraseña$/i), 'clave de prueba segura');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('equipo@municipio.gov.co')).toBeInTheDocument();
    expect([...Object.keys(window.localStorage), ...Object.keys(window.sessionStorage)].some((key) => /credential|password|token/i.test(key))).toBe(false);
    const login = api.mock.calls.find(([url, init]) => String(url).endsWith('/auth/login') && init?.method === 'POST');
    expect(login?.[1]?.credentials).toBe('include');
    expect(new Headers(login?.[1]?.headers).has('Authorization')).toBe(false);
  });

  it('registra solo una cuenta ciudadana y nunca guarda la contraseña', async () => {
    const user = userEvent.setup();
    const route = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/ciudadano/perfil')
      ? Response.json({ perfil: { locality: 'Riomar' } }) : Response.json({ items: [] }));
    const { api } = renderAuth(route);
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }));
    await user.type(screen.getByLabelText(/correo electrónico/i), 'vecina@example.test');
    await user.type(screen.getByLabelText(/^contraseña$/i), 'frase segura de prueba');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta ciudadana' }));

    expect(await screen.findByRole('heading', { name: 'Información preventiva para tu localidad' })).toBeInTheDocument();
    expect([...Object.keys(window.localStorage), ...Object.keys(window.sessionStorage)].some((key) => /credential|password|token/i.test(key))).toBe(false);
    const register = api.mock.calls.find(([url, init]) => String(url).endsWith('/auth/register') && init?.method === 'POST');
    expect(JSON.parse(String(register?.[1]?.body))).toMatchObject({ email: 'vecina@example.test' });
    expect(String(register?.[0])).toContain('/auth/register');
    expect(register?.[1]?.credentials).toBe('include');
    expect(new Headers(register?.[1]?.headers).has('Authorization')).toBe(false);
  });
});
