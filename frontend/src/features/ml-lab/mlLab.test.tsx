import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { MlLabPage } from './MlLabPage';
import { mockServerSession } from '@/tests/serverSessionMock';
import type { Metric, MlLab, ModelReport } from './types';

const metric = (mae: number): Metric => ({
  n: 20,
  mae,
  rmse: mae + 1,
  r2: mae < 4 ? 0.12 : -0.05,
  mean_error: -0.2,
  negative_predictions: 0,
  mae_before_clipping: mae,
  rmse_before_clipping: mae + 1,
});

const model = (mae: number, extra: Partial<ModelReport> = {}): ModelReport => ({
  params: { strategy: 'median' },
  train: metric(mae - 1),
  validation: metric(mae),
  test: metric(mae),
  test_batch_s: 0.01,
  single_median_s: 0.0005,
  fit_s: 0.4,
  test_by_threat: { inundacion: metric(mae), incendio_forestal: { ...metric(mae), n: 3, mae: null } },
  unseen_zones: { ...metric(mae + 0.5), zones: 2, min_test_per_zone: 2 },
  learning_curve: [{ n: 30, hasta: '2021-01-01', train_mae: mae - 1, validation_mae: mae }],
  convergence_warnings: [],
  poisson: null,
  permutation: null,
  ...extra,
});

const report: MlLab = {
  contrato: 'laboratorio-ml-v1',
  version: '1.0.0',
  operational_enabled: false,
  objetivo: 'Estimación experimental de viviendas afectadas por evento y zona.',
  variable_objetivo: 'viviendas_afectadas',
  auditoria: {
    n: 139,
    desde: '2015-05-03',
    hasta: '2026-09-30',
    dias: 81,
    dias_con_multiples_eventos: 58,
    pares_zona_dia_repetidos: 0,
    duplicados_exactos_sin_id: 0,
    por_amenaza: { inundacion: 61, deslizamiento: 55, incendio_forestal: 23 },
    por_zona: { 'ZI-01': 10, 'ZI-02': 12 },
    por_anio: { '2024': 15 },
    faltantes: {},
    etiquetas: {
      viviendas_afectadas: {
        min: 0,
        median: 2,
        max: 30,
        mean: 4.2,
        sample_variance: 12.5,
        histogram: { '0-5': 100 },
      },
    },
  },
  configuracion: {
    version: '1.0.0',
    seed: 20260917,
    mlp_sensitivity_seeds: [20260918, 20260919],
    train_fraction: 0.6,
    development_fraction: 0.2,
    validation_folds: 3,
    minimum_group_size: 2,
    minimum_mae_gain_fraction: 0.05,
    permutation_repeats: 7,
  },
  cortes: {
    train: { n: 85, desde: '2015-05-03', hasta: '2022-01-06', dias: 60, por_amenaza: {} },
    validation: { n: 27, desde: '2022-01-07', hasta: '2024-06-30', dias: 12, por_amenaza: {} },
    test: { n: 27, desde: '2024-07-01', hasta: '2026-09-30', dias: 9, por_amenaza: {} },
    refit: { n: 112, desde: '2015-05-03', hasta: '2024-06-30', dias: 72, por_amenaza: {} },
    folds: [
      {
        train: { n: 60, desde: '2015-05-03', hasta: '2020-01-01', dias: 30, por_amenaza: {} },
        validation: { n: 12, desde: '2020-01-02', hasta: '2021-01-01', dias: 4, por_amenaza: {} },
      },
    ],
  },
  modelos: {
    dummy: model(3.5),
    poisson: model(3.7, {
      poisson: {
        intercept_log: 1.2,
        coefficients: {
          'categorical__id_zona_ZI-01': { log: 0.2, multiplicador: 1.22 },
          'categorical__amenaza_inundacion': { log: -0.1, multiplicador: 0.9 },
        },
      },
    }),
    forest: model(3.9, {
      permutation: { precipitacion_mm: { mean: 0.8, std: 0.2 }, poblacion: { mean: 0.1, std: 0.05 } },
    }),
    mlp: model(4.1, { permutation: { poblacion: { mean: 0.3, std: 0.1 } } }),
  },
  candidatos: {
    dummy: [{ params: { strategy: 'median' }, seed: null, validation: metric(3.5), folds: [] }],
  },
  procedencia: {
    dataset_sha256: { 'eventos_ml.json': 'a'.repeat(64) },
    dataset_manifest_sha256: '89ae7864',
    fecha_corte: '2026-09-30',
    manifest_sha256: '412a8991',
    trained_at: '2026-12-09T20:26:50+00:00',
    dependencies: { python: '3.12.16', 'scikit-learn': '1.9.1' },
    run_s: 10.9,
  },
  graficas: [
    { id: 'objetivo', titulo: 'Distribución del objetivo sintético', alt: 'Histograma', disponible: true },
    { id: 'eventos-por-anio', titulo: 'Eventos sintéticos por año', alt: 'Barras', disponible: true },
    { id: 'comparacion-errores', titulo: 'Comparación de MAE y RMSE', alt: 'Barras', disponible: true },
    { id: 'observado-estimado', titulo: 'Observado frente a estimado', alt: 'Densidad', disponible: true },
    { id: 'residuos', titulo: 'Residuos de las estimaciones', alt: 'Histogramas', disponible: true },
    { id: 'error-por-amenaza', titulo: 'MAE de prueba por amenaza', alt: 'Barras', disponible: true },
    { id: 'aprendizaje-temporal', titulo: 'Curvas de aprendizaje temporal', alt: 'Líneas', disponible: true },
    { id: 'importancia-permutacion', titulo: 'Importancia por permutación', alt: 'Barras', disponible: true },
  ],
  limitaciones: ['La muestra y todos sus impactos son sintéticos.', 'Ningún candidato fue seleccionado.'],
};

