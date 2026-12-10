# BAQ Planner y Sesión Operativa Compartida

## Sesión operativa compartida en memoria

`frontend/src/app/providers/AppContext.tsx` expone en memoria de aplicación (sin `localStorage`, `sessionStorage` ni parámetros de URL):

- `officialToken`: credencial Bearer de desarrollo (`BAQ_OFFICIAL_TOKEN`).
- `setOfficialToken(token)` / `clearOfficialToken()`: sincroniza la autenticación entre **BAQ Planner**, **BAQ Twin** y **BAQ Optimizer** y queda lista para **Dashboard**, **Mapa territorial**, **Property Intelligence**, **BAQ Monitor**, **BAQ TimeLens** e **Intelligence Lab**.
- Al cambiar el perfil hacia `publico` o recibir HTTP `401`, la credencial y las transferencias se retiran automáticamente de memoria.
- Utilizar `buildBearerHeaders(token)` de `frontend/src/types/session.ts` y `OfficialSessionGate` / `OfficialSessionStatusBar` de `frontend/src/components/auth/OfficialSessionGate.tsx`.

## Transferencia reutilizable hacia BAQ Twin y BAQ Optimizer

`frontend/src/types/session.ts` define:

- `TwinHandoffPayload` (`setTwinHandoff` / `clearTwinHandoff` en `AppContext`): permite a **BAQ Planner** (`/planes-prevencion`) y **BAQ Optimizer** (`/optimizacion`) transferir `snapshot`, `id_zona`, `amenazas`, `ids_plan`, `ids_intervencion`, `ids_estrategia` y `perfil` hacia `/simulador`. BAQ Twin recibe los datos precargados y solicita revisión/confirmación antes de ejecutar `POST /api/v1/simular`.
- `OptimizerHandoffPayload` (`setOptimizerHandoff` / `clearOptimizerHandoff` en `AppContext`): permite transferir `id_plan`, `id_zona` y `localidad` hacia `/optimizacion` para ajustar presupuesto y objetivo de optimización.
