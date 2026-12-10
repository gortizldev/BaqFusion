# DEPLOY-001 · Despliegue reproducible

Ejecuta los comandos desde la raíz del repositorio. Necesitas Docker Engine o Docker Desktop con acceso al daemon, el plugin Compose y un snapshot sintético compatible de DATA-002, RISK-001 y PLAN-001. La referencia de dependencias de Intelligence usa Linux x86-64.

## Preparar el snapshot y la configuración

Si ya tienes un lote compatible, reutiliza las tres rutas de su `snapshot.env`. Para generar uno nuevo, coloca el sample sintético original distribuido por separado en `data/raw/`. El script reutiliza la preparación de Intelligence y escribe en un directorio nuevo.

```bash
uv venv --python 3.12.16
source .venv/bin/activate
uv pip install -r backend/requirements.txt -c backend/constraints-docker.txt
mkdir -p "$HOME/.local/share/baq-fusion"
bash backend/prepare_snapshot.sh "$HOME/.local/share/baq-fusion/compose-demo-v1"
```

Crea `.env` una vez con `umask 077 && cp .env.example .env`. Copia a ese archivo las tres rutas absolutas de `snapshot.env`, omitiendo el prefijo `export`. Las rutas RISK-001 y PLAN-001 deben apuntar a los directorios versionados que contienen sus manifiestos. En Linux, configura `BAQ_UID` y `BAQ_GID` con los resultados de `id -u` e `id -g` del usuario con permiso de lectura sobre el lote. Docker Desktop debe tener acceso a los directorios que se montan.

Los módulos operativos usan sesiones de identidad del backend. Un administrador aprovisiona las cuentas de funcionario con sus roles (`admin`, `official_analyst`, `official_viewer`); los ciudadanos crean su propia cuenta desde `/acceso`. La cookie de sesión es `HttpOnly` y las escrituras requieren el token CSRF que emite `/api/v1/auth/csrf`. No se configura ningún Bearer compartido. `BAQ_COOKIE_SECURE` debe activarse cuando se sirva HTTPS; en la demostración local HTTP se deja en `false`. Mantén `.env` fuera de Git y usa `docker compose config --quiet` para validar la configuración sin imprimir secretos.

| Componente | Configuración comprobada en código |
| --- | --- |
| FastAPI | Python 3.12.16, dependencias directas en `backend/requirements.txt` y transitivas fijadas para Docker. Uvicorn en 8000 dentro de la red Compose, con un proceso y apagado por SIGTERM. |
| React | Node 22, `npm ci` con `frontend/package-lock.json`. Vite compila con `VITE_API_BASE_URL=/api/v1` y `VITE_TWIN_DEMO=false`. Nginx sirve las rutas de React y reenvía la API en el mismo origen. |
| Intelligence | `BAQ_DATA_PATH`, `BAQ_RISK_PATH` y `BAQ_PLAN_PATH` seleccionan montajes de solo lectura. Compose traduce las rutas del host a rutas dentro del contenedor. |
| ML-001 y Reports | FastAPI consume `BAQ_ML_REPORT_PATH` y `BAQ_ML_PLOTS_PATH`. Los defaults montan el JSON y los PNG versionados. `BAQ_ML_MODELS_DIR` monta opcionalmente artefactos experimentales de confianza en `/mnt/models`. La API actual consulta evidencias y no deserializa modelos. ReportLab genera PDF y la API transmite PDF y CSV con `Content-Disposition`. |
| Field | `BAQ_FIELD_DB_PATH` apunta a `/var/lib/baq-fusion/field_visits.sqlite3`. El volumen `runtime` conserva SQLite y sus archivos auxiliares al recrear el backend. Mantén el mismo proyecto Compose y el mismo UID/GID en reinicios y actualizaciones. |
| Identidad y alertas | `BAQ_DATABASE_URL` apunta a `/var/lib/baq-fusion/identity.sqlite3` y `BAQ_ALERTS_DB_PATH` a `/var/lib/baq-fusion/alerts.sqlite3`. El volumen `runtime` conserva usuarios, roles, sesiones, preferencias y alertas al recrear el backend. `BAQ_ENVIRONMENT` selecciona el entorno y `BAQ_LEGACY_TOKEN_DEV=false` deshabilita el fallback Bearer de desarrollo. |

