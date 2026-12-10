# RELEASE-002 · Validación integrada de BAQ Fusion

Validación sobre `fix/release-final`, con base `4ad32d0` de `origin/fix/release-validation`. Se reutilizó el snapshot sintético DATA-002 v1, con corte del 9 de diciembre de 2026. Su identificador completo es `DATA-002-v1:89ae7864fb61d2c9ee13eba9a16ed6db5ee25ab9996b13a18e7a74458ef1a92a`. Entorno de prueba con Python 3.12.16, Node 22.23.1, Docker Compose 5.8.1 y Chromium.

## 1. Recuperación y auditoría

El worktree estaba limpio. Entre `63657e8` de `origin/fix/final-integration` y `4ad32d0` hay un solo commit, con 28 archivos modificados. Incluye la corrección de 401 y 403 en los clientes, el registro y acceso ciudadano, consentimiento inicial desactivado, la revalidación de sesiones SSE y ajustes en Docker/Nginx. Las pruebas de alertas agregan deduplicación y revocación durante una espera. Las pruebas de frontend esperan el resultado HTTP y distinguen acceso denegado de cierre de sesión. Se conservaron estas correcciones. Hacían falta una ejecución completa de regresiones, confirmación de QVAC real en el despliegue y evidencias reproducibles de la demostración.

## 2. QVAC real

Se cargó la configuración privada existente y se usó `qwen4-mtp` por HTTPS mediante Nginx y FastAPI. El estado del proveedor pasó de `sin_verificar` a `disponible`. Se inició sesión con `official_analyst` y `copilot:use`. La verificación devolvió 401 sin sesión, 403 para `official_viewer` y `citizen`, y 403 al enviar una pregunta sin CSRF con una sesión autorizada.

| Consulta | HTTP y duración | ID de solicitud | Evidencia devuelta |
| --- | --- | --- | --- |
| Atención prioritaria | 200 · 3,95 s | `24c45d35c7df46ceb8f4bbb921468afd` | E1 de Riesgo. 910 inmuebles únicos, 929 evaluaciones, 38 no evaluables y 28 evaluaciones de nivel alto. La respuesta distinguió 39 inmuebles urgentes y 181 de prioridad alta, para 220 inmuebles con prioridad de inspección urgente o alta. |
| Factores de INM-00351 | 200 · 5,60 s | `82c45c2ce1534f1cbf67d467ef6c055c` | E1 de RISK-001. Inundación en ZI-05, 68,64 puntos, nivel alto. Componentes de amenaza 0,963, exposición 1,000 y vulnerabilidad 0,713. |
| Zona, plan y comparación en ZI-01 | 200 · 7,36 s | `59bd8ca9d69d4bf98ea4ec9b48be2bca` | E1 de zonas, E2 de Planner y E3/E4 de Twin. El plan cubre 95 inmuebles y 497 personas. Control en cauce arroja 10 inmuebles y 72 personas que bajarían de nivel. Drenaje en INM-00066 arroja 0 y 0. |
| Zonas de inundación | 200 · 10,29 s | `4c072a17b38c4d0092d905ed6af58a35` | E1–E3 de Mapa, con paginación de registros de amenaza. Los niveles de amenaza del mapa se interpretan junto a los indicadores de riesgo para priorizar. |

Cada evidencia incluyó identificador, módulo, snapshot, fecha de corte y naturaleza. FastAPI ejecutó las herramientas deterministas. Twin marcó sus resultados como `simulacion_hipotetica`. En la primera consulta, el modelo confundió 28 evaluaciones altas con inmuebles. Se incorporó el resumen del alcance filtrado de Intelligence, con `inmuebles_unicos_por_prioridad_inspeccion` como campo explícito. La prueba coteja ese resumen con la ruta territorial y comprueba que la proyección pública siga suprimida.

El proveedor real completó las consultas anteriores sin un 503 de saturación observado. El manejo de 503 se comprobó con transporte simulado, incluidos reintento del mismo payload, diagnóstico sanitizado, `Retry-After` que excede el plazo y salida `qvac_ocupado`. Playwright usa el proveedor simulado `baq-e2e-mock` en loopback. Ambas suites se registran por separado de la inferencia real.

