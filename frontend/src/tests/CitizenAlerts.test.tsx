import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { AlertsPage } from '@/features/alerts/AlertsPage';
import { CitizenHomePage } from '@/features/citizen/CitizenHomePage';
import { CitizenAlertsPage } from '@/features/citizen/CitizenAlertsPage';
import { CitizenSessionProvider } from '@/features/citizen/CitizenSessionContext';

const DRILL_LABEL = 'SIMULACRO — BAQ Fusion. No corresponde a una emergencia real.';

function sessionFor(portal: 'government' | 'citizen') {
  return {
    user: {
      id: portal === 'citizen' ? '202' : '101',
      email: portal === 'citizen' ? 'citizen@baq.test' : 'official@baq.test',
      portal,
    },
    roles: [portal === 'citizen' ? 'citizen' : 'official_manager'],
    permissions: portal === 'citizen' ? ['territory:read']
      : ['alerts:read', 'alerts:create', 'alerts:send', 'alerts:manage'],
  };
}

function isAuth(path: string) {
  return path.endsWith('/auth/session') || path.endsWith('/auth/csrf');
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BAQ Citizen + BAQ Alerts', () => {
  it('muestra indicadores públicos agregados y explicación de privacidad suprimida en /ciudadano', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/session')) return Response.json(sessionFor('government'));
      if (url.endsWith('/auth/csrf')) return Response.json({ csrf_token: 'csrf-test' });
      if (url.includes('/public/indicadores')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id_zona: 'ZI-01',
                nombre_zona: 'Zona Sur',
                localidad: 'Localidad Norte',
                tipo_amenaza: 'inundacion',
                estado: 'suprimido',
                inmuebles: null,
                personas: null,
              },
            ],
            paginacion: { pagina: 1, limite: 100, total: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/public/zonas')) {
        return new Response(
          JSON.stringify({ type: 'FeatureCollection', features: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ThemeProvider>
        <AppProvider>
        <MemoryRouter initialEntries={['/ciudadano']}>
          <CitizenSessionProvider>
            <Routes>
              <Route path="/ciudadano" element={<CitizenHomePage />} />
            </Routes>
          </CitizenSessionProvider>
        </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );

    await screen.findByText(/Cifras suprimidas por privacidad/i);
    expect(
      fetchMock.mock.calls
        .filter(([url]) => !isAuth(new URL(String(url), 'http://127.0.0.1:8002').pathname))
        .every(([url]) => String(url).includes('/api/v1/public/')),
    ).toBe(true);
  });

  it('exige previsualización y confirmación manual antes de enviar en /alertas', async () => {
    let createdCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.endsWith('/auth/session')) return Response.json(sessionFor('government'));
      if (url.endsWith('/auth/csrf')) return Response.json({ csrf_token: 'csrf-test' });
      if (url.endsWith('/alertas') && method === 'GET') {
        return new Response(
          JSON.stringify({
            items: [],
            resumen: {
              total_alertas: createdCount,
              total_entregas: createdCount * 2,
              recepciones_confirmadas: 0,
              lecturas_confirmadas: 0,
              conexiones_activas: 2,
            },
            etiqueta_simulacro_obligatoria: DRILL_LABEL,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/alertas/destinatarios')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                citizen_id: 'ciudadano-a',
                display_label: 'Dispositivo ciudadano-a',
                locality: 'Riomar',
                zone_id: null,
                consent_enabled: true,
                session_revoked: false,
                updated_at: '2026-12-10T10:00:00+00:00',
                conexiones_activas: 1,
                conectado_sse: true,
              },
            ],
            conexiones_activas_totales: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/alertas') && method === 'POST') {
        createdCount += 1;
        return new Response(
          JSON.stringify({
            enviadas: 1,
            alerta: {
              id: 'ALT-TEST1',
              title: 'Simulacro Riomar',
              message: 'Mensaje de prueba simulacro preventivo.',
              level: 'preventiva',
              locality: 'Riomar',
              zone_id: null,
              drill_label: DRILL_LABEL,
              source_context: { origen: 'manual' },
              status: 'enviada',
              created_by: 'funcionario-local',
              created_at: '2026-12-10T10:00:00+00:00',
              sent_at: '2026-12-10T10:00:00+00:00',
              resumen_entregas: { total: 1, pendientes: 1, recibidas: 0, leidas: 0 },
              entregas: [],
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/alertas/ALT-TEST1')) {
        return new Response(
          JSON.stringify({
            alerta: {
              id: 'ALT-TEST1',
              title: 'Simulacro Riomar',
              message: 'Mensaje de prueba simulacro preventivo.',
              level: 'preventiva',
              locality: 'Riomar',
              zone_id: null,
              drill_label: DRILL_LABEL,
              source_context: { origen: 'manual' },
              status: 'enviada',
              created_by: 'funcionario-local',
              created_at: '2026-12-10T10:00:00+00:00',
              sent_at: '2026-12-10T10:00:00+00:00',
              resumen_entregas: { total: 1, pendientes: 1, recibidas: 0, leidas: 0 },
              entregas: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ThemeProvider>
        <AppProvider>
          <MemoryRouter initialEntries={['/alertas']}>
            <Routes>
              <Route path="/alertas" element={<AlertsPage />} />
            </Routes>
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );

    await screen.findByRole('heading', {
      name: /centro operativo de simulacros territoriales/i,
    });
    expect(screen.getAllByText(new RegExp(DRILL_LABEL, 'i')).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Título de la alerta'), {
      target: { value: 'Simulacro Riomar' },
    });
    fireEvent.change(screen.getByLabelText('Mensaje ciudadano'), {
      target: { value: 'Mensaje de prueba simulacro preventivo.' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /previsualizar alerta antes de enviar/i }),
    );
    await screen.findByText(/confirmación previa de envío/i);
    expect(createdCount).toBe(0);

    fireEvent.click(
      screen.getByRole('button', { name: /confirmar envío de simulacro/i }),
    );
    await waitFor(() => expect(createdCount).toBe(1));
  });

  it('permite conectar ciudadano y marcar alerta recibida como leída', async () => {
    let deliveryStatus = 'pendiente';
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.endsWith('/auth/session')) return Response.json(sessionFor('citizen'));
      if (url.endsWith('/auth/csrf')) return Response.json({ csrf_token: 'csrf-test' });
      if (url.includes('/ciudadano/perfil')) {
        return new Response(
          JSON.stringify({
            perfil: {
              citizen_id: 'ciudadano-a',
              display_label: 'Dispositivo ciudadano-a',
              locality: 'Riomar',
              zone_id: null,
              consent_enabled: true,
              session_revoked: false,
              updated_at: '2026-12-10T10:00:00+00:00',
            },
            localidad_snapshot: 'Localidad Norte',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/ciudadano/alertas/stream')) {
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode('event: connected\ndata: {"status":"connected"}\n\n'));
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }
      if (url.includes('/recibir') && method === 'POST') {
        deliveryStatus = 'recibida';
        return new Response(
          JSON.stringify({
            entrega: {
              delivery_id: 'DEL-1',
              delivery_status: 'recibida',
              delivery_created_at: '2026-12-10T10:00:00+00:00',
              received_at: '2026-12-10T10:00:01+00:00',
              read_at: null,
              alert: {
                id: 'ALT-1',
                title: 'Simulacro Activo',
                message: 'Aviso preventivo para Riomar.',
                level: 'preventiva',
                locality: 'Riomar',
                zone_id: null,
                drill_label: DRILL_LABEL,
                source_context: { origen: 'manual' },
                status: 'enviada',
                created_by: 'funcionario-local',
                created_at: '2026-12-10T10:00:00+00:00',
                sent_at: '2026-12-10T10:00:00+00:00',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/leer') && method === 'POST') {
        deliveryStatus = 'leida';
        return new Response(
          JSON.stringify({
            entrega: {
              delivery_id: 'DEL-1',
              delivery_status: 'leida',
              delivery_created_at: '2026-12-10T10:00:00+00:00',
              received_at: '2026-12-10T10:00:01+00:00',
              read_at: '2026-12-10T10:00:05+00:00',
              alert: {
                id: 'ALT-1',
                title: 'Simulacro Activo',
                message: 'Aviso preventivo para Riomar.',
                level: 'preventiva',
                locality: 'Riomar',
                zone_id: null,
                drill_label: DRILL_LABEL,
                source_context: { origen: 'manual' },
                status: 'enviada',
                created_by: 'funcionario-local',
                created_at: '2026-12-10T10:00:00+00:00',
                sent_at: '2026-12-10T10:00:00+00:00',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/ciudadano/alertas')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                delivery_id: 'DEL-1',
                delivery_status: deliveryStatus,
                delivery_created_at: '2026-12-10T10:00:00+00:00',
                received_at: null,
                read_at: null,
                alert: {
                  id: 'ALT-1',
                  title: 'Simulacro Activo',
                  message: 'Aviso preventivo para Riomar.',
                  level: 'preventiva',
                  locality: 'Riomar',
                  zone_id: null,
                  drill_label: DRILL_LABEL,
                  source_context: { origen: 'manual' },
                  status: 'enviada',
                  created_by: 'funcionario-local',
                  created_at: '2026-12-10T10:00:00+00:00',
                  sent_at: '2026-12-10T10:00:00+00:00',
                },
              },
            ],
            no_leidas: 1,
            etiqueta_simulacro_obligatoria: DRILL_LABEL,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ThemeProvider>
        <AppProvider>
        <MemoryRouter initialEntries={['/ciudadano/alertas']}>
          <CitizenSessionProvider>
            <Routes>
              <Route path="/ciudadano/alertas" element={<CitizenAlertsPage />} />
            </Routes>
          </CitizenSessionProvider>
        </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );

    await screen.findByText('Simulacro Activo');
    const readBtn = await screen.findByRole('button', { name: /marcar como leída/i });
    fireEvent.click(readBtn);

    await waitFor(() => expect(deliveryStatus).toBe('leida'));
    await screen.findByText('Leída');
  });
});
