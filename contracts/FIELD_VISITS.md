# Contrato operativo BAQ Field (`FIELD-001`)

Extensión operativa v1 para la gestión de visitas de campo en `/api/v1/visitas`. No se expone bajo `/api/v1/public/*` ni altera el esquema inmutable del snapshot `DATA-002` ni los puntajes `RISK-001`.

## Permisos requeridos (coordinación SEC-002 / SEC-003)

| Permiso | Operaciones cubiertas |
| --- | --- |
| `field_visits:read` | `GET /api/v1/visitas/indicadores`, `GET /api/v1/visitas/pendientes`, `GET /api/v1/visitas`, `GET /api/v1/visitas/{id}` |
| `field_visits:write` | `POST /api/v1/visitas`, `PATCH /api/v1/visitas/{id}` (reprogramación o cancelación con motivo), `POST /api/v1/visitas/{id}/observaciones`, `POST /api/v1/visitas/{id}/finalizar` |
| `field_visits:review` | `PATCH /api/v1/visitas/{id}` con transición hacia `revisada` |

La identidad del actor (`actor_id`) proviene exclusivamente de la credencial verificada en servidor; ningún payload acepta `actor_id`, nombres de habitantes, teléfonos, documentos personales ni coordenadas privadas permanentes.

## Rutas REST

1. `GET /api/v1/visitas/indicadores`: totales reales del snapshot (`910` inmuebles, distribución `urgente`/`alta`/`media`/`baja`, métricas de calidad de datos y conteo de urgentes con riesgo bajo o no evaluable) combinados con el estado operativo en SQLite.
2. `GET /api/v1/visitas/pendientes`: bandeja paginada (`pagina >= 1`, `limite` 1..100), ordenada por `urgente -> alta -> media -> baja` e `id_inmueble`, con filtros `localidad`, `barrio`, `id_zona`, `amenaza`, `prioridad`, `estado`, `calidad_datos` y `buscar`.
3. `GET /api/v1/visitas`: listado paginado de visitas persistidas (`id_inmueble`, `estado`, `prioridad`).
4. `GET /api/v1/visitas/{id}`: detalle completo con observaciones (`field_observations`) e historial (`field_visit_events`).
5. `POST /api/v1/visitas`: programa una nueva visita sobre un inmueble validado del snapshot (`201`).
6. `PATCH /api/v1/visitas/{id}`: reprograma fecha/objetivo, cancela con motivo obligatorio o aprueba revisión técnica (`revisada`). Valida transiciones permitidas (`422` si es inválida).
7. `POST /api/v1/visitas/{id}/observaciones`: registra hallazgos técnicos conforme al diccionario DATA-002 distinguiendo explícitamente `no_observado`, `no_aplica` y `desconocido`.
8. `POST /api/v1/visitas/{id}/finalizar`: cierra la visita en terreno y la marca `pendiente_revision` cuando existen observaciones o solicitud de especialista (`realizada` en caso contrario).

## Persistencia SQLite independiente

Variable de entorno: `BAQ_FIELD_DB_PATH` (por defecto `data/runtime/field_visits.sqlite3`, excluida del repositorio mediante `*.sqlite3`).

- `field_visits`: `id`, `property_id`, `scheduled_at`, `visited_at`, `status`, `inspection_priority`, `inspection_reason`, `objective`, `planning_notes`, `technical_notes`, `recommendations`, `needs_specialist_review`, `hazard_signals_json`, `created_by`, `created_at`, `updated_at`, `snapshot_id`.
- `field_observations`: `id`, `visit_id`, `field_name`, `previous_value`, `observed_value`, `observation`, `created_at`.
- `field_visit_events`: `id`, `visit_id`, `event_type`, `actor_id`, `timestamp`, `reason`.