function stubReport() {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/laboratorio-ml/graficas/')) {
      return new Response(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), {
        status: 200,
        headers: { 'Content-Type': 'image/png' },
      });
    }
    return Response.json(report);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function renderPage(token = '') {
  mockServerSession(globalThis.fetch, { authenticated: Boolean(token) });
  return render(
    <AppProvider initialToken={token}>
      <MlLabPage />
    </AppProvider>,
  );
}

beforeEach(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:grafica'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BAQ Intelligence Lab', () => {
  it('exige sesión operativa antes de consultar el informe', () => {
    const fetch = stubReport();
    renderPage();
    expect(screen.getByText(/El módulo requiere acceso operativo de funcionario/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('usa la sesión de servidor y muestra estado operativo deshabilitado', async () => {
    const fetch = stubReport();
    renderPage('token');
    expect(await screen.findByText('Panorama del experimento ML-001')).toBeInTheDocument();
    expect(screen.getByText('Deshabilitado')).toBeInTheDocument();
    expect(screen.getByText('Ningún candidato elegible')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/laboratorio-ml$/), expect.objectContaining({
      credentials: 'include', signal: expect.any(AbortSignal),
    }));
    await waitFor(() => expect(screen.getAllByAltText('Histograma').length).toBeGreaterThan(0));
  });

  it('recorre las pestañas con tablas y evidencia verificable', async () => {
    stubReport();
    renderPage('token');
    await screen.findByText('Panorama del experimento ML-001');

    const tabs = screen.getByRole('tablist');
    const resumen = screen.getByRole('tab', { name: 'Resumen experimental' });
    resumen.focus();
    fireEvent.keyDown(tabs, { key: 'ArrowRight' });
    const modelosTab = screen.getByRole('tab', { name: 'Comparación de modelos' });
    expect(modelosTab).toHaveAttribute('aria-selected', 'true');
    expect(modelosTab).toHaveFocus();
    expect(screen.getByText('Mejor MAE de prueba')).toBeInTheDocument();
    expect(screen.getAllByText('Mediana histórica (baseline)').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Validación y generalización' }));
    expect(screen.getByText('Zonas retenidas fuera del ajuste')).toBeInTheDocument();
    expect(screen.getAllByText('MAE de prueba por amenaza').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Explicabilidad' }));
    expect(screen.getByText('Coeficientes del modelo Poisson')).toBeInTheDocument();
    expect(screen.getAllByText('Importancia por permutación').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Evidencia y reproducibilidad' }));
    expect(screen.getByText('Procedencia del informe')).toBeInTheDocument();
    expect(screen.getByText('412a8991')).toBeInTheDocument();
    expect(screen.getByText(/La muestra y todos sus impactos son sintéticos/)).toBeInTheDocument();
  });

  it('limpia la sesión ante un rechazo de credencial', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(
      { codigo: 'no_autenticado', mensaje: 'Se requiere una credencial válida de funcionario.' },
      { status: 401 },
    )));
    renderPage('token-invalido');
    await waitFor(() => expect(screen.getByText(/sesión expiró|El módulo requiere acceso operativo de funcionario/i)).toBeTruthy());
  });
});
