# BAQ Fusion 3.0 — Frontend

Interfaz web de **BAQ Fusion**, plataforma de prevención de riesgos territoriales multiamenaza (inundaciones por desbordamiento, deslizamientos e incendios de cobertura vegetal).

## Requisitos previos

- **Node.js** >= 20 LTS (probado con v24.22.3)
- **npm** >= 10

## Instalación y ejecución local

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

La aplicación quedará disponible en `http://localhost:5173`.

## Variables de entorno

Revisa `frontend/.env.example`:

- `VITE_API_BASE_URL`: URL base de la API REST FastAPI (por defecto `http://localhost:8000/api/v1`).
- `VITE_DATA_MODE`: modo visual de datos (`demo` mientras se acuerdan e integran los contratos en `ARCH-001` y `API-001`).

## Scripts disponibles

- `npm run dev`: inicia el servidor de desarrollo Vite en el puerto `5173`.
- `npm run test`: ejecuta las pruebas unitarias y de integración con Vitest y Testing Library.
- `npm run typecheck`: valida tipos estrictos de TypeScript (`tsc --noEmit`).
- `npm run build`: verifica tipos y compila el bundle de producción en `frontend/dist/`.
- `npm run preview`: previsualiza localmente el build compilado.

## Estructura del código (`frontend/src/`)

- `app/`: enrutamiento (`router.tsx`), definición de los 12 módulos (`navigation.ts`) y contexto global (`AppContext.tsx`).
- `assets/`: iconografía e identidad visual institucional (`BaqFusionMark.tsx`).
- `components/`: sistema de diseño (`ui/`), estados de carga/error/vacío y aviso demo (`feedback/`), componentes de riesgo (`indicators/`) y selector de amenazas (`hazards/`).
- `layouts/`: `AppShell`, `Sidebar` colapsable en escritorio, `MobileNavDrawer` y `TopHeader`.
- `features/`: módulos de vista desacoplados por funcionalidad (`overview/`).
- `pages/`: `OverviewPage`, `PublicLookupPage`, `ModulePlaceholderPage` y `NotFoundPage`.
- `hooks/`: hooks reutilizables de interfaz (`useSidebarState.ts`).
- `services/`: cliente HTTP base (`apiClient.ts`) y capa de servicios desacoplada (`territorialService.ts`).
- `mocks/`: datos sintéticos agregados de demostración (`territorialDemoData.ts`), claramente etiquetados y separados de los componentes.
- `types/`: modelos provisionales de TypeScript pendientes de `ARCH-001`.
- `utils/`: formateo numérico, clases Tailwind y metadatos de amenazas y niveles de riesgo.
- `tests/`: configuración y pruebas iniciales con Vitest y React Testing Library.

## Notas de privacidad, accesibilidad e integración

- **Datos de demostración:** Toda cifra mostrada en `UI-001` corresponde a datos sintéticos agregados para demostración visual. No representa mediciones reales ni mapas oficiales.
- **Privacidad por diseño:** La vista pública (`Consulta pública`) muestra únicamente agregados por zona o barrio, sin exponer datos personales, teléfonos ni hogares individuales. El selector de rol en el encabezado es únicamente una vista previa visual; la autorización definitiva se implementará en el servidor (`API-001`).
- **Accesibilidad (objetivo WCAG 2.2 AA):** Enlace para saltar al contenido principal, navegación por teclado, estados de carga y error con roles ARIA (`status`, `alert`), ayudas contextuales activables por botón y niveles de riesgo que combinan color, icono y etiqueta textual.
- **Próxima integración:** Preparado para consumir contratos REST, JSON y GeoJSON acordados en `ARCH-001` e incorporar `React Leaflet`, `Recharts` y `TanStack Query` en tareas posteriores (`UI-002`, `UI-003`, `UI-004`).
