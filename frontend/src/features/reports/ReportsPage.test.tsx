import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/apiClient';
import { ReportsPage } from './ReportsPage';
import { downloadReport, loadReports, requestReport, type ReportsCatalog } from './service';

vi.mock('./service', () => ({ loadReports: vi.fn(), requestReport: vi.fn(), downloadReport: vi.fn() }));

const appState = vi.hoisted(() => ({
  role: 'funcionario' as 'funcionario' | 'publico',
  permissions: new Set<string>(['reports:read']),
  clearSession: vi.fn(),
  logout: vi.fn(async () => undefined),
  session: null,
}));

vi.mock('@/app/providers/AppContext', () => ({
  useAppContext: () => appState,
}));

const catalog: ReportsCatalog = {
  snapshot: 'snapshot-test', fecha_corte: '2026-12-09', aviso: 'Datos sintéticos de demostración.',
  puede_generar: true, version_optimizacion: null,
  informes: [
    { tipo: 'diagnostico', titulo: 'Diagnóstico territorial', descripcion: 'Distribución del riesgo',
      contenido: ['Riesgo por zona'], exportacion: 'ranking' },
    { tipo: 'inmueble', titulo: 'Ficha técnica de inmueble', descripcion: 'Evaluación operativa',
      contenido: ['BAQ Explain'], exportacion: null },
  ],
  zonas: [{ id_zona: 'ZI-01', nombre: 'Zona', localidad: 'Localidad', amenazas: ['inundacion'], id_plan: null }],
};

function renderPage(role: 'funcionario' | 'publico' = 'funcionario') {
  appState.role = role;
  appState.permissions = new Set(role === 'funcionario' ? ['reports:read'] : []);
  return render(<MemoryRouter><ReportsPage /></MemoryRouter>);
}

afterEach(() => { vi.resetAllMocks(); appState.permissions = new Set(['reports:read']); });

describe('BAQ Reports', () => {
  it('exporta ranking con filtros y descarga el archivo devuelto', async () => {
    vi.mocked(loadReports).mockResolvedValue(catalog);
    const file = { blob: new Blob(['csv']), filename: 'report.csv' };
    vi.mocked(requestReport).mockResolvedValue(file);
    const user = userEvent.setup();
    renderPage();
    await user.selectOptions(await screen.findByLabelText('Zona'), 'ZI-01');
    await user.selectOptions(screen.getByLabelText('Amenaza'), 'inundacion');
    await user.selectOptions(screen.getByLabelText('Nivel de riesgo del CSV'), 'alto');
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(requestReport).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'ranking', snapshot: 'snapshot-test', id_zona: 'ZI-01', amenaza: 'inundacion', nivel: 'alto',
    }), 'csv', expect.any(AbortSignal));
    expect(downloadReport).toHaveBeenCalledWith(file);
  });

  it('muestra el error del servidor y oculta CSV en la ficha individual', async () => {
    vi.mocked(loadReports).mockResolvedValue(catalog);
    vi.mocked(requestReport).mockRejectedValue(new ApiError(404, 'El recurso solicitado no existe.'));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('radio', { name: 'Ficha técnica de inmueble' }));
    expect(screen.queryByRole('button', { name: 'Exportar CSV' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Identificador del inmueble'), 'id-desconocido');
    await user.click(screen.getByRole('button', { name: 'Generar PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El recurso solicitado no existe.');
    expect(downloadReport).not.toHaveBeenCalled();
  });

  it('protege el catálogo en el perfil público', () => {
    renderPage('publico');
    expect(screen.getByRole('alert')).toHaveTextContent('requiere acceso operativo');
    expect(loadReports).not.toHaveBeenCalled();
  });
});
