# DEPLOY-001 · Despliegue reproducible

Ejecuta los comandos desde la raíz del repositorio. Necesitas Docker Engine o Docker Desktop con acceso al daemon, el plugin Compose y un snapshot sintético compatible de DATA-002, RISK-001 y PLAN-001. La referencia de dependencias de Intelligence usa Linux x86-64.

## Preparar el snapshot y la configuración

Si ya tienes un lote compatible, carga su `snapshot.env`. Para generar uno nuevo, usa el sample sintético original distribuido por separado. El script admite `--raw /ruta/sample` y escribe en un directorio nuevo. Para regenerar el informe y los gráficos experimentales, instala también `intelligence/requirements-qa.txt` y añade `--with-ml`.

```bash
uv venv --python 3.12.16
source .venv/bin/activate
uv pip install -r backend/requirements.txt -c backend/constraints-docker.txt
mkdir -p "$HOME/.local/share/baq-fusion"
bash backend/prepare_snapshot.sh "$HOME/.local/share/baq-fusion/compose-demo-v1"
```

Crea `.env` una vez con `umask 077 && cp .env.example .env`. Carga `snapshot.env` con `source` en la terminal donde ejecutarás Compose. Las rutas RISK-001 y PLAN-001 deben apuntar a los directorios versionados que contienen sus manifiestos. En Linux, configura `BAQ_UID` y `BAQ_GID` con los resultados de `id -u` e `id -g` del usuario con permiso de lectura sobre el lote. Docker Desktop debe tener acceso a los directorios que se montan.

Los módulos operativos usan sesiones de identidad del backend. Un administrador aprovisiona las cuentas de funcionario con sus roles (`admin`, `official_analyst`, `official_viewer`); los ciudadanos crean su propia cuenta desde `/acceso`. La cookie de sesión es `HttpOnly` y las escrituras requieren el token CSRF que emite `/api/v1/auth/csrf`. No se configura ningún Bearer compartido. `BAQ_COOKIE_SECURE` debe activarse cuando se sirva HTTPS; en la demostración local HTTP se deja en `false`. Mantén `.env` fuera de Git y usa `docker compose config --quiet` para validar la configuración sin imprimir secretos.

| Componente | Configuración comprobada en código |
| --- | --- |
| FastAPI | Python 3.12.16, dependencias directas en `backend/requirements.txt` y transitivas fijadas para Docker. Uvicorn en 8000 dentro de la red Compose, con un proceso y apagado por SIGTERM. |
| React | Node 22, `npm ci` con `frontend/package-lock.json`. Vite compila con `VITE_API_BASE_URL=/api/v1` y `VITE_TWIN_DEMO=false`. Nginx corre como `nginx` en el puerto interno 8080, sirve las rutas de React y reenvía la API en el mismo origen. |
| Intelligence | `BAQ_DATA_PATH`, `BAQ_RISK_PATH` y `BAQ_PLAN_PATH` seleccionan montajes de solo lectura. Compose traduce las rutas del host a rutas dentro del contenedor. |
| ML-001 y Reports | FastAPI consume `BAQ_ML_REPORT_PATH` y `BAQ_ML_PLOTS_PATH`. Los defaults montan el JSON y los PNG versionados. Los modelos entrenados se conservan fuera del contenedor para revisión experimental. ReportLab genera PDF y la API transmite PDF y CSV con `Content-Disposition`. |
| Field | `BAQ_FIELD_DB_PATH` apunta a `/var/lib/baq-fusion/field_visits.sqlite3`. El volumen `runtime` conserva SQLite y sus archivos auxiliares al recrear el backend. Mantén el mismo proyecto Compose y el mismo UID/GID en reinicios y actualizaciones. |
| Identidad y alertas | `BAQ_DATABASE_URL` apunta a `/var/lib/baq-fusion/identity.sqlite3` y `BAQ_ALERTS_DB_PATH` a `/var/lib/baq-fusion/alerts.sqlite3`. El volumen `runtime` conserva usuarios, roles, sesiones, preferencias y alertas al recrear el backend. `BAQ_ENVIRONMENT` selecciona el entorno y `BAQ_LEGACY_TOKEN_DEV=false` deshabilita el fallback Bearer de desarrollo. |

## Operación

```bash
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
docker compose logs --tail=100 backend frontend
docker compose logs -f backend frontend
docker compose restart backend frontend
docker compose stop
docker compose down
```

En un volumen nuevo, crea el administrador desde el contenedor. El asistente solicita correo, contraseña de al menos 12 caracteres y confirmación. Ingresa luego por `/acceso`. Para asignar una cuenta de demostración a un funcionario, registra primero esa cuenta sintética desde `/acceso` y, en otra sesión, reemplaza su rol `citizen` por el rol oficial en `/administracion`. El cambio revoca su sesión y la cuenta debe iniciar sesión de nuevo.

```bash
docker compose exec backend python -m backend.scripts.create_admin
```

El operador del servidor puede restablecer la contraseña de una cuenta activa con `docker compose exec backend python -m backend.scripts.manage_identity reset-password`. Confirma la identidad del titular por el canal autorizado antes de ejecutar el comando. El cambio revoca todas sus sesiones y conserva sus roles.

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
6. Al terminar, revoca las sesiones de demostración desde Administración cuando corresponda. Detén los servicios de la demostración con `docker compose stop` y devuelve `BAQ_BIND_IP` a `127.0.0.1`.

## Alcance de despliegue y evidencia de validación

- Usar HTTPS con un certificado de confianza para producción. Acordar dónde termina TLS y cómo se transmite el esquema HTTPS a FastAPI desde un proxy de confianza. La configuración incluida sirve HTTP para la demostración.
- Nginx sirve la ruta ciudadana SSE con buffering, caché y compresión desactivados. El servidor emite heartbeats cada 15 segundos y el proxy permite 210 segundos de inactividad.
- RELEASE-002 verificó el mismo origen, las cookies, CSRF, los adjuntos, SSE y la persistencia tras recrear ambos contenedores con el mismo volumen. La demostración en dispositivos físicos queda pendiente. [Informe de validación](RELEASE_VALIDATION.md)
