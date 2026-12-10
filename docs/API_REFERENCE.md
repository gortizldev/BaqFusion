# Referencia de API REST y SSE — BAQ Fusion 3.0

Referencia consolidada de todos los endpoints expuestos por FastAPI (`backend/app/main.py`). Para los esquemas formales y contratos específicos consulta:

- [Especificación OpenAPI 3.1 (ARCH-001)](../contracts/openapi.yaml) y [guía de contratos](../contracts/README.md)
- [Contrato de identidad y sesiones](../contracts/security/identity.md)
- [Contrato de BAQ Field](../contracts/FIELD_VISITS.md)
- [Contrato de BAQ Citizen y BAQ Alerts](../contracts/CITIZEN_ALERTS.md)

---

## Convenciones generales

### Autenticación, CSRF y trazabilidad
- **Sesión en navegador (`baq_session`):** FastAPI emite una cookie `HttpOnly` (`SameSite=Lax`, vigencia de 8 horas, `Secure` configurable con `BAQ_COOKIE_SECURE`).
- **Protección CSRF:** Toda solicitud mutante (`POST`, `PUT`, `PATCH`, `DELETE`) con cookie `baq_session` activa (excepto `POST /api/v1/auth/login` y `POST /api/v1/auth/register`) debe incluir la cabecera `X-CSRF-Token` emitida en el inicio de sesión o renovada vía `GET /api/v1/auth/csrf`.
- **Prohibición de tokens en URL:** Las rutas ciudadanas y SSE rechazan parámetros `token` o `access_token` en query string (`HTTP 401`).
- **Bearer heredado:** Deshabilitado por defecto (`BAQ_LEGACY_TOKEN_DEV=false`). Solo se admite explícitamente fuera de `production` y sobre direcciones loopback.
- **Trazabilidad:** Todas las respuestas devuelven `X-Request-ID`. Las respuestas autenticadas o de `/api/v1/auth/*` incluyen `Cache-Control: no-store`.

### Formato estándar de error
Todas las excepciones HTTP controladas devuelven el esquema `Error`:

```json
{
  "codigo": "no_autorizado",
  "mensaje": "No tienes permiso para realizar esta consulta.",
  "id_solicitud": "24c45d35c7df46ceb8f4bbb921468afd"
}
```

| HTTP | Código local | Significado habitual |
| --- | --- | --- |
| `401` | `no_autenticado` | Sesión ausente, expirada o revocada. |
| `403` | `no_autorizado` | Rol/permiso insuficiente o token `X-CSRF-Token` inválido/ausente. |
| `404` | `no_encontrado` | Recurso, inmueble, visita o alerta inexistente. |
| `409` | `conflicto` | Conflicto de estado o unicidad (ej. correo duplicado o último admin activo). |
| `413` | `solicitud_demasiado_grande` | Cuerpo de solicitud o adjunto supera el límite configurado. |
| `422` | `solicitud_invalida` | Error de validación de parámetros, filtros o transición no permitida. |
| `429` | `datos_no_disponibles` | Límite de frecuencia (`login`, `register`, envíos de alerta) o slots concurrentes ocupados (`simular`, `optimizar`). |
| `503` | `datos_no_disponibles` | Snapshot territorial no cargado, SQLite sin inicializar o solver sin solución representable. |

### Filtros comunes y paginación
- **`amenaza`:** repetible (`?amenaza=inundacion&amenaza=deslizamiento`), valores válidos: `inundacion`, `deslizamiento`, `incendio_forestal`. Omitir para incluir todas.
- **`localidad`, `id_zona`, `barrio`:** `barrio` está disponible únicamente en rutas operativas (`Operational` filters).
- **`pagina` y `limite`:** `pagina >= 1` (por defecto `1`), `1 <= limite <= 100` (por defecto `25`).

---

