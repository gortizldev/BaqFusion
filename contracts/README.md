# Contratos compartidos · guía para Fullstack

ARCH-001 propone la API v1 para revisión conjunta. La [especificación OpenAPI 3.1](openapi.yaml) es autocontenida y usa sintaxis JSON, válida en YAML 1.2. El [catálogo JSON Schema Draft 2020-12](schemas/v1/catalogo.schema.json) publica los mismos tipos en `$defs`. Los ejemplos por nombre de esquema en [examples/v1](examples/v1/) son fixtures sintéticos deliberadamente pequeños. Cualquier cambio compartido debe mantener ambas representaciones alineadas. Versionar cambios aditivos y reservar otra versión mayor de la ruta para cambios incompatibles. [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0)

## Integración

1. API-001 verifica hashes y claves del lote, fija el snapshot para la consulta y construye DTO explícitos a partir de campos permitidos. Las rutas operativas requieren una sesión en cookie HttpOnly y permisos comprobados por FastAPI. El contrato de identidad vigente está en `security/identity.md`; el Bearer legado queda deshabilitado por defecto. Las respuestas de error usan el DTO `Error` con `id_solicitud`.
2. RISK-001 conserva los códigos de amenaza y emite evaluaciones por par inmueble–amenaza. El motor entrega componentes, factores, procedencia, estado y prioridad. El cliente representa esos valores sin recalcular el índice.
3. UI-002 conecta tipos de dominio a los DTO en la frontera del servicio territorial. Revisar `domain.ts`, `riskMeta.ts`, `apiClient.ts`, `territorialService.ts` y `territorialDemoData.ts` con Fullstack. La punta remota disponible de `feat/frontend-core` (`8b89372`) carece de la implementación; la equivalencia requiere aprobación. Resolver los modos sintético y público desde metadatos y sesión, respectivamente. Tratar respuestas 401/403 como fallos de sesión o permiso.
4. Usar fixture sintético mientras el servicio aún no existe. Para mapa, consumir la colección GeoJSON de zonas y, solo en vista operativa, puntos de inmuebles. `meta` es un miembro adicional de las colecciones. Al usar componentes que esperan latitud primero, convertir en la frontera del mapa y conservar el DTO en orden longitud, latitud.

| Código técnico | Etiqueta visible |
| --- | --- |
| `inundacion` | Inundación por desbordamiento |
| `deslizamiento` | Deslizamiento |
| `incendio_forestal` | Incendio de cobertura vegetal |

Omitir `amenaza` para “Todas las amenazas” o repetir el parámetro para un subconjunto. Filtrar por identificador de zona y nombre de localidad normalizado. El barrio está disponible en las rutas operativas que lo declaran. Combinar filtros distintos con AND y las amenazas repetidas con OR. `desde` y `hasta` incluyen ambos extremos. En monitoreo delimitan el día de la etiqueta local, incluso si la zona horaria es desconocida. Rechazar rangos invertidos con 400. El filtro de nivel devuelve filas evaluables. Resultados sin coincidencias devuelven lista vacía y total cero.

Las rutas con página empiezan en 1, con 25 por defecto y máximo 100. El total cuenta filas tras filtrar. Usar claves estables de desempate y aplicar paginación luego de ordenar. En ranking, ordenar por score descendente y desempatar por id de inmueble y código de amenaza. Posición de filas evaluables desde 1 en el conjunto filtrado completo. Filas sin score al final y con posición nula. En indicadores, total cuenta zonas, incluso las de cifras suprimidas. En histórico, ordenar por fecha descendente y evento como desempate. En monitoreo, por hora ascendente e id de estación. En planes, por orden y luego id. Las capas de zonas devuelven una colección completa filtrada.

| Fuente DATA-002 | Proyección acordable |
| --- | --- |
| `inmuebles` + `hogares_agregados` + `integración_territorial` + `calidad_información` | Unir por id y omitir código predial, ordinal y detalle de hogares. Mapear zona declarada y punto operativo. Conservar flags y motivos. En claves DTO quitar tildes de `estado_población`, `construcción_reciente`, `reciente_pendiente_inspección`, `estado_inspección`, `polígonos_coincidentes`, `múltiples_polígonos` y `múltiples_zonas`. Los valores de estado y motivos conservan texto original. Prioridad de inspección es nueva y admite nulo. |
| `zonas` + `zonas_amenaza` | Unir por id de zona, conservando elemento y nivel del feature. En público proyectar solo polígonos y propiedades de lista permitida. |
| `eventos_historicos` + `zonas` | Conservar descriptor `tipo_evento` y obtener `tipo_amenaza` de la FK de zona. |
| `precipitaciones` + `estaciones_zonas` | Filtrar por cobertura declarada y devolver cada estación-hora una vez. `zona_horaria: null`, sin conversión. |
| `manifiesto` | Fecha de corte, versión y marca sintética. En DTO operativo, fuentes con nombres lógicos de conjuntos, sin rutas ni filas de origen. |

`null` indica que no se publica un valor. Consultar estado asociado para disponibilidad, supresión o evaluación. Conservar ceros y falsos observados. Una capa de amenaza y una evaluación de riesgo usan taxonomías distintas. Para cifras operativas por zona, deduplicar por inmueble, mantener el conjunto declarado como denominador y publicar nulo si la métrica no se ha calculado o el total se desconoce. En una vista multiamenaza que totalice población, deduplicar primero por id de inmueble, incluso si hay varias evaluaciones. Documentar el denominador de cada meta.

Las nueve rutas de consulta y trabajo marcadas `mvp` son el primer contrato. Histórico, optimización y monitoreo se marcan `extension`. La operación de visitas en terreno `FIELD-001` se documenta en [FIELD_VISITS.md](FIELD_VISITS.md). La [matriz de decisiones](../docs/DECISIONS.md) conserva la revisión pendiente de publicación, fórmulas y temporalidad.

## Validación reproducible

Desde la raíz, con uv en Python 3.12.16:

```bash
uv run --no-project --python 3.12.16 --with-requirements contracts/requirements-test.txt python -m unittest discover -s tests/integration -p 'test_contracts.py' -v
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m unittest discover -s intelligence/tests -v
```

La prueba de compatibilidad necesita el lote preparado por DATA-002. Consulta la [preparación local](../intelligence/data_processing/README.md). La suite de contratos no modifica el lote. Las pruebas de autorización en servidor y supresión con datos integrados corresponden a las tareas de implementación.

## REPORT-001

Las rutas de Reports se incorporan a OpenAPI y al catálogo v1. Sus cuerpos tipados son `SolicitudInformePdf` y `SolicitudInformeCsv`. Se usa `tipo` como discriminante. Cada solicitud lleva el identificador del snapshot devuelto por `GET /api/v1/reports/catalogo`. Para `simulacion` se transmite en `escenario.snapshot` con el cuerpo `DynamicSimulation`. Optimización envía `parametros` con las entradas estrictas de Optimizer y fija el snapshot con el campo superior.

Los adjuntos son binarios y verificados por las pruebas de backend. Los ejemplos JSON del contrato describen el catálogo y las entradas. Los permisos y formatos están descritos en [BAQ Reports](../docs/REPORTS.md). La incorporación del contrato queda para revisión conjunta con Intelligence y Security.
