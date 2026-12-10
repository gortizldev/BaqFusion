import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { CopilotPage } from './CopilotPage';
import { CopilotSessionProvider } from './CopilotSession';
import { mockServerSession } from '@/tests/serverSessionMock';

const status = {
  estado: 'sin_verificar', mensaje: 'QVAC configurado.', snapshot: 'sandbox-version', id_solicitud: 'status',
};
const response = (payload: unknown, code = 200) => new Response(JSON.stringify(payload), {
  status: code, headers: { 'Content-Type': 'application/json' },
});

function open(role: 'funcionario' | 'publico' = 'funcionario', token = 'token-de-prueba') {
  mockServerSession(globalThis.fetch, { portal: role === 'publico' ? 'citizen' : 'government' });
  return render(
    <MemoryRouter>
      <AppProvider initialRole={role} initialToken={token}>
        <CopilotSessionProvider><CopilotPage /></CopilotSessionProvider>
      </AppProvider>
    </MemoryRouter>,
  );
}

function write(text: string) {
  fireEvent.change(screen.getByLabelText('Tu consulta'), { target: { value: text } });
}

afterEach(() => vi.unstubAllGlobals());

describe('BAQ Copilot', () => {
  it('muestra indisponibilidad y bloquea el envío sin producir una respuesta', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ ...status, estado: 'sin_configurar', mensaje: 'Falta la credencial de QVAC.' })));
    open();
    expect(await screen.findByText('Falta la credencial de QVAC.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar consulta' })).toBeDisabled();
    expect(screen.queryByLabelText('Evidencias consultadas')).not.toBeInTheDocument();
  });

  it('muestra un error de red y permite recuperar el estado', async () => {
    const fetch = vi.fn()
      .mockRejectedValueOnce(new TypeError('network error'))
      .mockResolvedValueOnce(response(status))
      .mockResolvedValueOnce(response({ mensaje: 'QVAC tardó demasiado en responder.' }, 504));
    vi.stubGlobal('fetch', fetch);
    open();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No se pudo conectar'));
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }));
    expect(await screen.findByText(status.mensaje)).toBeInTheDocument();
    write('Consulta de riesgo');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('QVAC tardó demasiado'));
    expect(screen.getByLabelText('Tu consulta')).toHaveValue('Consulta de riesgo');
  });

  it('cancela la solicitud activa y devuelve el foco al campo', async () => {
    let signal: AbortSignal | undefined | null;
    const fetch = vi.fn().mockResolvedValueOnce(response(status)).mockImplementationOnce(
      (_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
        signal = init.signal;
        signal?.addEventListener('abort', () => reject(new DOMException('Cancelada', 'AbortError')));
      }),
    );
    vi.stubGlobal('fetch', fetch);
    open();
    await screen.findByText(status.mensaje);
    write('Consulta cancelable');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }));
    expect(screen.getByRole('progressbar', { name: 'Procesando consulta' })).toBeInTheDocument();
    await waitFor(() => expect(signal).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar consulta' }));
    expect(signal?.aborted).toBe(true);
    expect(screen.getByRole('status')).toHaveTextContent('Consulta cancelada');
    expect(screen.getByLabelText('Tu consulta')).toHaveFocus();
  });

  it('conserva preguntas previas y presenta respuesta y evidencia como texto', async () => {
    const message = '<img src=x onerror=alert(1)>';
    const fetch = vi.fn().mockResolvedValueOnce(response(status)).mockResolvedValueOnce(response({
      id_solicitud: 'solicitud', respuesta: message, evidencias: [{
        id: 'E1', herramienta: 'consultar_alertas', modulo: 'BAQ Monitor', naturaleza: 'replay_sintetico',
        snapshot: 'sandbox-version', fecha_corte: '2026-12-01', datos: { id_zona: 'ZI-01' },
      }],
    })).mockResolvedValueOnce(response({ mensaje: 'QVAC no disponible.' }, 503));
    vi.stubGlobal('fetch', fetch);
    open();
    await screen.findByText(status.mensaje);
    write('¿Qué pasó en ZI-01?');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Replay sintético'));
    expect(screen.getByRole('link', { name: 'Abrir BAQ Monitor' })).toHaveAttribute('href', '/monitoreo');
    write('¿Y después?');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }));
    await waitFor(() => expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST'
      && String(init.body).includes('¿Y después?'))).toBe(true));
    const secondChat = fetch.mock.calls.find(([, init]) => init?.method === 'POST'
      && String(init.body).includes('¿Y después?'));
    expect(JSON.parse(String(secondChat?.[1]?.body))).toMatchObject({
      mensaje: '¿Y después?', preguntas_previas: ['¿Qué pasó en ZI-01?'],
    });
    const request = fetch.mock.calls.find(([url]) => String(url).endsWith('/copilot/chat'))?.[1];
    expect(request?.credentials).toBe('include');
    expect(new Headers(request?.headers).has('Authorization')).toBe(false);
    expect(new Headers(request?.headers).has('X-CSRF-Token')).toBe(true);
  });

  it('retira la sesión al recibir 401 y bloquea el perfil público', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/copilot/status')
      ? response({}, 401) : response(status));
    vi.stubGlobal('fetch', fetch);
    const page = open();
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => String(url).endsWith('/copilot/status'))).toBe(true));
    await waitFor(() => expect(screen.getByText(/inicia sesión con una cuenta que tenga el permiso/i)).toBeTruthy());
    page.unmount();
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
    await act(async () => { open('publico'); });
    expect(screen.getByText(/inicia sesión con una cuenta que tenga el permiso/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