## 1. Salud y metadatos de servicio

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/health` | Abierto | Verifica que el proceso ASGI de FastAPI responde (`{"estado": "ok"}`). |
| `GET` | `/ready` | Abierto | Verifica activación del snapshot (`{"estado": "listo", "snapshot": "..."}` o `503`). |
| `GET` | `/docs` / `/openapi.json` | Abierto | Documentación Swagger UI y esquema OpenAPI generado por FastAPI. |

---

## 2. Identidad, sesión y administración

### Autenticación (`/api/v1/auth`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Abierto (rate limit 10/min por IP) | Valida correo y contraseña (Argon2), rota sesión anterior, emite cookie `baq_session` y retorna `csrf_token`. |
| `POST` | `/api/v1/auth/register` | Abierto (rate limit 10/min por IP) | Registra una cuenta con rol `citizen` (mínimo 12 caracteres de contraseña), emite sesión y `csrf_token`. |
| `GET` | `/api/v1/auth/session` | Autenticado | Devuelve `{ user: { id, email, portal }, roles, permissions }`. |
| `GET` | `/api/v1/auth/csrf` | Autenticado | Rota y devuelve un nuevo `csrf_token` asociado a la sesión vigente. |
| `POST` | `/api/v1/auth/logout` | Autenticado + CSRF | Revoca la sesión activa y elimina la cookie `baq_session`. |

### Administración y auditoría (`/api/v1/admin`)

| Método | Ruta | Permiso requerido | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users` | `users:manage` | Lista usuarios paginados (`q`, `active`, `role`, `page`, `limit`) y catálogo de roles disponibles. |
| `PATCH` | `/api/v1/admin/users/{user_id}/active` | `users:manage` + CSRF | Activa o desactiva una cuenta (protege la propia cuenta y al último administrador activo; al desactivar revoca sesiones). |
| `PATCH` | `/api/v1/admin/users/{user_id}/roles` | `users:manage` + `roles:manage` + CSRF | Reemplaza roles asignados (impide autoedición, escalación de permisos y retiro del último admin); revoca sesiones del usuario objetivo. |
| `POST` | `/api/v1/admin/users/{user_id}/revoke-sessions` | `users:manage` + CSRF | Revoca inmediatamente todas las sesiones activas de un usuario. |
| `GET` | `/api/v1/admin/audit` | `audit:read` | Lista eventos de auditoría administrativa ordenados de más reciente a más antiguo. |

---

## 3. Consulta pública agregada (`/api/v1/public`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/public/indicadores` | Abierto | Indicadores territoriales públicos filtrables por `amenaza`, `localidad` e `id_zona`. Marca los conteos por zona como `suprimido`. |
| `GET` | `/api/v1/public/zonas` | Abierto | Colección GeoJSON (`application/geo+json`, `EPSG:4326`) con polígonos y metadatos públicos sin inmuebles individuales. |

---

## 4. Núcleo territorial, riesgo, simulación, optimización y monitoreo (`/api/v1`)

Todas las rutas siguientes requieren sesión de funcionario (`official_viewer`, `official_analyst`, `official_manager`, `official_operator` o `admin`) y el permiso específico indicado.