Con QVAC real y un backend temporal aislado, se cerró la conexión cliente tras 0,2 s y el servidor registró la cancelación 499 en 202,07 ms (`03946414d1c74e3bab1fe2d6726cd8ff`). Una segunda consulta con plazo total configurado de 1 s devolvió 504 `qvac_timeout` en 1,01 s (`9832e7bbb96d479e9e46c073e9df181d`). El despliegue de demostración conservó su plazo configurado de 120 s.

## 3. Docker, seguridad y SSE

Se usó el proyecto aislado `baq-release-002` en `http://127.0.0.1:18082`. Compose validó la configuración y construyó ambas imágenes. Los dos servicios quedaron saludables. FastAPI devolvió 200 en `/health` y `/ready`, con el identificador del snapshot en readiness. El backend corrió como 1000:1000 y el proceso principal de Nginx pasó de root a UID 101. Nginx escucha en el puerto interno 8080. El puerto del host sigue definido por `BAQ_HTTP_PORT`.

Se verificaron montajes de solo lectura en `/mnt/snapshot/{data,plan,risk}`, `/mnt/evidence/ML-001.json`, `/mnt/evidence/plots` y `/mnt/models`. El volumen `baq-release-002_runtime` conserva las tres bases operativas. Se crearon un administrador inicial y una visita sintética para INM-00351, se emitió un simulacro y se recrearon ambos contenedores con `--force-recreate`. Cambiaron sus identificadores. El mismo volumen conservó las sesiones vigentes, la revocación, la visita programada y la alerta con sus dos estados de lectura. Se volvió a comprobar la persistencia tras recrear solo el backend final.

El navegador y la API comparten origen. Se verificaron la cookie HttpOnly y SameSite=Lax, CSRF, la ficha PDF y el ranking CSV con `Content-Disposition: attachment`. En el muestreo el PDF válido tuvo 6498 bytes y el CSV válido 24 033 bytes. Se recargaron directamente seis rutas SPA a través de Nginx.

### Evidencia de SSE por Nginx

- Cuatro sesiones independientes de prueba, un administrador y tres ciudadanos. Dos se suscribieron a Suroriente y uno a Riomar. Se comprobó que el consentimiento de las cuentas nuevas empezaba desactivado.
- Los tres streams emitieron `connected` en 0,019–0,024 s. El simulacro de Suroriente llegó a las dos cuentas de esa localidad en 0,041 s desde el inicio del envío. Riomar mantuvo el historial vacío y su intento de confirmar la alerta ajena devolvió 404.
- La reconexión recuperó una entrega pendiente. El detalle operativo quedó en dos recibidas, una leída y cero pendientes. La suite backend verificó deduplicación con `Last-Event-ID`.
- La revocación de Riomar desde Administración emitió `revoked` y cerró el stream en 13,39 s, dentro del intervalo de heartbeat de 15 s. La API devolvió 401 a la cookie revocada.
- Tras el build final de Nginx sin root, la sesión vigente emitió `connected` en 0,064 s y un heartbeat en 15,079 s. La cookie revocada volvió a recibir 401 al abrir el stream.
- El historial y las confirmaciones por cuenta sobrevivieron a la recreación. La entrega se hizo dentro del portal aislado con datos sintéticos.

## 4. Regresiones

| Validación | Resultado |
| --- | --- |
| Backend completo | 43 de 43 aprobadas en 32,334 s, sin omisiones. |
| Contratos de integración con DATA-002 | 7 de 7 aprobados en 1,984 s, incluida la proyección del lote. |
| Vitest | 81 de 81 aprobadas en 21 archivos, en 45,19 s. |
| TypeScript | `tsc --noEmit` completado con código 0. |
| Producción | Vite completó el build con código 0. Reportó chunks mayores de 500 kB. |
| Playwright | 4 de 4 aprobadas en 37,9 s. Administrador, analista, visor y registro ciudadano con proveedor QVAC simulado. |