## Operación

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose logs --tail=100 backend frontend
docker compose logs -f backend frontend
docker compose restart backend frontend
docker compose stop
docker compose down
```

`stop` conserva los contenedores y `down` conserva el volumen nombrado. Vuelve a ejecutar `docker compose up -d` para arrancar con las imágenes existentes. Tras cambiar `.env`, usa `up -d` para aplicar la configuración al recrear los servicios. Evita `down -v` si necesitas conservar las visitas.

```bash
docker compose exec -T backend python -c 'from urllib.request import urlopen; print(urlopen("http://127.0.0.1:8000/health").read().decode())'
docker compose exec -T backend python -c 'from urllib.request import urlopen; print(urlopen("http://127.0.0.1:8000/ready").read().decode())'
curl -fsS http://127.0.0.1:8080/api/v1/public/indicadores
```

`/health` comprueba el proceso. `/ready` devuelve 503 si el snapshot no se activó. Compose espera la disponibilidad del snapshot antes de iniciar Nginx. El healthcheck de Nginx comprueba `index.html`. El replay de Monitor y las evidencias ML se verifican desde sus rutas porque readiness comprueba únicamente el snapshot principal. Si el backend no queda listo, revisa logs, rutas, manifiestos y permisos de lectura, incluyendo las etiquetas del host en Linux con SELinux.

## QVAC externo

Configura `QVAC_ENABLED=true`, `QVAC_BASE_URL` con la URL HTTPS autorizada, `QVAC_API_TOKEN` y `QVAC_MODEL` con el alias del proveedor. El código acepta una URL de chat completa o construye `/chat/completions` bajo la ruta base del proveedor. Para un origen sin ruta añade `/v1/chat/completions`. El backend necesita salida DNS y HTTPS. Su cliente mantiene la validación TLS y rechaza redirecciones. El token vive en el entorno del backend.

`QVAC_TIMEOUT_SECONDS` admite de 1 a 180 segundos y vale 45 por defecto. `QVAC_MAX_GENERATION_TOKENS` admite de 256 a 4096 y vale 2048 por defecto. Nginx permite 210 segundos de inactividad al leer la respuesta del backend. Para verificar el servicio, comprueba el estado del Copilot con la sesión de operador y envía una pregunta sobre el snapshot sintético al proveedor autorizado.

## Demostración en dos o tres celulares

1. Conecta el portátil y los dispositivos autorizados a la misma Wi-Fi controlada. Usa solo datos sintéticos en HTTP local.
2. Identifica la IPv4 de Wi-Fi con `ip -4 addr show` en Linux, `networksetup -getinfo Wi-Fi` en macOS o `ipconfig` en Windows. Si la IP es `192.168.1.42`, configura `BAQ_BIND_IP=192.168.1.42` y `BAQ_HTTP_PORT=8080` en `.env`. Ejecuta `docker compose up -d`.
3. Permite TCP entrante al puerto configurado desde los dispositivos autorizados. Revisa el aislamiento de clientes Wi-Fi si los dispositivos no se alcanzan. Mantén cerrado el reenvío de puertos del router hacia Internet.
4. En los celulares abre `http://192.168.1.42:8080`. Para comprobar la API desde el navegador del celular abre también `http://192.168.1.42:8080/api/v1/public/indicadores` y confirma que devuelve JSON. `127.0.0.1` apunta siempre al dispositivo que abre la URL.
5. En los dispositivos que deban consultar datos operativos, inicia sesión en `/acceso` con una cuenta de funcionario y navega entre páginas desde el menú del panel. Comprueba el Dashboard (`/panorama`), mapa (`/mapa-riesgos`), ficha (`/inmuebles`), Planner (`/planes-prevencion`), Twin (`/simulador`), Optimizer (`/optimizacion`), Monitor (`/monitoreo`) y TimeLens (`/analisis-historico`). En `/informes`, descarga un PDF y un CSV. Programa una visita en `/visitas-campo`, guarda su ID, ejecuta `docker compose restart backend` y confirma desde otro dispositivo que la visita sigue disponible. Verifica que al cerrar sesión la cookie se invalida y que `/administracion` vuelve a `/acceso`.
6. Al terminar, detén los servicios con `docker compose stop` y devuelve `BAQ_BIND_IP` a `127.0.0.1`. Si quieres retirar el permiso de la demo, elimina o rota el token y aplica el cambio con `docker compose up -d`.

## Segunda validación con Security y Citizen

- Usar HTTPS con un certificado de confianza para producción. Acordar dónde termina TLS y cómo se transmite el esquema HTTPS a FastAPI desde un proxy de confianza. La configuración incluida sirve HTTP para la demostración.
- Verificar con Security las cookies de sesión, sus atributos `HttpOnly` y `SameSite`, los orígenes permitidos y la protección CSRF en operaciones de escritura. Mantener la API bajo el mismo origen y conservar las protecciones de producción. Los directorios de identidad, sesiones y alertas viven en el volumen `runtime`; probar inicio, expiración, revocación y persistencia tras recrear el contenedor.
- Confirmar la ruta SSE de Citizen/Alerts bajo `/api/`. Nginx reenvía sin buffering, caché ni compresión. El servidor SSE debe emitir heartbeats por debajo del timeout del proxy. Un intervalo de 15–30 segundos deja margen. Comprobar entrega incremental y reconexión en dos móviles con cuentas ciudadanas reales del entorno y el mismo almacenamiento de alertas.

## Validación de DEPLOY-001

En Linux x86-64 se ejecutaron `docker compose config --quiet`, `build`, `up -d` y `ps` sobre un proyecto con el snapshot sintético. Backend y frontend quedaron saludables. Se comprobaron `/health`, `/ready`, el UID 1000 y los montajes de solo lectura. A través de Nginx se validaron indicadores públicos, registro ciudadano, inicio de sesión, sesión, CSRF, preferencias y alertas ciudadanas. Tras `docker compose restart backend`, la identidad y las alertas persistieron en `/var/lib/baq-fusion`.

La suite de backend ejecutó 43 pruebas con el snapshot sintético y SQLite temporal. Los contratos ejecutaron 7 pruebas. El frontend ejecutó 81 pruebas Vitest en 21 archivos y `tsc --noEmit` terminó sin errores. Playwright ejecutó 4 pruebas E2E contra FastAPI y Vite reales: administrador, analista, visor y registro ciudadano; las cuatro pasaron e incluyeron CSRF en simulación y Copilot, restricciones por rol y bloqueo de datos individuales. La prueba de Copilot usó el proveedor QVAC simulado en `127.0.0.1:8010`, no un proveedor externo.

Quedan pendientes la prueba con dispositivos físicos en la Wi-Fi de la demostración, la consulta a un proveedor QVAC externo real y la validación de sesiones y SSE entre múltiples dispositivos.