| Método | Ruta | Permiso requerido | Parámetros / Cuerpo y descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/zonas` | `territory:read` | GeoJSON operativo (`application/geo+json`) filtrable por `amenaza`, `localidad`, `id_zona`, `barrio`. |
| `GET` | `/api/v1/indicadores` | `territory:read` | Indicadores operativos paginados. Con `incluir_resumen=true` agrega totales deduplicados de inmuebles y evaluaciones sobre todo el alcance filtrado. |
| `GET` | `/api/v1/riesgos` | `risk:read` | Ranking determinista de evaluaciones inmueble–amenaza (`nivel`, `estado_evaluacion`, filtros operativos y paginación). |
| `GET` | `/api/v1/inmuebles` | `properties:read` | Listado paginado de inmuebles únicos ordenado según prioridad de riesgo. Con `incluir_evaluaciones=true` embebe sus evaluaciones por amenaza. |
| `GET` | `/api/v1/inmuebles/{id}` | `properties:read` | Ficha operativa completa del inmueble + todas sus evaluaciones y factores explicables (`BAQ Explain`) + metadatos del snapshot. |
| `GET` | `/api/v1/plan` | `plans:read` | Planes preventivos por zona (`PLAN-001`). Con `incluir_detalle=true` incluye elegibilidad, restricciones, precedencias y estado de costo de candidatas. |
| `GET` | `/api/v1/simular/catalogo` | `plans:read` | Catálogo de candidatas individuales (`candidates`) y tarjetas agrupadas de estrategias (`estrategias`) para BAQ Planner y BAQ Twin. |
| `POST` | `/api/v1/simular/previsualizar` | `simulation:execute` + CSRF | Resuelve determinísticamente estrategias y/o medidas elegibles (`DynamicSimulation`), detecta incompatibilidades y expone supuestos antes de simular. |
| `POST` | `/api/v1/simular` | `simulation:execute` + CSRF | Ejecuta simulación antes/después en 3 perfiles de sensibilidad (`DynamicSimulation` o `LegacySimulation`). Máx. 2 concurrentes (`429`). |
| `GET` | `/api/v1/historico` | `history:read` | Consulta paginada de eventos históricos (`139` en el lote) filtrable por rango `desde`–`hasta` y filtros operativos. |
| `GET` | `/api/v1/monitoreo` | `monitoring:read` | Observaciones horarias de precipitación (`RAIN-001`), estaciones y episodios con `incluir_replay=true` e `incluir_fotogramas=true` (`id_estacion`, `id_zona`, `desde`, `hasta`). |
| `POST` | `/api/v1/optimizar` | `optimization:execute` + CSRF | Optimización MILP bajo presupuesto en COP (`OptimizeRequest`); con `incluir_detalle=true` expone estado del solver (`optima_lineal`), sensibilidad y cobertura. Máx. 1 concurrente (`429`). |
| `GET` | `/api/v1/laboratorio-ml` | `ml_lab:read` | Informe de solo lectura del experimento `ML-001` (`MLReport`, métricas temporales y restricciones operativas). |
| `GET` | `/api/v1/laboratorio-ml/graficas/{plot_id}` | `ml_lab:read` | Devuelve las figuras PNG de evaluación del experimento `ML-001` (`image/png`, `Cache-Control: private, max-age=300`). |

---

## 5. BAQ Copilot (`/api/v1/copilot`)

| Método | Ruta | Permiso requerido | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/copilot/status` | `copilot:use` | Informa estado del proveedor QVAC (`deshabilitado`, `sin_configurar`, `sin_snapshot`, `sin_verificar`, `disponible`, `no_disponible`) y snapshot activo. |
| `POST` | `/api/v1/copilot/chat` | `copilot:use` + CSRF | Envía pregunta (`mensaje`, `contexto.id_zona`, hasta 3 `preguntas_previas`; máx. 40 KB y 4 chats concurrentes). Devuelve respuesta redactada, herramientas usadas y lista de evidencias deterministas. |

---

## 6. BAQ Field (`/api/v1/visitas`)

Consulta las reglas completas de validación y transiciones de estado en [contracts/FIELD_VISITS.md](../contracts/FIELD_VISITS.md).

| Método | Ruta | Permiso requerido | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/visitas/indicadores` | `field_visits:read` | Totales operativos por prioridad de inspección (`urgente`, `alta`, `media`, `baja`), pendientes, programadas, realizadas y por revisar. |
| `GET` | `/api/v1/visitas/pendientes` | `field_visits:read` | Bandeja paginada de inmuebles filtrable por filtros operativos, `prioridad`, `estado`, `calidad_datos` y búsqueda por texto (`buscar`). |
| `GET` | `/api/v1/visitas` | `field_visits:read` | Lista visitas registradas filtrables por `id_inmueble`, `estado` y `prioridad`. |
| `GET` | `/api/v1/visitas/{visit_id}` | `field_visits:read` | Ficha detallada de la visita, historial de eventos y observaciones registradas. |
| `POST` | `/api/v1/visitas` | `field_visits:write` + CSRF | Crea o programa una nueva visita territorial validando existencia del inmueble en el snapshot. |
| `PATCH` | `/api/v1/visitas/{visit_id}` | `field_visits:write` + CSRF | Reprograma, cambia estado o cancela (con motivo obligatorio). Cambiar a `revisada` exige además `field_visits:review`. |
| `POST` | `/api/v1/visitas/{visit_id}/observaciones` | `field_visits:write` + CSRF | Registra observaciones técnicas estructuradas sin alterar `RISK-001` ni `DATA-002`. |
| `POST` | `/api/v1/visitas/{visit_id}/finalizar` | `field_visits:write` + CSRF | Finaliza la visita de campo pasando a `realizada` o `pendiente_revision`. |

---

## 7. BAQ Reports (`/api/v1/reports`)

Consulta las variantes admitidas de `tipo` y sus requerimientos en [docs/REPORTS.md](REPORTS.md). Límite de payload: 16 KB.

| Método | Ruta | Permiso requerido | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reports/catalogo` | `reports:read` | Lista los tipos de informe PDF/CSV habilitados según los permisos del funcionario y zonas autorizadas. |
| `POST` | `/api/v1/reports/generar` | `reports:read` + `reports:generate` + permiso origen + CSRF | Genera PDF A4 en memoria (`diagnostico`, `prevencion`, `inmueble`, `simulacion`, `optimizacion` o `evidencia`) con `Content-Disposition: attachment`. |
| `POST` | `/api/v1/reports/exportar` | `reports:read` + `reports:generate` + permiso origen + CSRF | Exporta CSV UTF-8 en memoria (`ranking`, `prevencion`, `simulacion` o `optimizacion`) con `Content-Disposition: attachment`. |

