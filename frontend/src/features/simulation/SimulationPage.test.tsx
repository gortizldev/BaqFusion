import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SimulationWorkspace } from './SimulationPage';
import { adaptResponse } from './adapters';
import { initialConfiguration, scenarios, validateConfiguration } from './configuration';
import { replaySimulation, type RunResult } from './service';
import type { TwinResponseV1 } from './types';

vi.mock('./ComparisonMap', () => ({ ComparisonMap: () => <p>Mapa de prueba</p> }));

describe('BAQ Twin', () => {
  it('reproduce un caso y otro perfil mediante el teclado, con estado desactualizado', async () => {
    const user = userEvent.setup();
    render(<SimulationWorkspace />);
    await user.tab();
    expect(document.activeElement).toHaveTextContent('Snapshot');
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('combobox', { name: 'Caso precalculado' })).toHaveFocus();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Caso precalculado' }), 'multiamenaza');
    const run = screen.getByRole('button', { name: 'Simular escenario' });
    run.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Mitigación multiamenaza' })).toBeVisible();
    const metrics = screen.getByRole('region', { name: 'Indicadores comparativos' });
    expect(within(metrics).getByText('714')).toBeVisible();
    expect(within(metrics).getAllByText('11')).toHaveLength(2);
    expect(within(metrics).getByText('No aplica')).toBeVisible();
    expect(within(metrics).getByText(/Cero evaluaciones críticas/)).toBeVisible();
    expect(within(metrics).getByText(/Líneas pendientes: 3/)).toBeVisible();
    expect(within(metrics).getByText(/38 → 38/)).toBeVisible();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Perfil de efecto' }), 'optimista');
    expect(screen.getByText(/Resultados desactualizados/)).toBeVisible();
    await user.click(run);
    expect(await screen.findByText(/Perfil optimista/)).toBeVisible();
    expect(screen.queryByText(/Resultados desactualizados/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Restablecer escenario' }));
    expect(screen.queryByRole('region', { name: 'Indicadores comparativos' })).toBeNull();
  });

  it('muestra la selección vacía inicial y el estado sin conexión para una combinación sin fixture', async () => {
    const user = userEvent.setup();
    render(<SimulationWorkspace />);
    expect(screen.getByRole('heading', { name: /Estado inicial · ZI-05/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Simular escenario' }));
    expect(await screen.findByRole('region', { name: 'Indicadores comparativos' })).toBeVisible();
    await user.click(screen.getByRole('checkbox', { name: /control de inundación/i }));
    await user.click(screen.getByRole('button', { name: 'Simular escenario' }));
    expect(await screen.findByText(/requiere un backend conectado/)).toBeVisible();
    expect(screen.getByText(/Resultados desactualizados/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Control de inundación' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Indicadores comparativos' })).toBeNull();
  });

  it('actualiza el estado inicial y el ámbito al cambiar de zona con un resultado previo', async () => {
    const user = userEvent.setup();
    render(<SimulationWorkspace />);
    await user.click(screen.getByRole('button', { name: 'Simular escenario' }));
    expect(await screen.findByRole('region', { name: 'Indicadores comparativos' })).toBeVisible();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Zona territorial' }), 'ZF-01');
    expect(screen.getByRole('heading', { name: 'Estado inicial · ZF-01' })).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Incendios vegetales' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Inundaciones' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: /Gestión de vegetación/ })).not.toBeChecked();
    expect(screen.queryByRole('region', { name: 'Indicadores comparativos' })).toBeNull();
    expect(screen.getByText(/Resultados desactualizados/)).toBeVisible();
  });

  it('muestra carga y error, e ignora respuestas de ejecuciones restablecidas', async () => {
    const user = userEvent.setup();
    let resolve!: (value: RunResult) => void;
    const service = vi.fn()
      .mockImplementationOnce(() => new Promise<RunResult>((done) => { resolve = done; }))
      .mockRejectedValueOnce(new Error('Fuente no disponible'));
    render(<SimulationWorkspace service={service} />);
    await user.click(screen.getByRole('button', { name: 'Simular escenario' }));
    expect(screen.getByText('Recuperando comparaciones verificadas.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Restablecer escenario' }));
    const outcome = await replaySimulation(initialConfiguration);
    await act(async () => resolve(outcome));
    expect(screen.queryByRole('region', { name: 'Indicadores comparativos' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Simular escenario' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Fuente no disponible');
  });

  it('valida la amenaza y rechaza candidatas ajenas al ámbito', async () => {
    const user = userEvent.setup();
    render(<SimulationWorkspace />);
    await user.click(screen.getByRole('checkbox', { name: 'Inundaciones' }));
    expect(screen.getByRole('button', { name: 'Simular escenario' })).toBeDisabled();
    expect(screen.getByText('Medidas seleccionadas (0)')).toBeVisible();
    expect(validateConfiguration({ ...initialConfiguration, zone: 'ZI-01' })).toMatch(/deben corresponder/);
    await expect(replaySimulation({ ...initialConfiguration, measures: ['inventada'] })).rejects.toThrow(/deben corresponder/);
  });

  it('conserva los costos nulos y usa valores de perfiles precalculados distintos', async () => {
    const low = await replaySimulation({ ...initialConfiguration, profile: 'conservador' });
    const high = await replaySimulation({ ...initialConfiguration, profile: 'optimista' });
    if (low.kind !== 'ready' || high.kind !== 'ready') throw new Error('Fixture ausente');
    expect(low.data.indicators.costos.costo_total_cop).toBeNull();
    expect(low.data.metadata.intervenciones[0].costo.cantidad).toBeNull();
    expect(low.data.indicators.reduccion_criticas.relativa_pct).toBeNull();
    expect(low.data.indicators.indice.reduccion_absoluta).toBeLessThan(high.data.indicators.indice.reduccion_absoluta!);
    expect(high.data.comparisons).toHaveLength(929);
    const control = await replaySimulation(scenarios[0].config);
    expect(control.kind).toBe('ready');
    await expect(replaySimulation({ ...initialConfiguration, measures: [] })).resolves.toMatchObject({ kind: 'unsupported' });
  });

  it('adapta el DTO v1 preservando nulos, conteos únicos y metadatos', () => {
    const response: TwinResponseV1 = {
      escenario_hipotetico: true,
      solicitud: { id_plan: 'test', ids_intervencion: ['test'], version_configuracion: 'test' },
      supuestos: ['Hipótesis de prueba'], cambios: [],
      inmuebles_bajan_nivel: 0, personas_bajan_nivel: null, inmuebles_criticos_antes: 0, inmuebles_criticos_despues: 0,
      meta: { version_contrato: '1.0.0', fecha_corte: '2026-12-09', datos_sinteticos: true },
    };
    expect(adaptResponse(response)).toEqual({
      hypothetical: true, request: response.solicitud, assumptions: response.supuestos, changes: [],
      improvedProperties: 0, peopleWithLowerLevel: null, criticalProperties: { before: 0, after: 0 }, source: response.meta,
    });
  });
});
