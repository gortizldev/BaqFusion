# Guía de módulos de BAQ Fusion 3.0

Este documento describe los **15 módulos funcionales** implementados en BAQ Fusion 3.0 (además de la portada institucional `/` y rutas auxiliares de acceso `/acceso-denegado`), agrupados por dominio operativo y ciudadano.

> **Alcance de los datos:** Todos los módulos operan sobre el snapshot sintético validado `DATA-002` (`910` inmuebles únicos, `1.220` hogares agregados, `4.560` personas, `14` zonas de amenaza, `929` evaluaciones inmueble–amenaza, `139` eventos históricos y `2.880` registros horarios de precipitación).

---

## Tabla de contenido

1. [Diagnóstico territorial](#1-diagnóstico-territorial)
2. [Planificación, simulación y optimización](#2-planificación-simulación-y-optimización)
3. [Monitoreo, histórico e inteligencia artificial](#3-monitoreo-histórico-e-inteligencia-artificial)
4. [Operación en terreno, informes y control de acceso](#4-operación-en-terreno-informes-y-control-de-acceso)
5. [Ciudadanía y alertas en tiempo real](#5-ciudadanía-y-alertas-en-tiempo-real)

---

## 1. Diagnóstico territorial

### 1.1. BAQ Panorama (`/panorama`)
- **Rol en la plataforma:** Centro de operaciones territorial inicial tras la autenticación de funcionario.
- **Endpoints:** `GET /api/v1/indicadores?incluir_resumen=true`, `GET /api/v1/zonas`, `GET /api/v1/riesgos`.
- **Permiso RBAC:** `territory:read` (y `risk:read` para detalle de evaluaciones).
- **Motor / datos:** [data_processing](../intelligence/data_processing/README.md) (`DATA-002`), [risk_engine](../intelligence/risk_engine/README.md) (`RISK-001`), [prevention_planner](../intelligence/prevention_planner/README.md) (`PLAN-001`).
- **Capacidades clave:**
  - Filtros territoriales por amenaza (`inundacion`, `deslizamiento`, `incendio_forestal`), localidad y zona.
  - Diferenciación explícita entre universo de **inmuebles únicos (`910`)**, **pares evaluados inmueble–amenaza (`929`)**, **evaluaciones no evaluables (`38`)** y **prioridad de inspección** (`39` urgentes, `181` altas, `623` medias, `67` bajas).
  - Tabla de zonas prioritarias, distribución de niveles de riesgo (`bajo`, `moderado`, `alto`, `critico`), panel de confianza y discrepancias territoriales (`153` inmuebles con discrepancias detectadas en el lote), vista cartográfica territorial integrada y accesos directos a los demás módulos.
- **Límites metodológicos:** No muestra datos individuales de hogares ni inventa tasas o tendencias temporales inexistentes en el snapshot.

### 1.2. BAQ Risk Map 2D/3D (`/mapa-riesgos`)
- **Rol en la plataforma:** Explorador geoespacial interactivo en pantalla amplia con modo 2D y perspectiva analítica 3D.
- **Endpoints:** `GET /api/v1/zonas`, `GET /api/v1/riesgos`, `GET /api/v1/inmuebles` (operativo); `GET /api/v1/public/zonas` (consulta pública).
- **Permiso RBAC:** `territory:read`.
- **Motor / tecnología:** MapLibre GL JS + `react-map-gl` sobre GeoJSON en `EPSG:4326` (orden `[longitud, latitud]`), con estilo OpenFreeMap Positron/Dark, selector de estilo local sin teselas externas y respaldo 2D sin WebGL (`Fallback2DMap`).
- **Capacidades clave:**
  - Capas configurables: zonas de amenaza, puntos y agrupación WebGL de inmuebles (vista operativa), nivel de riesgo, calidad de información y prioridad de inspección.
  - En modo 3D se extruyen huellas volumétricas del esquema base `openmaptiles/building` cuando existen en las teselas o columnas analíticas debidamente etiquetadas como métrica y nunca como altura catastral real.
  - Panel contextual lateral (o inferior en móvil) con acceso directo a ficha individual (`BAQ Explain`) y a programación de visita (`BAQ Field`).
- **Límites y privacidad:** La consulta pública solo recibe polígonos de zonas y metadatos agregados sin coordenadas individuales de predios ni domicilios.

### 1.3. Property Intelligence y BAQ Explain (`/inmuebles`, `/inmuebles/:id`)
- **Rol en la plataforma:** Consulta, ranking y explicación determinista del riesgo por inmueble y amenaza.
- **Endpoints:** `GET /api/v1/inmuebles?incluir_evaluaciones=true`, `GET /api/v1/inmuebles/{id}`, `GET /api/v1/riesgos`.
- **Permiso RBAC:** `properties:read` (exclusivo de funcionarios).
- **Motor / datos:** `RISK-001` (`RiskEvaluator`, [docs/RISK_MODEL.md](RISK_MODEL.md)).
- **Capacidades clave:**
  - Listado paginado con búsqueda por identificador, filtros por localidad, barrio, zona, amenaza, nivel de riesgo, prioridad de inspección, estado de evaluación y calidad de datos.
  - Ordenamiento determinista `RISK-001` (puntaje descendente, desempate por identificador y código de amenaza), manteniendo explícitamente los casos `no_evaluable` separados de `bajo`.
  - **BAQ Explain** en la ficha individual (`/inmuebles/:id`): visualiza el modelo multiplicativo `R = 100 × A × V × E` (`Amenaza`, `Vulnerabilidad` física + social y `Exposición`), junto con factores observados, normalizados, pesos, fuente y discrepancias espaciales (`DATA-002`).
  - Integración directa con `BAQ Field` (abrir o programar visita de inspección) y `BAQ Reports` (generar ficha PDF de inmueble).
- **Límites metodológicos:** Los componentes multiplicativos no se presentan como contribuciones porcentuales aditivas ni como valores SHAP. Nunca expone nombres personales, teléfonos ni registros individuales de hogares.

---

## 2. Planificación, simulación y optimización

### 2.1. BAQ Planner (`/planes-prevencion`)
- **Rol en la plataforma:** Diseño y revisión de planes preventivos a partir de las medidas elegibles generadas por `PLAN-001`.
- **Endpoints:** `GET /api/v1/plan?incluir_detalle=true`, `GET /api/v1/simular/catalogo`, `GET /api/v1/zonas`.
- **Permiso RBAC:** `plans:read`.
- **Motor / datos:** [prevention_planner](../intelligence/prevention_planner/README.md) (`PLAN-001`: `1.252` medidas candidatas agregadas en **79 tarjetas de estrategias territoriales** por zona, amenaza, categoría y alcance).
- **Capacidades clave:**
  - Filtrado territorial que actualiza simultáneamente indicadores de cobertura potencial deduplicada, mapa, estrategias recomendadas y medidas candidatas.
  - Visualización transparente de restricciones, precedencias técnicas, necesidad de validación en terreno y costos conocidos vs. costos pendientes de cantidad.
  - Constructor de plan preventivo con envío directo del contexto seleccionado hacia `BAQ Twin` (`/simulador`), además de integraciones de lectura hacia `BAQ Field` y `BAQ Reports`.
- **Límites metodológicos:** Toda medida en `BAQ Planner` es una **candidata de planificación** sujeta a validación técnica; ninguna ruta registra ejecución física real.

### 2.2. BAQ Twin (`/simulador`)
- **Rol en la plataforma:** Gemelo digital para simular efectos hipotéticos de medidas antes y después de intervenir.
- **Endpoints:** `GET /api/v1/simular/catalogo`, `POST /api/v1/simular/previsualizar`, `POST /api/v1/simular`.
- **Permiso RBAC:** `simulation:execute` (`plans:read` para consultar el catálogo).
- **Motor / datos:** [digital_twin](../intelligence/digital_twin/README.md) (`SIM-001`).
- **Capacidades clave:**
  - Selección por **estrategias generales** (`ids_estrategia`, hasta 5 por zona y amenaza) o **modo avanzado** con medidas individuales (`ids_intervencion`, hasta 32 medidas por escenario).
  - Previsualización determinista (`POST /api/v1/simular/previsualizar`) que detecta incompatibilidades y solapamientos de efectos sin alterarlos silenciosamente, exigiendo confirmación explícita (`aceptar_validacion_condicionada: true`) sobre supuestos de visita técnica, dependencias o traslado hipotético con destino desconocido.
  - Evaluación en **3 perfiles de sensibilidad** (`conservador`, `intermedio`, `optimista`), deduplicación de beneficiarios únicos y mapa comparativo antes/después.
  - Concurrencia controlada en servidor (máximo 2 simulaciones simultáneas por proceso; responde HTTP `429` con `Retry-After: 1` ante saturación).
  - *Nota de desarrollo:* `VITE_TWIN_DEMO=true` permite reproducción estática aislada solo cuando se habilita explícitamente.

### 2.3. BAQ Optimizer (`/optimizacion`)
- **Rol en la plataforma:** Asignación matemática óptima de presupuesto en pesos colombianos (COP) entre medidas candidatas factibles.
- **Endpoints:** `POST /api/v1/optimizar?incluir_detalle=true`, `GET /api/v1/plan`.
- **Permiso RBAC:** `optimization:execute` (`plans:read` para planes).
- **Motor / datos:** [optimizer](../intelligence/optimizer/README.md) (`OPT-001` con solver MILP `SciPy/HiGHS` y reevaluación conjunta con `SIM-001`).
- **Capacidades clave:**
  - Selección de plan/zona, presupuesto entero en COP, objetivo de optimización compatible con `ARCH-001` (por ejemplo, inmuebles que reducen nivel de riesgo) y perfil de sensibilidad.
  - Devuelve estado del solver (`optima_lineal` vs. incumbente factible, o error `503` si no existe solución representable dentro del límite de 3 segundos), cobertura deduplicada, restricciones y análisis de sensibilidad.
  - Botón de transferencia directa (**Evaluar cartera en BAQ Twin**) que traslada la cartera seleccionada al simulador mediante `twinHandoff` para comparar el escenario antes/después.

---

## 3. Monitoreo, histórico e inteligencia artificial

### 3.1. BAQ Monitor (`/monitoreo`)
- **Rol en la plataforma:** Reproducción histórica de lluvia horaria, seguimiento de acumulados y evaluación de umbrales por estación y zona.
- **Endpoints:** `GET /api/v1/monitoreo?incluir_replay=true&incluir_fotogramas=true`.
- **Permiso RBAC:** `monitoring:read`.
- **Motor / datos:** [rainfall_monitor](../intelligence/rainfall_monitor/README.md) (`RAIN-001`, `2.880` registros horarios correspondientes a septiembre de 2026 con zona horaria marcada como desconocida).
- **Capacidades clave:**
  - Controles de replay temporal sobre ventanas `(t - horas, t]`, detalle por estación vinculada a zona y tabla de episodios detectados cuando se superan los umbrales sintéticos.
  - Derivación controlada hacia **BAQ Alerts** (`/alertas?origen=monitor&...`): transfiere zona, estación, fecha histórica, precipitación y umbral como borrador de **simulacro**, manteniendo confirmación humana obligatoria antes de emitir.

### 3.2. BAQ TimeLens (`/analisis-historico`)
- **Rol en la plataforma:** Exploración cronológica e territorial de los eventos históricos del escenario sintético.
- **Endpoints:** `GET /api/v1/historico`.
- **Permiso RBAC:** `history:read`.
- **Motor / datos:** `RAIN-001` + `DATA-002` (`139` eventos históricos sintéticos).
- **Capacidades clave:** Filtrado inclusivo por fechas (`desde`, `hasta`), zona, localidad, barrio y amenaza para contextualizar recurrencia histórica e impactos registrados sin inferir proyecciones automáticas a futuro.

### 3.3. BAQ Intelligence Lab (`/laboratorio-ml`)
- **Rol en la plataforma:** Transparencia y auditoría científica del experimento de aprendizaje automático `ML-001`.
- **Endpoints:** `GET /api/v1/laboratorio-ml`, `GET /api/v1/laboratorio-ml/graficas/{plot_id}`.
- **Permiso RBAC:** `ml_lab:read`.
- **Motor / evidencia:** [machine_learning](../intelligence/machine_learning/README.md) + informe [data/reports/ML-001.md](../data/reports/ML-001.md) y gráficas PNG en `ml/evaluation/ML-001/` montadas en solo lectura (`BAQ_ML_REPORT_PATH`, `BAQ_ML_PLOTS_PATH`).
- **Capacidades clave:** Pestañas estructuradas de Resumen, Modelos (baseline, Poisson, Random Forest y MLP), Validación temporal, Explicabilidad (importancia por permutación) y Evidencia gráfica.
- **Límites metodológicos:** **Solo lectura.** No ejecuta inferencia en línea, no carga modelos serializados dentro del contenedor backend y mantiene `operational_enabled: false`.

### 3.4. BAQ Copilot (`/copilot`)
- **Rol en la plataforma:** Asistente conversacional institucional apoyado en **QVAC** mediante *tool calling* determinista sobre los motores de BAQ Fusion.
- **Endpoints:** `GET /api/v1/copilot/status`, `POST /api/v1/copilot/chat`.
- **Permiso RBAC:** `copilot:use` (exclusivo de funcionarios).
- **Motor / arquitectura:** `backend/app/copilot/` ([backend/COPILOT.md](../backend/COPILOT.md)) + proveedor QVAC HTTPS externo opcional (`QVAC_ENABLED=true`).
- **Herramientas deterministas disponibles en servidor (`backend/app/copilot/tools.py`):**
  1. `consultar_indicadores`
  2. `consultar_zonas`
  3. `consultar_riesgo_inmueble`
  4. `consultar_plan_prevencion`
  5. `consultar_simulacion`
  6. `consultar_optimizacion`
  7. `consultar_alertas`
  8. `consultar_eventos_historicos`
  9. `consultar_resultados_ml`
- **Garantías y límites:**
  - QVAC nunca accede directamente a bases SQLite ni a la red pública; solo propone invocaciones que FastAPI valida contra los permisos del funcionario autenticado.
  - Devuelve el texto redactado junto con tarjetas separadas de **evidencia determinista** (identificador, módulo, versión del snapshot, fecha de corte y naturaleza `simulacion_hipotetica` cuando aplica).
  - Descarta `reasoning_content`, limita payloads a 40 KB y 4 chats concurrentes, cancela al desconectarse el cliente (`499`), controla timeout (`504`) y reintenta únicamente HTTP `503` de saturación del proveedor (hasta 3 reintentos respetando `Retry-After`).

---

## 4. Operación en terreno, informes y control de acceso

### 4.1. BAQ Field (`/visitas-campo`)
- **Rol en la plataforma:** Organización, ejecución y revisión técnica de visitas de inspección en campo.
- **Endpoints:** `/api/v1/visitas/*` (`indicadores`, `pendientes`, listado, detalle, creación, edición, observaciones y finalización — ver [contracts/FIELD_VISITS.md](../contracts/FIELD_VISITS.md)).
- **Permisos RBAC:** `field_visits:read`, `field_visits:write`, y `field_visits:review` para aprobar revisiones finales (`estado = revisada`).
- **Persistencia:** Base SQLite independiente configurada en `BAQ_FIELD_DB_PATH` (tablas `field_visits`, `field_observations` y `field_visit_events`).
- **Capacidades clave:**
  - Bandeja paginada priorizada por defecto según criterio de inspección (`urgente`, `alta`, `media`, `baja`), independiente del nivel de riesgo.
  - Ciclo de estados validado en servidor: `pendiente` -> `programada` -> `realizada` / `pendiente_revision` -> `revisada` (con soporte de reprogramación y cancelación con motivo obligatorio).
  - Formulario *mobile-first* alineado al diccionario `DATA-002` (distinguiendo `No observado`, `No aplica` y `Desconocido`), mapa de inspecciones reutilizando `MapCanvas` y apertura cruzada desde `/mapa-riesgos`, `/inmuebles` y `/planes-prevencion`.
- **Reglas estrictas:** Nunca sobrescribe `data/raw/`, el snapshot oficial ni el puntaje calculado por `RISK-001`, y no solicita nombres de habitantes, documentos, teléfonos ni fotografías de personas.

### 4.2. BAQ Reports (`/informes`)
- **Rol en la plataforma:** Generación en memoria de documentos PDF institucionales y exportaciones tabulares CSV trazables al snapshot activo.
- **Endpoints:** `GET /api/v1/reports/catalogo`, `POST /api/v1/reports/generar` (`application/pdf`), `POST /api/v1/reports/exportar` (`text/csv; charset=utf-8`).
- **Permisos RBAC:** `reports:read` para catálogo; `reports:generate` junto con el permiso del módulo de origen (`risk:read`, `properties:read`, `plans:read`, `simulation:execute`, `optimization:execute`, `ml_lab:read`) para descargar adjuntos.
- **Tipos implementados ([docs/REPORTS.md](REPORTS.md)):**
  - **6 PDF A4 (ReportLab):** Diagnóstico territorial por zona (`diagnostico`), Plan preventivo (`prevencion`), Ficha de inmueble (`inmueble`), Escenario simulado (`simulacion`), Cartera optimizada (`optimizacion`) y Evidencia experimental (`evidencia`).
  - **4 CSV (UTF-8):** Ranking de priorización (`ranking`), Medidas del plan (`prevencion`), Escenario simulado (`simulacion`) y Cartera optimizada (`optimizacion`).
- **Límites:** Adjuntos generados en memoria (`Content-Disposition: attachment`, `Cache-Control: private, no-store`), excluyendo coordenadas y datos personales de hogares en fichas e informes.

### 4.3. BAQ Access Control (`/acceso`, `/perfil`, `/administracion`)
- **Rol en la plataforma:** Gestión integral de identidad, sesiones, RBAC por permisos y auditoría administrativa.
- **Endpoints:** `/api/v1/auth/*` (`login`, `register`, `session`, `csrf`, `logout`) y `/api/v1/admin/*` (`users`, `users/{id}/active`, `users/{id}/roles`, `users/{id}/revoke-sessions`, `audit`).
- **Permisos RBAC:** `/perfil` solo requiere sesión autenticada; `/administracion` requiere `users:manage` (`roles:manage` para cambiar roles y `audit:read` para consultar auditoría).
- **Persistencia:** Base SQLite/SQLAlchemy en `BAQ_DATABASE_URL` (`users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `sessions`, `invitations`, `admin_audit`).
- **Seguridad:** Hash Argon2 (`argon2-cffi`), contraseña mínima de 12 caracteres en registro ciudadano y provisión de administrador (`backend/scripts/create_admin.py`), cookies `HttpOnly` con rotación y verificación `X-CSRF-Token`, limitación de intentos en login/registro (`HTTP 429`), protección contra desactivación o degradación del último administrador activo y revocación inmediata de sesiones activas.

---

## 5. Ciudadanía y alertas en tiempo real

### 5.1. Consulta Pública (`/consulta-publica`)
- **Rol en la plataforma:** Consulta abierta dentro del portal para ciudadanía y visitantes sobre indicadores públicos agregados.
- **Endpoints:** `GET /api/v1/public/indicadores`, `GET /api/v1/public/zonas`.
- **Privacidad:** Muestra geometrías de zonas y estado general sin coordenadas individuales ni conteos por celda mientras permanezcan marcados como `suprimido`.

### 5.2. BAQ Citizen (`/ciudadano`, `/ciudadano/mapa`, `/ciudadano/alertas`, `/ciudadano/perfil`)
- **Rol en la plataforma:** Experiencia *mobile-first* independiente del shell gubernamental (`CitizenLayout`), diseñada para teléfonos móviles y navegadores convencionales mientras la pestaña permanezca abierta.
- **Endpoints:** `/api/v1/public/indicadores`, `/api/v1/public/zonas` y `/api/v1/ciudadano/*` (`perfil`, `preferencias`, `alertas`, `alertas/stream` vía SSE, `alertas/{id}/recibir`, `alertas/{id}/leer`).
- **Localidades soportadas:** `Riomar`, `Norte-Centro Histórico`, `Suroriente`, `Suroccidente` y `Metropolitana`.
- **Privacidad y consentimiento:**
  - El consentimiento de recepción de alertas (`consent_enabled`) **inicia desactivado por defecto** y debe activarse explícitamente en `/ciudadano/perfil`.
  - No expone predios, hogares ni presupuestos internos.
  - Al llegar una alerta por SSE, el cliente muestra aviso inmediato, actualiza el contador de no leídas, confirma recepción real (`/recibir`) y permite marcar lectura manual (`/leer`).

### 5.3. BAQ Alerts (`/alertas`)
- **Rol en la plataforma:** Centro operativo para redactar, previsualizar y enviar simulacros territoriales segmentados por localidad o destinatarios de demostración.
- **Endpoints:** `/api/v1/alertas/*` (listado, detalle, `destinatarios`, creación `POST`, envío `POST /{id}/enviar`, revocación `POST /sesiones/{citizen_id}/revocar`).
- **Permisos RBAC:** `alerts:read`, `alerts:create`, `alerts:send`, `alerts:manage`.
- **Persistencia y tiempo real:** SQLite independiente (`BAQ_ALERTS_DB_PATH`: tablas `alerts`, `alert_subscriptions`, `alert_deliveries`, `alert_events`) + `AlertBroker` SSE en memoria con heartbeats cada 15 segundos, deduplicación por `Last-Event-ID`, revalidación de sesión revocada y control de frecuencia (HTTP `429`).
- **Etiqueta obligatoria:** El backend garantiza la presencia de `"SIMULACRO — BAQ Fusion. No corresponde a una emergencia real."` en cada alerta emitida y prohíbe el envío automático sin confirmación humana. Consulta [docs/CITIZEN_ALERTS.md](CITIZEN_ALERTS.md) y [contracts/CITIZEN_ALERTS.md](../contracts/CITIZEN_ALERTS.md).
