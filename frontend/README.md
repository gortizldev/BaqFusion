# BAQ Fusion 3.0 — Frontend

Interfaz web de **BAQ Fusion 3.0**, plataforma inteligente de prevención de riesgos territoriales multiamenaza (inundaciones, deslizamientos e incendios de cobertura vegetal).

## Requisitos previos

- **Node.js** >= 20 LTS (probado con v24.22.3)
- **npm** >= 10

## Instalación y ejecución local

```bash
cd frontend
npm install
npm run dev
```

La aplicación quedará disponible en `http://127.0.0.1:5175` y usa FastAPI en `http://127.0.0.1:8002/api/v1` por defecto.

## Rutas principales

- `/`: Landing pública institucional (`hero-1` adaptado).
- `/panorama`: vista operativa para funcionarios y consulta agregada para ciudadanos con permiso territorial.
- `/mapa-riesgos`: Explorador territorial interactivo 2D/3D (`UI-002`) con MapLibre GL JS + `react-map-gl`, worker empaquetado por Vite, huellas volumétricas del mapa base, agrupación WebGL para puntos de demostración, estilo cartográfico local y respaldo 2D cuando WebGL no está disponible.
- `/consulta-publica`: consulta pública agregada.
- `/acceso`: inicio de sesión y registro ciudadano. La identidad y permisos se recuperan desde FastAPI; la sesión usa cookie `HttpOnly` y no se guarda en almacenamiento web.
- `/perfil`: perfil de la sesión actual.
- `/administracion`: BAQ Access Control, visible y operativo solo con permisos administrativos.
- Visitas de campo e informes conservan rutas pendientes y requieren sus permisos de servidor.

## Explorador territorial 2D/3D (`UI-002`)

- **Geoespacial:** consume GeoJSON en `EPSG:4326` (orden `[longitud, latitud]`) alineado con los contratos `ARCH-001` (`contracts/openapi.yaml`).
- **Modo 3D:** extruye huellas de edificios del esquema `openmaptiles/building` usando `render_height`/`render_min_height`. La calidad y procedencia de alturas varía; no son medidas catastrales. Los puntos sintéticos de riesgo permanecen como puntos, no se vinculan con esos edificios ni representan alturas reales.
- **Mapa base y disponibilidad offline:** el mapa usa OpenFreeMap Positron o Dark, con atribución de OpenFreeMap/OpenMapTiles/OpenStreetMap en el control nativo de MapLibre. El selector conserva un estilo local sin teselas; la vista satelital no se ofrece porque no hay una fuente autorizada configurada.
- **Muestra sintética:** los datos provienen del snapshot de prueba. No representan riesgo real y no deben usarse para tomar decisiones.
- **Privacidad:** la ciudadanía consume únicamente las rutas públicas agregadas; FastAPI rechaza propiedades individuales y herramientas operativas sin los permisos asignados.

La auditoría geoespacial, sus fuentes y limitaciones, y el roadmap 3D están en [`docs/MAP_3D_AUDIT.md`](../docs/MAP_3D_AUDIT.md). Los contratos e interfaces de los motores de Intelligence están en [`docs/INTELLIGENCE_INTEGRATION.md`](../docs/INTELLIGENCE_INTEGRATION.md).

## Scripts disponibles

- `npm run dev`: inicia Vite en `127.0.0.1:5175`.
- `npm run test`: ejecuta la suite completa de pruebas en Vitest + React Testing Library.
- `npm run test:e2e`: ejecuta Playwright contra FastAPI y SQLite aislada.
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
