import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

function renderAuth() {
  return render(
    <ThemeProvider defaultTheme="light">
      <AppProvider>
        <MemoryRouter initialEntries={['/acceso']}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
}

describe('AuthPage (/acceso)', () => {
  it('indica que el acceso operativo no está conectado y alterna visibilidad de contraseña', async () => {
    const user = userEvent.setup();
    renderAuth();

    expect(screen.getByText(/backend api-001 pendiente/i)).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^contraseña$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /mostrar contraseña/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /ocultar contraseña/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('valida campos vacíos con alertas accesibles y no guarda credenciales en localStorage', async () => {
    const user = userEvent.setup();
    renderAuth();

    await user.click(
      screen.getByRole('button', { name: /iniciar sesión institucional/i }),
    );

    expect(
      screen.getByText(/ingresa un correo electrónico institucional/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ingresa tu contraseña para continuar/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'equipo@municipio.gov.co',
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'demo-no-valida');
    await user.click(
      screen.getByRole('button', { name: /iniciar sesión institucional/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/el acceso operativo aún no está conectado al backend/i),
      ).toBeInTheDocument();
    });

    expect(window.localStorage.length).toBe(0);
  });
});
