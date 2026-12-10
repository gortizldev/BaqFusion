# BAQ Citizen + BAQ Alerts (`CITIZEN-001` + `ALERT-001`)

Documento de arquitectura, seguridad, proxy SSE y demostración en red local (LAN) con dispositivos móviles reales.

## 1. Arquitectura general

- **Portal ciudadano independiente (`/ciudadano`)**: experiencia *mobile-first* fuera del shell administrativo de gobierno, con rutas `/ciudadano`, `/ciudadano/mapa`, `/ciudadano/alertas` y `/ciudadano/perfil`.
  - La información territorial y cartográfica consume exclusivamente `/api/v1/public/indicadores` y `/api/v1/public/zonas` (sin predios, hogares ni coordenadas individuales).
- **Panel operativo (`/alertas`)**: integrado al shell administrativo (`allowedRoles: ['funcionario']`) con composición, previsualización obligatoria, confirmación manual, seguimiento de conexiones SSE activas y confirmaciones reales `pendiente -> recibida -> leida`.
- **Integración con BAQ Monitor (`RAIN-001`)**: desde episodios históricos sintéticos se puede proponer un borrador hacia `/alertas?origen=monitor&...` conservando la confirmación humana obligatoria antes de emitir.

## 2. Persistencia SQLite independiente (`BAQ_ALERTS_DB_PATH`)

Por defecto `data/runtime/alerts.sqlite3` (excluida de Git por `*.sqlite3`), con tablas:

- `alerts`: contenido, nivel (`informativa` | `preventiva` | `alerta`), localidad, `drill_label` obligatoria garantizada en servidor (`"SIMULACRO — BAQ Fusion. No corresponde a una emergencia real."`), contexto origen, autor y fechas.
- `alert_subscriptions`: suscripciones por `citizen_id`, localidad (`Riomar`, `Norte-Centro Histórico`, `Suroriente`, `Suroccidente`, `Metropolitana`), consentimiento (`consent_enabled`) y bandera `session_revoked`.
- `alert_deliveries`: seguimiento real por par `(alert_id, citizen_id)` con estados `pendiente`, `recibida` (`received_at`) y `leida` (`read_at`).
- `alert_events`: trazabilidad auditable de creación, envío, recepción y lectura.

## 3. Seguridad y permisos (coordinación SEC-002 / SEC-003)

- **Permisos operativos**: `alerts:read`, `alerts:create`, `alerts:send`, `alerts:manage`.
- **Sesión ciudadana**: tokens Bearer en memoria configurados en `BAQ_CITIZEN_TOKENS` (`id=token` o JSON) validados con `compare_digest`; nunca se aceptan tokens por URL ni identidades arbitrarias del cliente.
- **SSE seguro**: el frontend usa `fetch()` con encabezado `Authorization: Bearer` y `Last-Event-ID` para reconexión y deduplicación; al revocar una sesión (`POST /api/v1/alertas/sesiones/{citizen_id}/revocar`), el stream SSE se cierra inmediatamente y cualquier solicitud posterior devuelve HTTP `401`.
- **Rate limit**: tope por minuto configurable vía `BAQ_ALERTS_RATE_LIMIT` (HTTP `429` + `Retry-After`).

## 4. Proxy Nginx y SSE (`DEPLOY-001`)

Para que SSE funcione a través de Nginx o proxy inverso sin buffering ni cortes prematuros:

```nginx
location /api/v1/ciudadano/alertas/stream {
    proxy_pass http://baq-backend:8000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_buffering off;
    proxy_cache off;
    chunked_transfer_encoding on;
    proxy_read_timeout 3600s;
    add_header X-Accel-Buffering no;
}
```

## 5. Demostración en red local (LAN) con dos celulares reales

> **Importante:** la emergencia es simulada; la comunicación SSE es real mientras los navegadores permanecen abiertos (Safari iOS / Chrome Android). No sustituye Web Push, SMS ni líneas oficiales 123 / UNGRD.

1. Obtén la IP LAN del equipo anfitrión (por ejemplo `192.168.1.50` con `hostname -I | awk '{print $1}'`).
2. Configura orígenes CORS e inicia el backend escuchando en `0.0.0.0:8001` con dos o tres cuentas de prueba en `BAQ_CITIZEN_TOKENS`:
   ```bash
   cd /home/rafa/BaqFusion-Citizen
   source .venv/bin/activate
   source /tmp/baq-territorial-local/snapshot.env
   export BAQ_CORS_ORIGINS="http://127.0.0.1:5174,http://192.168.1.50:5174"
   export BAQ_ALERTS_DB_PATH=/tmp/baq-citizen-local/alerts.sqlite3
   export BAQ_OFFICIAL_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
   export BAQ_CITIZEN_TOKENS="celular-1=tok-cel1-demo-16plus,celular-2=tok-cel2-demo-16plus"
   python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8001 --no-access-log
   ```
3. Inicia el frontend apuntando a la IP LAN del backend (sin mezclar `localhost` e IP LAN para evitar bloqueos CORS):
   ```bash
   VITE_API_BASE_URL=http://192.168.1.50:8001/api/v1 npm --prefix frontend run dev -- --host 0.0.0.0 --port 5174 --strictPort
   ```
4. En el portátil (Funcionario): abre `http://192.168.1.50:5174/alertas` e ingresa `BAQ_OFFICIAL_TOKEN`.
5. En el Celular 1 y Celular 2 (conectados al mismo Wi-Fi): abre `http://192.168.1.50:5174/ciudadano/alertas`, ingresa respectivamente el token de `celular-1` y `celular-2` y verifica que ambos muestren `SSE: connected`.
6. Emite un simulacro desde `/alertas` confirmando el envío: ambos teléfonos mostrarán el aviso inmediato y pasarán a `Recibida` en el panel del funcionario; al pulsar **Marcar como leída** en un solo celular, ese dispositivo pasará a `leida` mientras el otro permanece en `recibida`.