Las pruebas cubren la distinción de 401 y 403, CSRF, separación de identidades, revocación, acceso administrativo, visitas de campo, adjuntos y los motores de Planner, Twin y Optimizer. El entorno local necesitó las dependencias declaradas de contratos e informes. Playwright requirió acceso a loopback fuera del sandbox para iniciar sus tres servidores. Las comprobaciones se repitieron sin modificar las protecciones ni reducir las aserciones.

Una corrida de Playwright que coincidió con la recreación del stack obtuvo 3 aprobadas y 1 fallo. La traza del visor mostró `ERR_NETWORK_CHANGED` al cargar un módulo JavaScript, antes de que apareciera el formulario de acceso. Se repitió la suite con el stack estable y la misma configuración de pruebas.

## 5. Estado de módulos y revisión visual

| Módulos | Estado comprobado |
| --- | --- |
| Dashboard, mapa y BAQ Explain | Dashboard operativo con 910 inmuebles. Mapa 3D activado en Chromium con un canvas WebGL. Se abrió la ficha individual de INM-00351 y se cotejó su evaluación. |
| Planner y Twin | Transferencia real desde la estrategia compartida de ZI-01. Twin recibió la estrategia y respondió HTTP 200 tras confirmar supuestos, en perfil intermedio. |
| Optimizer | Para ZI-05, presupuesto de COP 250 000 000 y objetivo inmuebles que bajan de nivel, devolvió cartera factible de COP 224 000 000 y valor objetivo 8. |
| Monitor y TimeLens | Replay e histórico sintético cubiertos por la suite backend. |
| Intelligence Lab | Lectura y controles de acceso cubiertos por la suite backend. Evidencias montadas en solo lectura. ML-001 conserva su condición experimental. |
| Reports y Field | Probados en backend y Vitest, con adjuntos y persistencia operativa verificados por Docker. |
| Seguridad y Administración | Cookies, CSRF, autorización por rol, aislamiento ciudadano y revocación verificados. |
| Citizen y Alerts | Segmentación, reconexión, lecturas independientes y revocación comprobadas por SSE. |
| Copilot | Consultas reales con herramientas y evidencia. Fallos controlados cubiertos por pruebas con transporte simulado. |

Se verificaron tres pantallas en escritorio a 1440 px y ocho rutas operativas en modo oscuro a 390 px sin desbordamiento horizontal de la página. Se detectó un aviso obsoleto que presentaba a FastAPI y RISK-001 como desconectados. Se actualizó el aviso común de demostración y el pie de página para reflejar el snapshot sintético.

## 6. Arranque reproducible

Ejecuta desde la raíz del worktree. Ajusta las rutas solo si el snapshot o la configuración privada se encuentran en otro directorio.

```bash
set -a
source ~/.local/share/baq-fusion/snapshot-v1/snapshot.env
source ~/.config/baq-fusion/qvac.env
set +a
export BAQ_UID="$(id -u)" BAQ_GID="$(id -g)"
export BAQ_BIND_IP=127.0.0.1 BAQ_HTTP_PORT=18082

docker compose -p baq-release-002 config --quiet
docker compose -p baq-release-002 up --build -d --wait
docker compose -p baq-release-002 ps
docker compose -p baq-release-002 exec backend python -m backend.scripts.create_admin
```

Crea el administrador una vez por volumen. El CLI pide correo, contraseña de al menos 12 caracteres y confirmación. Abre `/acceso` con esa cuenta. Para una sesión de analista de demostración, registra una cuenta sintética desde otro perfil del navegador, reemplaza el rol ciudadano por `official_analyst` desde `/administracion` y vuelve a iniciar sesión con esa cuenta.

Para repetir pruebas con el snapshot cargado, usa las dependencias de ejecución y las declaradas por QA. Playwright administra su proveedor mock.

```bash
uv pip install -r backend/requirements.txt -r backend/tests/requirements-reports.txt -r contracts/requirements-test.txt
.venv/bin/python -m unittest discover -v -s backend/tests
.venv/bin/python -m unittest discover -v -s tests/integration -p test_contracts.py
npm --prefix frontend ci
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run typecheck
npm --prefix frontend run build
BAQ_SNAPSHOT_ENV="$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env" npm --prefix frontend run test:e2e
```

## Demostración

