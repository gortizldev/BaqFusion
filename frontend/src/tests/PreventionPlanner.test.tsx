import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import type { UserRole } from '@/types/domain';

vi.mock('@/features/map-explorer/MapCanvas', () => ({
  MapCanvas: ({
    onSelectEntity,
    zones,
  }: {
    onSelectEntity: (e: { kind: 'zona' | 'inmueble'; id: string }) => void;
    zones: { features: Array<{ properties: { id_zona: string } }> };
  }) => (
    <div data-testid="mock-planner-map">
      <span>Zonas mapa: {zones.features.length}</span>
      <button
        type="button"
        onClick={() => onSelectEntity({ kind: 'inmueble', id: 'INM-0001' })}
      >
        Simular clic INM-0001
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function AppRoutesView() {
  return useRoutes(appRoutes);
}

const META = {
  version_contrato: '1.0.0',
  datos_sinteticos: true,
  fecha_corte: '2026-12-09',
  fuentes: [{ conjunto: 'DATA-002', version: 'snap-01', fecha_corte: '2026-12-09' }],
};

function buildApiMock(options?: {
  failStatus?: number;
  disconnectOnPreview?: boolean;
  previewBlockers?: string[];
}) {
  const catalogResponse = {
    snapshot: 'snap-01',
    cutoff: '2026-12-09',
    baseline: [
      {
        id_inmueble: 'INM-0001',
        id_zona: 'ZI-05',
        tipo_amenaza: 'inundacion',
        puntaje_antes: 68.64,
        puntaje_despues: null,
        nivel_antes: 'alto',
        nivel_despues: null,
        motivo_evaluacion: null,
        componentes_modificados: {},
        intervenciones: [],
        supuestos_aplicados: [],
      },
      {
        id_inmueble: 'INM-0200',
        id_zona: 'ZD-01',
        tipo_amenaza: 'deslizamiento',
        puntaje_antes: 64.2,
        puntaje_despues: null,
        nivel_antes: 'alto',
        nivel_despues: null,
        motivo_evaluacion: null,
        componentes_modificados: {},
        intervenciones: [],
        supuestos_aplicados: [],
      },
    ],
    candidates: [
      {
        id_intervencion: 'INT-ZI05-1',
        id_medida: 'control_inundacion',
        id_zona: 'ZI-05',
        tipo_amenaza: 'inundacion',
        alcance: 'compartida',
        estado: 'aplicable',
        incompatible_con: ['INT-ZI05-ALT'],
        inmuebles_objetivo: ['INM-0001', 'INM-0002'],
        informacion_para_ejecucion: [],
        costo: {
          estado: 'conocido',
          cantidad: 1,
          unidad: 'obra',
          costo_unitario_cop: 120000000,
          costo_estimado_cop: 120000000,
        },
        id_plan: 'PLAN-ZI-05-INU',
      },
      {
        id_intervencion: 'INT-ZI05-ALT',
        id_medida: 'reubicacion',
        id_zona: 'ZI-05',
        tipo_amenaza: 'inundacion',
        alcance: 'individual',
        estado: 'requiere_revision_tecnica',
        incompatible_con: ['INT-ZI05-1'],
        inmuebles_objetivo: ['INM-0001'],
        informacion_para_ejecucion: ['Validación social y predio receptor'],
        costo: {
          estado: 'pendiente',
          cantidad: null,
          unidad: null,
          costo_unitario_cop: null,
          costo_estimado_cop: null,
        },
        id_plan: 'PLAN-ZI-05-INU',
      },
      {
        id_intervencion: 'INT-ZD01-1',
        id_medida: 'estabilidad',
        id_zona: 'ZD-01',
        tipo_amenaza: 'deslizamiento',
        alcance: 'compartida',
        estado: 'aplicable',
        incompatible_con: [],
        inmuebles_objetivo: ['INM-0200'],
        informacion_para_ejecucion: [],
        costo: {
          estado: 'conocido',
          cantidad: 1,
          unidad: 'obra',
          costo_unitario_cop: 85000000,
          costo_estimado_cop: 85000000,
        },
        id_plan: 'PLAN-ZD-01-DES',
      },
    ],
    coordinates: {
      'INM-0001': [-74.782, 10.952],
      'INM-0200': [-74.812, 11.011],
    },
    zones: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[-74.79, 10.95], [-74.78, 10.95], [-74.78, 10.96], [-74.79, 10.95]]],
          },
          properties: {
            id_zona: 'ZI-05',
            tipo_amenaza: 'inundacion',
            nombre_zona: 'Cuenca Sur ZI-05',
            localidad: 'Suroriente',
            elemento: 'zona',
            nivel_amenaza: 'alta',
          },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[-74.82, 11.01], [-74.81, 11.01], [-74.81, 11.02], [-74.82, 11.01]]],
          },
          properties: {
            id_zona: 'ZD-01',
            tipo_amenaza: 'deslizamiento',
            nombre_zona: 'Ladera ZD-01',
            localidad: 'Riomar',
            elemento: 'zona',
            nivel_amenaza: 'alta',
          },
        },
      ],
    },
    estrategias: [
      {
        id_estrategia: 'inundacion:mitigar:compartida',
        id_zona: 'ZI-05',
        tipo_amenaza: 'inundacion',
        categoria: 'mitigar',
        alcance: 'compartida',
        nombre: 'Mitigación de alcance compartido',
        tipos: [
          {
            id_medida: 'control_inundacion',
            nombre: 'Control de inundación',
            descripcion: 'Obra de drenaje y retención en sector.',
            componente: 'amenaza',
          },
        ],
        candidatas: 1,
        elegibles: 1,
        requieren_validacion: 0,
        restricciones: ['Requiere verificación hidráulica'],
        validaciones: ['Cota de terreno'],
        cobertura: { inmuebles: 2, personas: 9 },
        costos: { subtotal_conocido_cop: 120000000, lineas_pendientes: 0, lineas_conocidas: 1 },
      },
      {
        id_estrategia: 'deslizamiento:mitigar:compartida',
        id_zona: 'ZD-01',
        tipo_amenaza: 'deslizamiento',
        categoria: 'mitigar',
        alcance: 'compartida',
        nombre: 'Estabilización de ladera',
        tipos: [
          {
            id_medida: 'estabilidad',
            nombre: 'Estabilidad de ladera',
            descripcion: 'Contención geotécnica preventiva.',
            componente: 'vulnerabilidad_fisica',
          },
        ],
        candidatas: 1,
        elegibles: 1,
        requieren_validacion: 0,
        restricciones: [],
        validaciones: [],
        cobertura: { inmuebles: 1, personas: 4 },
        costos: { subtotal_conocido_cop: 85000000, lineas_pendientes: 0, lineas_conocidas: 1 },
      },
    ],
  };

  const plansResponse = {
    items: [
      {
        id_plan: 'PLAN-ZI-05-INU',
        id_zona: 'ZI-05',
        tipo_amenaza: 'inundacion',
        orden: 1,
        justificacion: 'Prioridad 1 en PLAN-001 por concentración en riesgo alto.',
        estado: 'propuesto',
        inmuebles_cubiertos: 2,
        personas_cubiertas: 9,
        intervenciones: [
          {
            id_intervencion: 'INT-ZI05-1',
            id_zona: 'ZI-05',
            tipo_amenaza: 'inundacion',
            tipo: 'mitigar',
            descripcion: 'Control hidráulico en cauce.',
            justificacion: 'Reduce amenaza hídrica en inmuebles críticos y altos.',
            inmuebles_objetivo: ['INM-0001', 'INM-0002'],
            personas_cubiertas: 9,
            costo_estimado_cop: 120000000,
            incompatible_con: ['INT-ZI05-ALT'],
            supuestos: ['Mantenimiento periódico'],
            detalle_candidata: {
              estado: 'aplicable',
              restricciones: ['Requiere verificación hidráulica'],
              dependencias: [],
              informacion_para_ejecucion: [],
              revision_profesional: false,
              posicion_riesgo: 1,
              estado_seleccion: 'candidata',
              estado_costo: 'conocido',
              costo_unitario_cop: 120000000,
            },
          },
          {
            id_intervencion: 'INT-ZI05-ALT',
            id_zona: 'ZI-05',
            tipo_amenaza: 'inundacion',
            tipo: 'reubicar',
            descripcion: 'Reubicación preventiva hipotética.',
            justificacion: 'Alternativa cuando la mitigación hidráulica no sea viable.',
            inmuebles_objetivo: ['INM-0001'],
            personas_cubiertas: null,
            costo_estimado_cop: null,
            incompatible_con: ['INT-ZI05-1'],
            supuestos: ['Predio receptor disponible'],
            detalle_candidata: {
              estado: 'requiere_revision_tecnica',
              restricciones: ['Incompatible con intervención física en el mismo predio'],
              dependencias: [],
              informacion_para_ejecucion: ['Validación social y predio receptor'],
              revision_profesional: true,
              posicion_riesgo: 2,
              estado_seleccion: 'candidata',
              estado_costo: 'pendiente',
              costo_unitario_cop: null,
            },
          },
        ],
      },
      {
        id_plan: 'PLAN-ZD-01-DES',
        id_zona: 'ZD-01',
        tipo_amenaza: 'deslizamiento',
        orden: 2,
        justificacion: 'Prioridad 2 por pendiente en ladera ZD-01.',
        estado: 'propuesto',
        inmuebles_cubiertos: 1,
        personas_cubiertas: 4,
        intervenciones: [
          {
            id_intervencion: 'INT-ZD01-1',
            id_zona: 'ZD-01',
            tipo_amenaza: 'deslizamiento',
            tipo: 'mitigar',
            descripcion: 'Obra de contención preventiva.',
            justificacion: 'Reduce vulnerabilidad física en ladera.',
            inmuebles_objetivo: ['INM-0200'],
            personas_cubiertas: 4,
            costo_estimado_cop: 85000000,
            incompatible_con: [],
            supuestos: [],
            detalle_candidata: {
              estado: 'aplicable',
              restricciones: [],
              dependencias: [],
              informacion_para_ejecucion: [],
              revision_profesional: false,
              posicion_riesgo: 4,
              estado_seleccion: 'candidata',
              estado_costo: 'conocido',
              costo_unitario_cop: 85000000,
            },
          },
        ],
      },
    ],
    paginacion: { pagina: 1, limite: 100, total: 2 },
    meta: META,
  };

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    if (options?.failStatus && !url.includes('/simular/previsualizar')) {
      return Response.json(
        { codigo: 'no_autenticado', mensaje: 'Rechazado', id_solicitud: 'req-1' },
        { status: options.failStatus },
      );
    }

    if (url.includes('/simular/catalogo')) {
      return Response.json(catalogResponse);
    }

    if (url.includes('/zonas')) {
      return Response.json({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: catalogResponse.zones.features[0].geometry,
            properties: {
              ...catalogResponse.zones.features[0].properties,
              barrios: ['Las Brisas'],
              fuente: 'DATA-002',
              umbral_lluvia_mm_h: 40,
              estado_umbral_lluvia: 'disponible',
            },
          },
          {
            type: 'Feature',
            geometry: catalogResponse.zones.features[1].geometry,
            properties: {
              ...catalogResponse.zones.features[1].properties,
              barrios: ['Mirador'],
              fuente: 'DATA-002',
              umbral_lluvia_mm_h: null,
              estado_umbral_lluvia: 'desconocido',
            },
          },
        ],
        meta: META,
      });
    }

    if (url.includes('/plan')) {
      return Response.json(plansResponse);
    }

    if (url.includes('/indicadores')) {
      const isZd01 = url.includes('id_zona=ZD-01');
      return Response.json({
        items: [],
        paginacion: { pagina: 1, limite: 100, total: 0 },
        meta: META,
        resumen: isZd01
          ? {
              inmuebles_unicos: 70,
              personas: 360,
              personas_conocidas: 360,
              inmuebles_poblacion_desconocida: 0,
              evaluaciones: 70,
              evaluaciones_calculadas: 65,
              evaluaciones_no_evaluables: 5,
              evaluaciones_por_nivel: { bajo: 47, moderado: 12, alto: 6, critico: 0 },
              prioridades_inspeccion: { urgente: 4, alta: 12, media: 48, baja: 6 },
            }
          : {
              inmuebles_unicos: 910,
              personas: 4560,
              personas_conocidas: 4560,
              inmuebles_poblacion_desconocida: 0,
              evaluaciones: 929,
              evaluaciones_calculadas: 891,
              evaluaciones_no_evaluables: 38,
              evaluaciones_por_nivel: { bajo: 663, moderado: 200, alto: 28, critico: 0 },
              prioridades_inspeccion: { urgente: 39, alta: 181, media: 623, baja: 67 },
            },
      });
    }

    if (url.includes('/riesgos')) {
      return Response.json({ items: [], paginacion: { pagina: 1, limite: 25, total: 70 }, meta: META });
    }

    if (url.includes('/inmuebles/INM-0001')) {
      return Response.json({
        inmueble: {
          id_inmueble: 'INM-0001',
          tipo_amenaza: 'inundacion',
          id_zona_declarada: 'ZI-05',
          localidad: 'Suroriente',
          barrio: 'Las Brisas',
          nivel_amenaza: 'alta',
          ubicacion: { type: 'Point', coordinates: [-74.782, 10.952] },
          uso: 'Residencial',
          material_predominante: 'Madera',
          estado_estructural: 'Malo',
          num_pisos: 1,
          area_construida_m2: 64,
          anio_construccion_aprox: 2012,
          fecha_ultima_visita: null,
          tiene_alcantarillado: false,
          tiene_muro_contencion: null,
          pendiente_terreno_pct: null,
          distancia_cauce_m: 35,
          distancia_vegetacion_m: null,
          poblacion: {
            num_hogares: 2,
            num_personas: 8,
            menores_5: 2,
            adultos_mayores: 1,
            personas_discapacidad: 0,
            estado_poblacion: 'disponible',
          },
          cruce: {
            estado_cruce: 'zona_declarada_confirmada',
            poligonos_coincidentes: [],
            multiples_poligonos: false,
            multiples_zonas: false,
            nivel_declarado_coincide: true,
            distancia_cauce_calculada_m: 35,
            estado_distancia_cauce_calculada: 'disponible',
          },
          calidad: {
            estado_coordenadas: 'normal',
            estado_estructural_datos: 'completa',
            estado_social: 'disponible',
            estado_inspeccion: 'sin_registro',
            estado_temporal: 'sin_inconsistencia_detectada',
            estado_geoespacial: 'zona_declarada_confirmada',
            construccion_reciente: false,
            reciente_pendiente_inspeccion: false,
            motivos: [],
            prioridad_inspeccion: 'media',
          },
        },
        evaluaciones: [
          {
            id_inmueble: 'INM-0001',
            tipo_amenaza: 'inundacion',
            puntaje: 68.64,
            nivel: 'alto',
            estado_evaluacion: 'evaluable',
            componentes: {
              amenaza: 0.9,
              vulnerabilidad_fisica: 0.8,
              vulnerabilidad_social: 0.5,
              vulnerabilidad: 0.68,
              exposicion: 0.9,
            },
            factores: [],
            prioridad_intervencion: 'alta',
            motivo_evaluacion: null,
            calidad: {
              estado_coordenadas: 'normal',
              estado_estructural_datos: 'completa',
              estado_social: 'disponible',
              estado_inspeccion: 'sin_registro',
              estado_temporal: 'sin_inconsistencia_detectada',
              estado_geoespacial: 'zona_declarada_confirmada',
              construccion_reciente: false,
              reciente_pendiente_inspeccion: false,
              motivos: [],
              prioridad_inspeccion: 'media',
            },
            version_modelo: '1.0.0',
            version_configuracion: '1.0.0',
            fecha_evaluacion: '2026-12-09',
            procedencia: [],
          },
        ],
        meta: META,
      });
    }

    if (url.includes('/inmuebles')) {
      return Response.json({ items: [], paginacion: { pagina: 1, limite: 50, total: 0 }, meta: META });
    }

    if (url.includes('/simular/previsualizar')) {
      if (options?.disconnectOnPreview) {
        throw new TypeError('network down');
      }
      const parsedBody = JSON.parse(String(init?.body ?? '{}'));
      const idsSelected: string[] = parsedBody.ids_intervencion ?? [];
      return Response.json({
        medidas: [
          {
            id_intervencion: idsSelected[0] ?? 'INT-ZI05-1',
            id_medida: 'control_inundacion',
            nombre: 'Control de inundación',
            ids_estrategia: parsedBody.ids_estrategia ?? [],
            requiere_validacion: idsSelected.includes('INT-ZI05-ALT'),
            dependencias: [],
            validaciones: idsSelected.includes('INT-ZI05-ALT')
              ? ['Validación social y predio receptor']
              : [],
            restricciones: ['Requiere verificación hidráulica'],
            revision_profesional: idsSelected.includes('INT-ZI05-ALT'),
            alcance: 'compartida',
            tipo_amenaza: 'inundacion',
            id_zona: 'ZI-05',
            objetivo: '2 inmuebles en ZI-05',
            costo_cop: idsSelected.includes('INT-ZI05-ALT') ? null : 120000000,
          },
        ],
        ids_plan: ['PLAN-ZI-05-INU'],
        bloqueos: options?.previewBlockers ?? [],
        requiere_confirmacion: idsSelected.includes('INT-ZI05-ALT'),
        limite_medidas: 32,
        cobertura: {
          inmuebles: 2,
          personas: null,
          personas_conocidas: 9,
          inmuebles_con_poblacion_desconocida: 1,
        },
        costos: {
          estado: 'parcialmente_conocido',
          subtotal_conocido_cop: 120000000,
          costo_total_cop: null,
          lineas_conocidas: 1,
          lineas_pendientes: idsSelected.includes('INT-ZI05-ALT') ? 1 : 0,
          lineas_no_aplicables: 0,
        },
      });
    }

    return Response.json({});
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderApp(initialEntry = '/planes-prevencion', initialRole: UserRole = 'funcionario', initialToken = '') {
  return render(
    <ThemeProvider defaultTheme="light">
      <AppProvider initialRole={initialRole} initialToken={initialToken}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
}

describe('BAQ Planner conectado a FastAPI (/planes-prevencion)', () => {
  it('conecta con credencial en memoria, consume endpoints reales y separa inmuebles de evaluaciones', async () => {
    const fetchMock = buildApiMock();
    const user = userEvent.setup();
    renderApp('/planes-prevencion');

    const tokenInput = await screen.findByLabelText('Credencial de funcionario');
    await user.type(tokenInput, 'token-dev-secreto-de-al-menos-32-caracteres');
    await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

    expect(
      await screen.findByRole('heading', { name: /centro de planificación preventiva territorial/i }),
    ).toBeInTheDocument();

    // Verifica que todas las peticiones usaron Bearer header real
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/plan?incluir_detalle=true'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer token-dev-secreto-de-al-menos-32-caracteres',
        }),
      }),
    );

    // Distingue 910 inmuebles únicos vs 929 evaluaciones
    expect(screen.getByText(/910 inmuebles únicos vs 929 evaluaciones inmueble–amenaza/i)).toBeInTheDocument();
    expect(screen.getByText(/Mitigación de alcance compartido/i)).toBeInTheDocument();
    // Costo pendiente nunca se muestra como 0
    expect(screen.getByText(/1 candidatas con costo pendiente/i)).toBeInTheDocument();
  });

  it('comparte la sesión operativa con BAQ Twin (/simulador) y permite cerrar sesión', async () => {
    buildApiMock();
    const user = userEvent.setup();
    renderApp('/planes-prevencion');

    await user.type(await screen.findByLabelText('Credencial de funcionario'), 'token-compartido-32-chars-xxxxxxxx');
    await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

    expect(await screen.findByText(/Mitigación de alcance compartido/i)).toBeInTheDocument();

    // Seleccionar estrategia en ZI-05, previsualizar y transferir a BAQ Twin
    await user.selectOptions(screen.getByLabelText(/zona prioritaria \(plan-001\)/i), 'ZI-05');
    await user.click(screen.getAllByRole('button', { name: /añadir estrategia/i })[0]);
    await user.click(screen.getByRole('button', { name: /previsualizar plan \(fastapi\)/i }));

    const previewRegion = await screen.findByRole('region', {
      name: /resultado real de previsualización del plan/i,
    });
    expect(within(previewRegion).getByText(/Control de inundación/i)).toBeInTheDocument();
    expect(within(previewRegion).getByText(/9 personas conoc\./i)).toBeInTheDocument();

    // Transferir hacia BAQ Twin sin volver a pedir credencial
    await user.click(screen.getByRole('button', { name: /evaluar en baq twin/i }));
    expect(await screen.findByRole('heading', { name: /baq twin/i })).toBeInTheDocument();
    expect(await screen.findByText(/plan recibido desde baq planner/i)).toBeInTheDocument();
    // No auto-ejecuta simulación sin confirmación explícita
    expect(screen.queryByRole('region', { name: 'Indicadores comparativos' })).toBeNull();

    // Cerrar sesión operativa limpia la credencial compartida
    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    expect(await screen.findByLabelText('Credencial de funcionario')).toBeInTheDocument();
  });

  it('maneja HTTP 401 y 403 limpiando credencial sin caer en fixtures silenciosos', async () => {
    for (const status of [401, 403]) {
      buildApiMock({ failStatus: status });
      const user = userEvent.setup();
      renderApp('/planes-prevencion');

      await user.type(await screen.findByLabelText('Credencial de funcionario'), 'credencial-invalida');
      await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        status === 401 ? /inválida o expiró/i : /acceso denegado/i,
      );
      expect(screen.queryByText(/Mitigación de alcance compartido/i)).toBeNull();
      cleanup();
    }
  });

  it('solicita confirmación al cambiar de zona con selecciones incompatibles y detecta conflictos en modo avanzado', async () => {
    buildApiMock();
    const user = userEvent.setup();
    renderApp('/planes-prevencion', 'funcionario', 'token-valid-shared-32-chars-000001');

    expect(await screen.findByText(/Mitigación de alcance compartido/i)).toBeInTheDocument();

    // Abrir modo avanzado, seleccionar dos medidas incompatibles en ZI-05
    await user.click(screen.getByRole('button', { name: /modo avanzado/i }));
    const addButtons = screen.getAllByRole('button', { name: 'Añadir' });
    await user.click(addButtons[0]); // INT-ZI05-1
    await user.click(addButtons[1]); // INT-ZI05-ALT (incompatible con INT-ZI05-1)

    expect(screen.getByText(/Conflicto en borrador con: INT-ZI05-ALT/i)).toBeInTheDocument();

    // Intentar cambiar a zona ZD-01 dispara confirmación de selecciones incompatibles
    await user.selectOptions(screen.getByLabelText(/zona prioritaria \(plan-001\)/i), 'ZD-01');
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/cambio a zona zd-01 con 2 selecciones de otra zona/i);

    await user.click(
      within(dialog).getByRole('button', { name: /cambiar zona y limpiar incompatibles/i }),
    );
    await waitFor(() => {
      expect(screen.getByText(/70 inmuebles únicos vs 70 evaluaciones inmueble–amenaza/i)).toBeInTheDocument();
    });
  });

  it('selecciona inmueble en mapa para ver medidas y navegar a BAQ Explain y maneja desconexión', async () => {
    buildApiMock({ disconnectOnPreview: true });
    const user = userEvent.setup();
    renderApp('/planes-prevencion', 'funcionario', 'token-valid-shared-32-chars-000002');

    expect(await screen.findByTestId('mock-planner-map')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /simular clic inm-0001/i }));

    const detailLink = await screen.findByRole('link', {
      name: /abrir ficha y baq explain/i,
    });
    expect(detailLink).toHaveAttribute('href', '/inmuebles/INM-0001');

    // Al añadir estrategia y previsualizar con red caída, muestra error explícito
    await user.selectOptions(screen.getByLabelText(/zona prioritaria \(plan-001\)/i), 'ZI-05');
    await user.click(screen.getAllByRole('button', { name: /añadir estrategia/i })[0]);
    await user.click(screen.getByRole('button', { name: /previsualizar plan \(fastapi\)/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo conectar/i);
  });

  it('bloquea el acceso a BAQ Planner en modo consulta pública', async () => {
    buildApiMock();
    renderApp('/planes-prevencion', 'publico');

    expect(
      await screen.findByRole('heading', { name: /módulo reservado para funcionarios autorizados/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/la autorización real la aplica fastapi/i)).toBeInTheDocument();
  });
});
