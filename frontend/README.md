# BAQ Fusion 3.0 — Frontend

Interfaz web de **BAQ Fusion 3.0**, plataforma inteligente de prevención de riesgos territoriales multiamenaza (inundaciones por desbordamiento, deslizamientos e incendios de cobertura vegetal).

## Requisitos previos

- **Node.js** >= 20 LTS (compilado en Docker con v22.23.1 y probado localmente en Node v24)
- **npm** >= 10

## Instalación y ejecución local

```bash
cd frontend
npm install
npm run dev
```

La aplicación quedará disponible en `http://127.0.0.1:5175` y apunta por defecto a FastAPI en `http://127.0.0.1:8002/api/v1`.

### Variables de entorno `VITE_*`

| Variable | Valor por defecto (local) | Uso |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8002/api/v1` | Base HTTP de la API (`frontend/Dockerfile` compila con `/api/v1` para el mismo origen detrás de Nginx). |
| `VITE_TWIN_DEMO` | No definida (`false` en Docker) | Cuando vale `'true'`, habilita la reproducción estática local en `BAQ Twin` sin conexión al backend. |

> No configures secretos ni tokens operativos en variables `VITE_*`; las sesiones usan cookie `HttpOnly` y cabecera `X-CSRF-Token`.

## Rutas principales

### Acceso y consulta pública
- `/`: Landing pública institucional (`hero-1` adaptado).
- `/acceso`: inicio de sesión y registro ciudadano. La identidad y permisos se recuperan desde FastAPI; la sesión usa cookie `HttpOnly`.
- `/acceso-denegado`: pantalla informativa cuando el rol autenticado carece del permiso requerido.
- `/consulta-publica`: consulta pública territorial agregada (sin datos de inmuebles).

### Portal ciudadano independiente (`BAQ Citizen` — `CitizenLayout`)
- `/ciudadano`: bienvenida *mobile-first*, localidad seleccionada y resumen público agregado.
- `/ciudadano/mapa`: mapa público por zonas (`GET /api/v1/public/zonas`).
- `/ciudadano/alertas`: centro de alertas en tiempo real conectado por SSE (`/api/v1/ciudadano/alertas/stream`) con confirmación de recepción y lectura.
- `/ciudadano/perfil`: selección de localidad (`Riomar`, `Norte-Centro Histórico`, `Suroriente`, `Suroccidente`, `Metropolitana`) y activación explícita de consentimiento.

### Portal operativo (`AppShell` con validación RBAC en backend)
- `/panorama`: **BAQ Panorama**, resumen territorial e indicadores diferenciados (inmuebles únicos vs. evaluaciones).
- `/mapa-riesgos`: **BAQ Risk Map 2D/3D**, explorador territorial interactivo con MapLibre GL JS + `react-map-gl`, estilo cartográfico local y respaldo 2D sin WebGL.
- `/inmuebles` y `/inmuebles/:id`: **Property Intelligence** y **BAQ Explain** (`R = 100 × A × V × E`, factores, calidad e inspecciones).
- `/planes-prevencion`: **BAQ Planner**, 79 estrategias territoriales agrupadas, 1.252 candidatas y constructor de plan hacia Twin.
- `/simulador`: **BAQ Twin**, simulación hipotética antes/después con 3 perfiles de sensibilidad y validación condicionada.
- `/optimizacion`: **BAQ Optimizer**, selección matemática de carteras bajo presupuesto en COP con transferencia hacia Twin.
- `/monitoreo`: **BAQ Monitor**, replay horario de precipitación sintética y derivación controlada de borradores hacia alertas.
- `/analisis-historico`: **BAQ TimeLens**, exploración histórica de 139 eventos sintéticos.
- `/laboratorio-ml`: **BAQ Intelligence Lab**, auditoría de solo lectura del experimento `ML-001`.
- `/copilot`: **BAQ Copilot**, consultas conversacionales apoyadas en QVAC y herramientas deterministas en FastAPI.
- `/visitas-campo`: **BAQ Field**, bandeja prioritaria de inspecciones, programación, formulario *mobile-first* y mapa de visitas.
- `/alertas`: **BAQ Alerts**, emisión controlada de simulacros por localidad con métricas SSE en vivo.
- `/informes` (redirección desde `/reportes`): **BAQ Reports**, vista previa y descarga de 6 PDF A4 y 4 CSV.
- `/perfil`: perfil y permisos de la sesión autenticada.
- `/administracion`: **BAQ Access Control**, gestión de usuarios, roles, sesiones y auditoría (`users:manage`).

Para conocer el flujo detallado de cada pantalla, consulta [`docs/MODULES.md`](../docs/MODULES.md).

## Estructura de `frontend/src/`

```text
frontend/src/
├── app/          # Router (router.tsx), navegación RBAC (navigation.ts) y contextos de sesión/tema
├── assets/       # Recursos estáticos propios de la interfaz
├── components/   # Componentes UI reutilizables (shadcn/ui, banners de demostración, estados)
├── features/     # Módulos por dominio: overview, map-explorer, properties, prevention, simulation,
│                 # optimization, monitoring, timelens, ml-lab, copilot, field-visits, reports,
│                 # alerts, citizen, administration y territorial-observations
├── hooks/        # Hooks reutilizables compartidos
├── layouts/      # AppShell institucional (y CitizenLayout vive dentro de features/citizen)
├── mocks/        # Fixtures estáticos aislados de demostración
├── pages/        # Páginas de entrada, acceso, perfil, administración, panorama y placeholders
├── services/     # apiClient.ts (cookie + CSRF) y clientes tipados por dominio
├── tests/        # Configuración de pruebas unitarias
├── types/        # Tipos de dominio y DTO compartidos
└── utils/        # Utilidades puras de formato y apoyo
```

## Explorador territorial 2D/3D (`UI-002`)

- **Geoespacial:** consume GeoJSON en `EPSG:4326` (orden `[longitud, latitud]`) alineado con los contratos `ARCH-001` ([`contracts/openapi.yaml`](../contracts/openapi.yaml)).
- **Modo 3D:** extruye huellas de edificios del esquema `openmaptiles/building` usando `render_height`/`render_min_height` cuando están presentes, o columnas analíticas debidamente identificadas como métrica y no como altura catastral real.
- **Mapa base y disponibilidad offline:** el mapa usa OpenFreeMap Positron o Dark con atribución nativa en MapLibre. El selector conserva un estilo local sin teselas externas y un componente 2D de respaldo (`Fallback2DMap`) cuando WebGL no está disponible.
- **Muestra sintética y privacidad:** los datos provienen del snapshot de prueba; la ciudadanía consume únicamente rutas públicas agregadas sin coordenadas individuales ni hogares.

Consulta [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) y [`docs/INTELLIGENCE_INTEGRATION.md`](../docs/INTELLIGENCE_INTEGRATION.md).

## Scripts disponibles

- `npm run dev`: inicia Vite en `127.0.0.1:5175`.
- `npm run test`: ejecuta la suite de pruebas unitarias en Vitest + React Testing Library.
- `npm run test:e2e`: ejecuta Playwright contra FastAPI y SQLite aislada.
- `npm run typecheck`: valida tipos estrictos de TypeScript (`tsc --noEmit`).
- `npm run build`: verifica tipos y compila el bundle de producción en `frontend/dist/`.
- `npm run preview`: previsualiza localmente el build compilado.

## Configuración de shadcn/ui y Efferd

`frontend/components.json` está configurado con el registro público `@efferd`.
El bloque premium `@efferd/dashboard-6` requiere una credencial local de Efferd Pro (`EFFERD_REGISTRY_TOKEN`) en `.env.local` (ignorado por Git). Mientras no exista token autorizado, el dashboard utiliza componentes propios unificados con `shadcn/ui`.

## Revisión manual recomendada (accesibilidad y responsive)

Si no ejecutas Playwright en tu máquina, puedes verificar manualmente:

1. Abrir `/`, `/panorama` y `/ciudadano` en `360 px`, `390 px`, `768 px`, `1024 px`, `1440 px` y `1920 px` comprobando ausencia de scroll horizontal.
2. Alternar entre tema **Claro**, **Oscuro** y **Auto** desde el encabezado y recargar la página para validar persistencia.
3. Navegar con `Tab` y `Shift+Tab`, probar `Ctrl+B` en el sidebar de `/panorama`, abrir el menú móvil y cerrarlo con `Escape`.
4. Verificar en `/acceso` el botón de mostrar/ocultar contraseña y los mensajes de validación.