---

## 8. BAQ Alerts y BAQ Citizen (`/api/v1/alertas`, `/api/v1/ciudadano`)

Consulta los esquemas y formato SSE en [contracts/CITIZEN_ALERTS.md](../contracts/CITIZEN_ALERTS.md).

### Panel operativo (`/api/v1/alertas`)

| Método | Ruta | Permiso requerido | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/alertas` | `alerts:read` | Lista alertas de simulacro creadas y métricas agregadas de entrega/lectura y conexiones SSE activas. |
| `GET` | `/api/v1/alertas/destinatarios` | `alerts:read` | Lista cuentas ciudadanas elegibles (sin exponer datos sensibles de contacto), localidad, consentimiento y estado de conexión. |
| `GET` | `/api/v1/alertas/{alert_id}` | `alerts:read` | Detalle operativo de una alerta y estado por entrega (`pendiente`, `recibida`, `leida`). |
| `POST` | `/api/v1/alertas` | `alerts:create` (+ `alerts:send` si `confirmar_envio=true`) + CSRF | Crea alerta garantizando etiqueta de simulacro en servidor; solo transmite si `confirmar_envio=true`. |
| `POST` | `/api/v1/alertas/{alert_id}/enviar` | `alerts:send` + CSRF | Emite por SSE una alerta previamente creada tras confirmación humana (sujeta a rate limit `BAQ_ALERTS_RATE_LIMIT`). |
| `POST` | `/api/v1/alertas/sesiones/{citizen_id}/revocar` | `alerts:manage` + CSRF | Marca la sesión ciudadana como revocada y cierra su flujo SSE activo. |

### Portal ciudadano (`/api/v1/ciudadano`)

Todas estas rutas exigen cookie `baq_session` con rol `citizen` y rechazan tokens en parámetros de URL.

| Método | Ruta | CSRF | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/ciudadano/perfil` | No | Devuelve localidad configurada, estado de `consent_enabled` y etiqueta pseudonimizada. |
| `PATCH` | `/api/v1/ciudadano/preferencias` | Sí | Actualiza localidad (`Riomar`, `Norte-Centro Histórico`, `Suroriente`, `Suroccidente`, `Metropolitana`) y consentimiento explícito. |
| `GET` | `/api/v1/ciudadano/alertas` | No | Historial de alertas entregadas exclusivamente a la cuenta autenticada. |
| `GET` | `/api/v1/ciudadano/alertas/stream` | No | Stream SSE (`text/event-stream`) con eventos `connected`, `alert`, `heartbeat` (cada 15 s) y `revoked`; soporta reconexión con `Last-Event-ID`. |
| `POST` | `/api/v1/ciudadano/alertas/{alert_id}/recibir` | Sí | Registra confirmación real de recepción por parte del cliente. |
| `POST` | `/api/v1/ciudadano/alertas/{alert_id}/leer` | Sí | Marca la alerta como leída por la persona ciudadana. |
