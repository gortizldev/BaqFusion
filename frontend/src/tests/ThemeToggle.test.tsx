import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

describe('ThemeProvider y ThemeToggle (modo claro y oscuro)', () => {
  it('cambia entre modo claro y oscuro y persiste la preferencia', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider defaultTheme="light">
        <ThemeToggle />
      </ThemeProvider>,
    );

    expect(document.documentElement).not.toHaveClass('dark');

    const darkBtn = screen.getByRole('button', { name: /tema oscuro/i });
    await user.click(darkBtn);

    expect(document.documentElement).toHaveClass('dark');
    expect(window.localStorage.getItem('baq-fusion-theme')).toBe('dark');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');

    const lightBtn = screen.getByRole('button', { name: /tema claro/i });
    await user.click(lightBtn);

    expect(document.documentElement).not.toHaveClass('dark');
    expect(window.localStorage.getItem('baq-fusion-theme')).toBe('light');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
