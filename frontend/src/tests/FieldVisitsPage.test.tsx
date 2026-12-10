import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { FieldVisitsPage } from '@/features/field-visits/FieldVisitsPage';

function makeFetchMock() {
  let currentStatus = 'pendiente';
  let currentVisit: Record<string, unknown> | null = null;

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (url.endsWith('/auth/session')) {
      return Response.json({
        user: { id: '101', email: 'official@baq.test', portal: 'government' },
        roles: ['official_manager'],
        permissions: ['field_visits:read', 'field_visits:write', 'field_visits:review'],
      });
    }
    if (url.endsWith('/auth/csrf')) return Response.json({ csrf_token: 'csrf-test' });

    if (url.includes('/visitas/indicadores')) {
      return new Response(
        JSON.stringify({
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
          snapshot_id: 'DATA-002-v1:test',
          resumen: {
            total_inmuebles: 910,
            inmuebles_pendientes: currentStatus === 'pendiente' ? 910 : 909,
            visitas_programadas: currentStatus === 'programada' ? 1 : 0,
            visitas_realizadas: currentStatus === 'revisada' ? 1 : 0,
            visitas_pendientes_revision: currentStatus === 'pendiente_revision' ? 1 : 0,
            visitas_revisadas: currentStatus === 'revisada' ? 1 : 0,
            visitas_canceladas: 0,
            total_registros_visita: currentVisit ? 1 : 0,
          },
          prioridades: { urgente: 39, alta: 181, media: 623, baja: 67 },
          calidad_datos: {
            recientes_sin_inspeccion: 39,
            datos_estructurales_incompletos: 124,
            discrepancias_geoespaciales: 153,
            urgentes_con_riesgo_bajo_o_no_evaluable: 18,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/visitas/pendientes')) {
      const onlyUrgent = url.includes('prioridad=urgente');
      const items = [
        {
          id_inmueble: 'INM-00351',
          barrio: 'El Porvenir',
          localidad: 'Suroccidente',
          id_zona: 'ZI-05',
          amenazas: ['inundacion'],
          tipo_amenaza_principal: 'inundacion',
          prioridad_inspeccion: 'urgente',
          motivo_inspeccion: 'Construcción reciente sin inspección válida',
          motivos_codigo: ['construcción_reciente_sin_inspección'],
          nivel_riesgo: 'bajo',
          puntaje_riesgo: 18,
          estado_evaluacion_riesgo: 'evaluable',
          ultima_visita_conocida: null,
          estado_gestion: currentStatus,
          visita_id: currentVisit ? (currentVisit.id as string) : null,
          fecha_programada: currentVisit ? (currentVisit.scheduled_at as string) : null,
          fecha_realizada: currentVisit ? (currentVisit.visited_at as string) : null,
          calidad: {
            estado_coordenadas: 'normal',
            estado_estructural_datos: 'completa',
            estado_social: 'completa',
            estado_temporal: 'normal',
            estado_geoespacial: 'zona_declarada_confirmada',
            motivos: ['construcción_reciente_sin_inspección'],
            estado_inspeccion: 'sin_registro',
            construccion_reciente: true,
            reciente_pendiente_inspeccion: true,
            prioridad_inspeccion: 'urgente',
          },
        },
        ...(onlyUrgent
          ? []
          : [
              {
                id_inmueble: 'INM-00099',
                barrio: 'La Esperanza',
                localidad: 'Suroriente',
                id_zona: 'ZI-01',
                amenazas: ['inundacion'],
                tipo_amenaza_principal: 'inundacion',
                prioridad_inspeccion: 'baja',
                motivo_inspeccion: 'Verificación territorial programada',
                motivos_codigo: [],
                nivel_riesgo: 'alto',
                puntaje_riesgo: 65,
                estado_evaluacion_riesgo: 'evaluable',
                ultima_visita_conocida: '2025-11-01',
                estado_gestion: 'pendiente',
                visita_id: null,
                fecha_programada: null,
                fecha_realizada: null,
                calidad: {
                  estado_coordenadas: 'normal',
                  estado_estructural_datos: 'completa',
                  estado_social: 'completa',
                  estado_temporal: 'normal',
                  estado_geoespacial: 'zona_declarada_confirmada',
                  motivos: [],
                  estado_inspeccion: 'vigente',
                  construccion_reciente: false,
                  reciente_pendiente_inspeccion: false,
                  prioridad_inspeccion: 'baja',
                },
              },
            ]),
      ];
      return new Response(
        JSON.stringify({
          items,
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
          paginacion: { pagina: 1, limite: 25, total: items.length },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/visitas') && method === 'POST') {
      currentStatus = 'programada';
      currentVisit = {
        id: 'VIS-TEST01',
        property_id: 'INM-00351',
        scheduled_at: '2026-12-20',
        visited_at: null,
        status: 'programada',
        inspection_priority: 'urgente',
        inspection_reason: 'Construcción reciente sin inspección válida',
        objective: 'Verificar estructura',
        planning_notes: '',
        technical_notes: '',
        recommendations: '',
        needs_specialist_review: false,
        hazard_signals: [],
        created_by: 'funcionario-local',
        created_at: '2026-12-10T10:00:00+00:00',
        updated_at: '2026-12-10T10:00:00+00:00',
        snapshot_id: 'DATA-002-v1:test',
        observations: [],
        events: [
          {
            id: 'EVT-1',
            visit_id: 'VIS-TEST01',
            event_type: 'programada',
            actor_id: 'funcionario-local',
            timestamp: '2026-12-10T10:00:00+00:00',
            reason: 'Verificar estructura',
          },
        ],
        inmueble: {
          id_inmueble: 'INM-00351',
          barrio: 'El Porvenir',
          localidad: 'Suroccidente',
          id_zona: 'ZI-05',
          tipo_amenaza: 'inundacion',
          uso: 'Residencial',
          material_predominante: 'Bloque/concreto',
          estado_estructural: 'Regular',
          tiene_alcantarillado: true,
          tiene_muro_contencion: false,
          ultima_visita_conocida: null,
          nivel_riesgo: 'bajo',
          puntaje_riesgo: 18,
          estado_evaluacion_riesgo: 'evaluable',
          calidad: null,
        },
      };
      return new Response(
        JSON.stringify({
          visita: currentVisit,
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/visitas/VIS-TEST01/finalizar') && method === 'POST') {
      currentStatus = 'pendiente_revision';
      currentVisit = {
        ...currentVisit,
        status: 'pendiente_revision',
        visited_at: '2026-12-20',
        observations: [
          {
            id: 'OBS-1',
            visit_id: 'VIS-TEST01',
            field_name: 'material_predominante',
            previous_value: 'Bloque/concreto',
            observed_value: 'desconocido',
            observation: 'Pendiente verificación',
            created_at: '2026-12-10T11:00:00+00:00',
          },
        ],
      };
      return new Response(
        JSON.stringify({
          visita: currentVisit,
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/visitas/VIS-TEST01')) {
      return new Response(
        JSON.stringify({
          visita: currentVisit,
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/visitas')) {
      return new Response(
        JSON.stringify({
          items: currentVisit ? [currentVisit] : [],
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
          paginacion: { pagina: 1, limite: 50, total: currentVisit ? 1 : 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/zonas')) {
      return new Response(
        JSON.stringify({
          type: 'FeatureCollection',
          features: [],
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/indicadores')) {
      return new Response(
        JSON.stringify({
          items: [],
          resumen: {
            inmuebles: 910,
            hogares: 1220,
            personas: 4560,
            evaluaciones: 929,
            evaluables: 891,
            no_evaluables: 38,
            pendientes: 0,
            niveles: { bajo: 663, moderado: 200, alto: 28, critico: 0 },
            prioridades_inspeccion: { urgente: 39, alta: 181, media: 623, baja: 67 },
            recientes_pendientes_inspeccion: 39,
          },
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
          paginacion: { pagina: 1, limite: 100, total: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/inmuebles')) {
      return new Response(
        JSON.stringify({
          items: [],
          meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
          paginacion: { pagina: 1, limite: 100, total: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ mensaje: 'No encontrado' }), { status: 404 });
  });
}

function renderFieldVisits() {
  return render(
    <ThemeProvider>
      <AppProvider>
        <MemoryRouter initialEntries={['/visitas-campo']}>
          <Routes>
            <Route path="/visitas-campo" element={<FieldVisitsPage />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
}

describe('FieldVisitsPage (BAQ Field)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('requiere sesión operativa y permite filtrar urgentes, programar y finalizar visita', async () => {
    const fetchMock = makeFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    renderFieldVisits();

    await screen.findByRole('heading', { name: /gestión de visitas de campo/i });
    expect(screen.getByText(/prioridad de inspección ≠ nivel de riesgo/i)).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('39').length).toBeGreaterThan(0));
    expect(screen.getAllByText('INM-00351').length).toBeGreaterThan(0);

    // Filtrar por prioridad urgente
    fireEvent.change(screen.getByLabelText('Prioridad de inspección'), {
      target: { value: 'urgente' },
    });
    await waitFor(() => {
      expect(screen.queryByText('INM-00099')).toBeNull();
    });

    // Programar visita
    fireEvent.click(screen.getAllByRole('button', { name: /programar/i })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Programación e historial de inspección');

    fireEvent.click(screen.getByRole('button', { name: /^programar visita$/i }));
    await screen.findByText(/visita VIS-TEST01 programada/i);

    // Abrir formulario de campo y verificar valores especiales (No observado / No aplica / Desconocido)
    fireEvent.click(screen.getByRole('button', { name: /abrir formulario de campo/i }));
    await screen.findByRole('heading', { name: /formulario técnico de campo/i });
    expect(screen.getAllByRole('option', { name: 'Desconocido' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('option', { name: 'No aplica' }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /finalizar visita/i }));
    await screen.findByText(/enviada a revisión técnica/i);
  });
});
