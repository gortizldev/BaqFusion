# Propuesta para ARCH-001 · DATA-002

Propuesta para revisión conjunta con Fullstack.

| Entidad | Identidad y cardinalidad | Intercambio propuesto |
| --- | --- | --- |
| Zona lógica | id_zona, una fila por zona | JSON tipado con amenaza, catálogo de barrios y umbral con disponibilidad |
| Geometría de amenaza | zona, elemento y nivel | GeoJSON en EPSG:4326 con polígonos por nivel y cauces |
| Inmueble operativo | id_inmueble, muchos a una zona declarada | DTO autorizado con atributos aprobados, calidad y relación espacial |
| Población operativa | id_inmueble, un agregado | Conteos nulos o enteros. Estado de disponibilidad y subgrupos independientes |
| Consulta pública | zona o barrio normalizado y periodo | Agregados con protección de celdas pequeñas y acceso limitado |
| Evento | id_evento, muchos a una zona | Impacto agregado, fecha ISO y reglas de elegibilidad histórica |
| Serie meteorológica | estación y hora | Acumulado horario en mm. Conservar hora sin offset hasta acordar zona horaria |

- Acordar precedencia y semántica de zona declarada y cruces. Un join a
  coincidencias múltiples requiere deduplicar antes de sumar población.
- Versionar vocabulario, unidades, semántica de nulos, fecha de corte y
  procedencia. Mantener la calidad de datos independiente de los futuros
  puntajes y explicaciones de riesgo.
- Autorizar en servidor y construir DTO por rol. Los archivos procesados son
  insumos internos. Los DTO públicos deben excluir identificadores, domicilios,
  puntos individuales y agregados sociales por inmueble.
- Ingerir los artefactos como lote validado por hashes y verificar PK/FK antes
  de activar una versión en SQLite o PostGIS. Mantener el motor independiente
  de FastAPI y conservar la trazabilidad bajo acceso interno.
- En RISK-001 se podrán unir atributos físicos, de amenaza y población por
  inmueble junto con los indicadores de disponibilidad. Versionar las
  estrategias, configuraciones y proveedores de características. Los
  predictores históricos requieren evidencia de disponibilidad previa.
