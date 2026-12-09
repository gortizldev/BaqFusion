# Diccionario de variables procesadas · DATA-002

Esquema interno v1. Los conjuntos JSON son arreglos, las claves son texto y
las fechas son ISO 8601. Las coordenadas están en grados EPSG:4326.
GeoJSON usa el orden longitud, latitud.

| Artefacto | Clave | Atributos, tipos y unidades |
| --- | --- | --- |
| inmuebles.json | id_inmueble | codigo_predial, barrio, localidad, id_zona, tipo_amenaza, fuente_amenaza, nivel_amenaza, uso, tipo_ocupacion, material_predominante y estado_estructural son cadenas. latitud, longitud y pendiente_terreno_pct son decimales. distancia_cauce_m y distancia_vegetacion_m son enteros en m, area_construida_m2 en m² y avaluo_catastral_cop en COP. num_pisos, estrato, anio_construccion_aprox y eventos_previos son enteros. tiene_alcantarillado y tiene_muro_contencion son booleanos. fecha_ultimo_evento y fecha_ultima_visita son fechas. registro_origen es el ordinal CSV y estados_campos un objeto campo → estado. |
| hogares_agregados.json | id_inmueble | num_hogares, num_personas, menores_5, adultos_mayores y personas_discapacidad son enteros o nulos. hogares_por_grupo_sisben contiene conteos por categoría o nulo. estado_población y estado_social describen disponibilidad. discrepa_del_inmueble indica discrepancia con los conteos originales, o nulo si no se conoce la población. |
| zonas.json | id_zona | nombre_zona, tipo_amenaza, fuente y localidad son texto. barrios es una lista de cadenas. umbral_lluvia_mm_h es entero o nulo y estado_umbral_lluvia indica disponibilidad. |
| zonas_amenaza.geojson | id_zona, elemento, nivel_amenaza | FeatureCollection con los atributos de zona, elemento zona o cauce, geometría EPSG:4326 y nivel alta, media o nulo en cauce. |
| estaciones_lluvia.json | id_estacion | nombre como texto y latitud/longitud en grados. |
| estaciones_zonas.json | id_estacion, id_zona | Vínculo declarado entre estación y zona. |
| precipitaciones.json | id_estacion, fecha_hora | Hora ISO local sin offset documentado. lluvia_mm es un decimal de precipitación acumulada durante esa hora. |
| eventos_historicos.json | id_evento | fecha, id_zona, tipo_evento, barrio, latitud y longitud caracterizan el evento. lluvia_mm_24h es acumulado en mm durante 24 h. viviendas_afectadas, viviendas_destruidas, personas_afectadas y personas_heridas son enteros. atendido_por es la entidad de respuesta. estados_campos registra disponibilidad. |
| eventos_excluidos.json | id_evento | id_zona, fecha, registro_origen y motivo de exclusión. |
| eventos_ml.json | id_evento | fecha y zona son claves de partición. predictoras_calendario contiene mes entero 1–12. etiquetas contiene los cuatro impactos. variables_restringidas contiene lluvia_mm_24h, tipo_evento, atendido_por, barrio, latitud y longitud. |
| integración_territorial.json | id_inmueble | id_zona_declarada, tipo_amenaza, localidad, barrio y objetos población y cruce. Población replica el agregado por inmueble. |
| calidad_información.json | id_inmueble | Estados de coordenadas, datos de estructura, información social, inspección, temporalidad y cruce. Incluye construcción_reciente y reciente_pendiente_inspección como booleanos y motivos como lista de códigos. |
| trazabilidad.json | ordinal de operación | operación, archivo, registro_origen, id_inmueble y, según corresponda, registro_conservado, campo, antes, después y evidencia. |
| manifiesto.json | versión del esquema | Parámetros del lote, resúmenes y hashes SHA-256. |

## Convenciones

- Disponible conserva ceros y falsos observados. Desconocido, inválido y no
  aplicable acompañan valores nulos. Un barrio sin confirmación puede conservar
  su texto de origen. Muro aplica a deslizamiento. La distancia declarada a
  cauce aplica a inundación y la de vegetación a incendio. Un código o avalúo
  ausente en ocupación informal se marca como no aplicable.
- Los grupos SISBÉN se cuentan por inmueble para uso autorizado. El estado
  social es parcial si solo algunos hogares tienen clasificación y desconocido
  si ninguno la tiene. Un inmueble comercial con evidencia de cero hogares
  tiene población cero y estado no aplicable. Los subgrupos pueden solaparse.
- Cruce incluye id_inmueble e id_zona_declarada. polígonos_coincidentes guarda
  pares zona/nivel. estado_cruce toma zona_declarada_confirmada, solo_otras_zonas,
  sin_coincidencia o no_evaluable. múltiples_polígonos y múltiples_zonas son
  booleanos. nivel_declarado_coincide es booleano o nulo para nivel sin capa o
  punto no evaluable. distancia_cauce_calculada_m es decimal o nulo y
  estado_distancia_cauce_calculada indica su disponibilidad.
- La información estructural exige material, estado, pisos y área. Una
  inspección puede estar vigente, vencida, inválida, sin registro o con cronología
  desconocida. La fecha de corte y la vigencia pertenecen al manifiesto.
- Los ordinales de origen cuentan filas de datos desde 1, sin encabezado. Las
  salidas por inmueble, las coordenadas y la trazabilidad son de acceso interno.
