# DATA-002 · Limpieza e integración

Corte 2026-12-09. Se generaron **910 inmuebles**, **14 zonas**, **139 eventos históricos** y **2880 observaciones de lluvia**. La muestra es sintética.

## Resumen de transformaciones

| Operación | Registros |
| --- | --- |
| eliminar duplicado exacto | 5 |
| normalizar barrio | 6 |
| invertir coordenadas verificadas | 3 |

Se conserva la primera fila de cada duplicado exacto. La trazabilidad interna registra el ordinal de la fila de datos, el antes y después de las correcciones y su evidencia. Se preservan los códigos prediales como texto del CSV.

## Reconciliación con DATA-001

Las 915 filas originales pasan a 910 claves. Se mantienen 1220 hogares y 4560 personas tras agregar por inmueble. Las pruebas comparan los totales contra DATA-001.

| Indicador | Total |
| --- | --- |
| num_hogares | 1220 |
| num_personas | 4560 |
| menores_5 | 865 |
| adultos_mayores | 431 |
| personas_discapacidad | 85 |

Hay 23 inmuebles comerciales sin hogares con ceros respaldados por los conteos originales. Los inmuebles sin información suficiente conservan nulos. Los subgrupos vulnerables pueden solaparse.

Eventos de origen: 140. Exclusiones por fecha posterior al corte: 1. Cada exclusión queda en un archivo interno con motivo y referencia de origen.

## Cruce territorial

Se usa EPSG:4326 para intercambio y EPSG:32618 para distancia a cauces de la zona declarada. El criterio covers incluye bordes y conserva todos los polígonos coincidentes. La capa no tiene polígonos de nivel bajo y, en esos casos, la coincidencia de nivel queda nula.

Hay **153** inmuebles sin coincidencia en su zona declarada, **13** con coincidencias en varias zonas y **4** sin coincidencia para su nivel alto o medio. Las inversiones corregidas recuperan coincidencia en la zona y nivel declarados. Los puntos fuera de envolvente conservan sus coordenadas. Los cruces describen la cartografía disponible y la asignación original se conserva.

## BAQ Data Confidence

Se identificaron **41 construcciones recientes**, con **39** pendientes de inspección. La vigencia es de 365 días inclusive. Una visita previa al año de construcción, posterior al corte o ilegible se marca inválida. Las fechas interpretables se conservan para revisión.

| Indicador | Estado | Inmuebles |
| --- | --- | --- |
| estado_coordenadas | normal | 906 |
| estado_coordenadas | corregida | 3 |
| estado_coordenadas | fuera_de_envolvente | 1 |
| estado_estructural_datos | completa | 873 |
| estado_estructural_datos | incompleta | 37 |
| estado_social | desconocido | 22 |
| estado_social | disponible | 844 |
| estado_social | no_aplica | 23 |
| estado_social | parcial | 21 |
| estado_inspección | vencida | 495 |
| estado_inspección | sin_registro | 290 |
| estado_inspección | vigente | 98 |
| estado_inspección | inválida | 27 |
| estado_temporal | sin_inconsistencia_detectada | 815 |
| estado_temporal | requiere_revisión | 95 |
| estado_geoespacial | zona_declarada_confirmada | 757 |
| estado_geoespacial | sin_coincidencia | 147 |
| estado_geoespacial | solo_otras_zonas | 6 |

| Motivo | Inmuebles |
| --- | --- |
| información_social_desconocido | 22 |
| inspección_vencida | 495 |
| inspección_sin_registro | 290 |
| evento_anterior_a_construcción | 85 |
| cruce_sin_coincidencia | 147 |
| construcción_reciente_pendiente_de_inspección | 39 |
| estructura_sin_estado_estructural | 22 |
| visita_anterior_a_construcción | 27 |
| inspección_inválida | 27 |
| estructura_sin_material_predominante | 15 |
| información_social_parcial | 21 |
| nivel_declarado_sin_coincidencia | 4 |
| coordenada_corregida | 3 |
| múltiples_zonas_coincidentes | 13 |
| cruce_solo_otras_zonas | 6 |
| coordenada_fuera_de_envolvente | 1 |

La calidad contiene estados y motivos individuales. Los datos faltantes se conservan sin imputar y no modifican el riesgo.

## Preparación histórica

Hay 139 filas para experimentación. El mes se deriva del calendario. Fecha y zona permiten planear particiones. Tipo informado, barrio y coordenadas del reporte requieren evidencia de disponibilidad previa. La lluvia diaria puede incluir horas posteriores y la entidad de respuesta se conoce después. El snapshot territorial 2026 queda fuera de las predictoras. Los cuatro impactos sintéticos son etiquetas.

## Archivos generados

| Artefacto interno | Filas o elementos |
| --- | --- |
| inmuebles.json | 910 |
| hogares_agregados.json | 910 |
| zonas.json | 14 |
| zonas_amenaza.geojson | 35 |
| eventos_historicos.json | 139 |
| eventos_excluidos.json | 1 |
| eventos_ml.json | 139 |
| estaciones_lluvia.json | 4 |
| estaciones_zonas.json | 14 |
| precipitaciones.json | 2880 |
| calidad_información.json | 910 |
| integración_territorial.json | 910 |
| trazabilidad.json | 14 |

El manifiesto contiene configuración y huellas SHA-256. Consulta el [diccionario](DATA-002-diccionario.md), la [propuesta ARCH-001](DATA-002-ARCH-001.md) y la [ejecución local](../../intelligence/data_processing/README.md).
