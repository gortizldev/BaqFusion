# Contrato BAQ Citizen y BAQ Alerts (`CITIZEN-001` + `ALERT-001`)

Extensión operativa (`/api/v1/alertas`) y ciudadana (`/api/v1/ciudadano`) v1. Ninguna ruta de alertas expone información individual de inmuebles u hogares; el portal ciudadano consume únicamente `/api/v1/public/indicadores`, `/api/v1/public/zonas` y sus propias entregas en `/api/v1/ciudadano/*`.

## Endpoints operativos (`/api/v1/alertas`)

| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/alertas` | `alerts:read` | Listado de alertas, resumen agregado y conexiones SSE activas |
| `GET` | `/api/v1/alertas/destinatarios` | `alerts:read` | Destinatarios autorizados, localidad, consentimiento y estado SSE |
| `GET` | `/api/v1/alertas/{id}` | `alerts:read` | Detalle de alerta con entregas por destinatario y bitácora |
| `POST` | `/api/v1/alertas` | `alerts:create` (+ `alerts:send` si `confirmar_envio=true`) | Crea borrador o emite simulacro con etiqueta obligatoria garantizada |
| `POST` | `/api/v1/alertas/{id}/enviar` | `alerts:send` | Envía borrador previa confirmación explícita (`confirmar_envio=true`) |
| `POST` | `/api/v1/alertas/sesiones/{citizen_id}/revocar` | `alerts:manage` | Revoca sesión ciudadana y cierra sus streams SSE activos |

## Endpoints ciudadanos (`/api/v1/ciudadano`, Bearer ciudadano)

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/ciudadano/perfil` | Perfil territorial y estado de consentimiento del dispositivo autenticado |
| `PATCH` | `/api/v1/ciudadano/preferencias` | Actualiza localidad suscrita (`Riomar`, `Norte-Centro Histórico`, `Suroriente`, `Suroccidente`, `Metropolitana`) y consentimiento |
| `GET` | `/api/v1/ciudadano/alertas` | Historial exclusivo de entregas autorizadas para el dispositivo autenticado |
| `GET` | `/api/v1/ciudadano/alertas/stream` | Canal SSE (`text/event-stream`) con heartbeats, recuperación de pendientes y `Last-Event-ID` |
| `POST` | `/api/v1/ciudadano/alertas/{id}/recibir` | Confirmación real de recepción (`pendiente -> recibida`) |
| `POST` | `/api/v1/ciudadano/alertas/{id}/leer` | Confirmación real de lectura (`recibida -> leida`) |
