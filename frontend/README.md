# BAQ Fusion 3.0 — Frontend

Interfaz web de **BAQ Fusion 3.0**, plataforma inteligente de prevención de riesgos territoriales multiamenaza (inundaciones, deslizamientos e incendios de cobertura vegetal).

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

## Rutas principales

- `/`: Landing pública institucional (`hero-1` adaptado).
- `/panorama`: Centro de inteligencia territorial (`app-shell-2` adaptado, indicadores `DATA-002`, espacio de mapa `UI-002` y **BAQ Data Confidence**).
- `/consulta-publica`: Consulta ciudadana exclusivamente agregada por zona o barrio.
- `/acceso`: Pantalla de autenticación de funcionarios (`auth-5` adaptado, con aviso explícito de que `API-001` aún no está conectado).
- Módulos pendientes (`UI-002`, `UI-003`, `UI-004`, `API-001`): rutas activas con ficha de alcance y estado explícito `Pendiente`.

## Scripts disponibles

- `npm run dev`: inicia el servidor de desarrollo Vite en el puerto `5173`.
- `npm run test`: ejecuta la suite completa de pruebas en Vitest + React Testing Library.
- `npm run typecheck`: valida tipos estrictos de TypeScript (`tsc --noEmit`).
- `npm run build`: verifica tipos y compila el bundle de producción en `frontend/dist/`.
- `npm run preview`: previsualiza localmente el build compilado.

## Configuración de shadcn/ui y Efferd

`frontend/components.json` está configurado con el registro público `@efferd`.
El bloque premium `@efferd/dashboard-6` requiere una credencial local de Efferd Pro (`EFFERD_REGISTRY_TOKEN`) en `.env.local` (ignorado por Git). Mientras no exista token autorizado, el dashboard utiliza componentes propios unificados con `shadcn/ui`.

## Revisión manual recomendada (accesibilidad y responsive)

Si no ejecutas Playwright en tu máquina, puedes verificar manualmente:

1. Abrir `/` y `/panorama` en `360 px`, `390 px`, `768 px`, `1024 px`, `1440 px` y `1920 px` comprobando ausencia de scroll horizontal.
2. Alternar entre tema **Claro**, **Oscuro** y **Auto** desde el encabezado y recargar la página para validar persistencia.
3. Navegar con `Tab` y `Shift+Tab`, probar `Ctrl+B` en el sidebar de `/panorama`, abrir el menú móvil y cerrarlo con `Escape`.
4. Verificar en `/acceso` el botón de mostrar/ocultar contraseña y los mensajes de validación.
