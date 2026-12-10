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

## 3. Seguridad y permisos

- Los permisos operativos son `alerts:read`, `alerts:create`, `alerts:send` y `alerts:manage`.
- La sesión ciudadana llega mediante la cookie `baq_session` de tipo HttpOnly. FastAPI deriva el destinatario y exige CSRF para actualizar preferencias y confirmar recepción o lectura. El consentimiento empieza desactivado y debe activarse explícitamente.
- La sesión abre el stream SSE en el mismo origen. `Last-Event-ID` ayuda a deduplicar las entregas pendientes al reconectar. El historial conserva las entregas por cuenta.
- Administración revoca las sesiones en el almacenamiento de identidad. El stream verifica la sesión antes de emitir alertas y en cada heartbeat. La operación de revocación propia de Alertas también avisa al broker.
- La confirmación explícita precede a la emisión del simulacro. El límite de envíos por minuto devuelve HTTP 429 al alcanzarse.

## 4. Proxy y demostración

Nginx reenvía `/api/` con buffering, caché y compresión desactivados. FastAPI emite heartbeats cada 15 segundos y el navegador recibe actualizaciones mientras conserva la sesión. Los simulacros se entregan dentro del portal. La configuración y los pasos con cuentas sintéticas están disponibles en la [guía Compose](DEPLOYMENT.md) y el [recorrido RELEASE-002](RELEASE_VALIDATION.md#demostración).
