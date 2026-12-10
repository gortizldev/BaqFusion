import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import { mockServerSession } from './serverSessionMock';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

function renderLanding(initialEntry = '/') {
  mockServerSession();
  return render(
    <ThemeProvider defaultTheme="light">
      <AppProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
}

describe('LandingPage (/)', () => {
  it('muestra mensaje principal, tres amenazas, ciclo de prevención y diferencia capacidades actuales vs futuras', () => {
    renderLanding('/');

    expect(
      screen.getByRole('heading', {
        name: /inteligencia territorial, en una sola lectura\./i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Inundaciones')).toBeInTheDocument();
    expect(screen.getByText('Deslizamientos')).toBeInTheDocument();
    expect(screen.getByText('Incendios de cobertura vegetal')).toBeInTheDocument();
    expect(
      screen.getByText(/datos → análisis → prevención → impacto/i),
    ).toBeInTheDocument();

    expect(screen.getByText(/disponible · base data-002/i)).toBeInTheDocument();
    expect(screen.getByText(/próxima fase · sim-001/i)).toBeInTheDocument();
  });

  it('navega hacia Panorama territorial y Consulta pública', async () => {
    const user = userEvent.setup();
    renderLanding('/');

    await user.click(
      screen.getByRole('link', { name: /abrir centro de análisis/i }),
    );
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /ir a consulta pública/i }));
    expect(await screen.findByRole('heading', { name: /consulta ciudadana agregada por zona y barrio/i })).toBeInTheDocument();
  });
});
