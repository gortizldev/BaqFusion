import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HazardSelector } from '@/components/hazards/HazardSelector';
import { IndicatorCard } from '@/components/indicators/IndicatorCard';
import { RiskLegend } from '@/components/indicators/RiskLegend';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';

describe('Componentes de riesgo, amenazas e indicadores', () => {
  it('renderiza etiqueta textual, icono y puntaje en RiskLevelBadge incluyendo Sin evaluación', () => {
    const { container, rerender } = render(<RiskLevelBadge level="critico" score={86} />);

    expect(screen.getByText('Crítico')).toBeInTheDocument();
    expect(screen.getByText(/86\/100/)).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    rerender(<RiskLevelBadge level="sin_evaluacion" />);
    expect(screen.getByText('Sin evaluación')).toBeInTheDocument();
  });

  it('aclara en RiskLegend los cinco estados y que el puntaje no es probabilidad calibrada', () => {
    render(<RiskLegend />);

    expect(screen.getByText('Crítico')).toBeInTheDocument();
    expect(screen.getByText('Alto')).toBeInTheDocument();
    expect(screen.getByText('Moderado')).toBeInTheDocument();
    expect(screen.getByText('Bajo')).toBeInTheDocument();
    expect(screen.getByText('Sin evaluación')).toBeInTheDocument();
    expect(
      screen.getByText(/no representa una probabilidad calibrada de desastre/i),
    ).toBeInTheDocument();
  });

  it('expone las tres amenazas y vista consolidada en HazardSelector', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<HazardSelector value="all" onChange={onChange} />);

    const floodBtn = screen.getByRole('button', { name: /inundaciones/i });
    const landslideBtn = screen.getByRole('button', { name: /deslizamientos/i });
    const wildfireBtn = screen.getByRole('button', {
      name: /incendios de cobertura vegetal/i,
    });

    expect(floodBtn).toHaveAttribute('aria-pressed', 'false');
    expect(landslideBtn).toHaveAttribute('aria-pressed', 'false');
    expect(wildfireBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(landslideBtn);
    expect(onChange).toHaveBeenCalledWith('landslide');
  });

  it('despliega ayuda contextual accesible en IndicatorCard con procedencia', async () => {
    const user = userEvent.setup();
    render(
      <IndicatorCard
        indicator={{
          id: 'test-ind',
          label: 'Inmuebles evaluados',
          value: 910,
          helperText: 'Referencia estática',
          description: 'Explicación en español sencillo para el indicador.',
          provenance: 'data_002_static',
          provenanceLabel: 'DATA-002',
          isDemo: false,
        }}
      />,
    );

    expect(screen.getByText('910')).toBeInTheDocument();
    expect(screen.getByText('DATA-002')).toBeInTheDocument();

    const helpBtn = screen.getByRole('button', {
      name: /ayuda contextual: inmuebles evaluados/i,
    });
    expect(helpBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(helpBtn);
    expect(helpBtn).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByText('Explicación en español sencillo para el indicador.'),
    ).toBeInTheDocument();
  });
});
