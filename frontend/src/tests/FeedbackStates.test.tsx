import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { InsufficientDataState } from '@/components/feedback/InsufficientDataState';
import { LoadingState } from '@/components/feedback/LoadingState';

describe('Estados de carga, error, vacío e información insuficiente', () => {
  it('renderiza LoadingState con rol status accesible', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent(/cargando información territorial/i);
  });

  it('renderiza ErrorState con rol alert y ejecuta onRetry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(<ErrorState onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renderiza EmptyState y ejecuta acción de restablecimiento', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();

    render(<EmptyState onReset={onReset} />);
    expect(
      screen.getByText(/no hay registros disponibles para esta selección/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('renderiza InsufficientDataState con rol status y acción de retorno', async () => {
    const user = userEvent.setup();
    const onReview = vi.fn();

    render(<InsufficientDataState onReviewConfidence={onReview} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /información insuficiente/i,
    );

    await user.click(screen.getByRole('button', { name: /volver a vista activa/i }));
    expect(onReview).toHaveBeenCalledTimes(1);
  });
});