1. **Riesgo territorial.** Entra como analista en `/panorama`. Identifica los 910 inmuebles y distingue el total de evaluaciones. Abre `/mapa-riesgos`, activa **3D** y filtra **Inundaciones**. Abre `/inmuebles/INM-00351` y elige **BAQ Explain**. Muestra el nivel alto y 68,64 puntos de inundación. Explica la amenaza con las condiciones del cauce y la vulnerabilidad física con el estado estructural y el material.
2. **Simulación.** En `/planes-prevencion`, selecciona ZI-01 y añade **Mitigación de alcance compartido**. Pulsa **Evaluar en BAQ Twin**, revisa el escenario recibido y sus medidas propuestas, confirma los supuestos y pulsa **Simular escenario**. El motor selecciona control en cauce. El escenario intermedio estima 10 inmuebles y 72 personas que bajarían de nivel. Para el segundo escenario, restablece Twin, selecciona de nuevo ZI-01 e inundación, abre **Modo avanzado · Medidas individuales**, busca `INM-00066` y selecciona solo la medida de drenaje. Revisa, confirma los supuestos que solicite el formulario y simula con perfil intermedio. El contraste determinista es 0 inmuebles y 0 personas que bajan de nivel. En `/optimizacion` selecciona ZI-05, escribe `250000000`, conserva el objetivo de inmuebles que bajan de nivel, acepta las condiciones y pulsa **Optimizar presupuesto**.
3. **Copilot sobre motores deterministas.** En `/copilot`, pregunta «Consulta el inmueble INM-00351 con consultar_riesgo_inmueble y explica sus factores con las evidencias». Abre E1 y comprueba puntaje, snapshot y fecha de corte. A continuación pregunta «Para ZI-01 llama consultar_zonas y consultar_plan_prevencion. Con el plan y sus medidas, llama consultar_simulacion para comparar dos escenarios hipotéticos de una medida cada uno. Cita cada evidencia». Abre las evidencias de zona, plan y ambos escenarios y contrasta los resultados con Twin.
4. **Alertas segmentadas.** Abre tres perfiles independientes del navegador y registra tres ciudadanos sintéticos desde `/acceso`. En `/ciudadano/perfil` configura dos en Suroriente y uno en Riomar. Activa el consentimiento expresamente y abre `/ciudadano/alertas` en cada perfil. Como administrador, crea y confirma un simulacro para Suroriente en `/alertas`. Deben recibirlo dos cuentas. Marca como leída en una, recarga la otra y muestra que su entrega sigue recibida. Revoca la sesión de Riomar desde `/administracion` para mostrar el cierre SSE sin emitir otro simulacro.

Si QVAC informa saturación, permite que termine su reintento y continúa con la ficha de Explain, el plan y la simulación determinista en sus módulos. Puedes mostrar las evidencias de la corrida real documentada aquí identificándolas como una ejecución anterior, con su fecha de corte e ID de solicitud. Si haces una demostración con el transporte simulado, identifica esa modalidad antes de la consulta.

## 7. Entrega y pendientes

- Código y pruebas de Copilot en `backend/app/copilot/{service,tools}.py` y `backend/tests/test_copilot.py`.
- Despliegue en `compose.yaml`, `frontend/Dockerfile` y `frontend/nginx.conf`.
- Aviso de demostración en `frontend/src/components/feedback/DemoDataBanner.tsx` y `frontend/src/layouts/AppShell.tsx`.
- Documentación en `README.md`, `backend/COPILOT.md`, `contracts/CITIZEN_ALERTS.md`, `contracts/security/identity.md` y `docs/{ARCHITECTURE,CITIZEN_ALERTS,DEPLOYMENT,PRIVACY,PROGRESS,RELEASE_VALIDATION,REPORTS}.md`.
- Pendientes de validación externa. Prueba en dispositivos móviles físicos por Wi-Fi, TLS con certificado del despliegue institucional y aparición de un 503 natural en el proveedor real. La revisión visual se hizo en Chromium, con móvil emulado y WebGL por software.
- Para consolidar, conserva el snapshot y su volumen, carga la configuración privada de QVAC y revisa las correcciones y contratos en la rama actual. El entorno aislado se conserva para reproducir el recorrido.
