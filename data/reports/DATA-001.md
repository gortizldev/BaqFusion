# DATA-001 · Auditoría del sample Territorio Previene

Fecha de corte 2026-12-09. La muestra es sintética y carece de validez como mapa oficial.

Se encontraron **910 inmuebles únicos**, **1220 hogares**, **4560 personas** y **14 zonas**. La auditoría agrupa hogares por inmueble antes de reconciliar la población. Los resultados de ML se limitan a viabilidad experimental.

## Inventario

| Archivo | Formato | Filas o elementos | Clave auditada | Duplicados exactos excedentes |
| --- | --- | --- | --- | --- |
| inmuebles.csv | CSV UTF-8 | 915 | id_inmueble | 5 |
| hogares.csv | CSV UTF-8 | 1220 | id_hogar | 0 |
| estaciones_lluvia.csv | CSV UTF-8 | 4 | id_estacion | 0 |
| eventos_historicos.csv | CSV UTF-8 | 140 | id_evento | 0 |
| costos_referencia.csv | CSV UTF-8 | 8 | intervencion, unidad | 0 |
| diccionario_de_datos.csv | CSV UTF-8 | 54 | archivo, campo | 0 |
| lluvia_horaria_sep2026.csv | CSV UTF-8 | 2880 | id_estacion, fecha_hora | 0 |
| zonas_amenaza.geojson | GeoJSON FeatureCollection | 35 | — | 0 |
| sample_datos_reto_prevencion.xlsx | XLSX | 7 hojas | — | — |

El JSON incluye columnas, formatos lógicos, unidades, cardinalidades, frecuencias de categorías seleccionadas, faltantes y claves. Los tipos se validan con el diccionario y reglas explícitas. Las cardinalidades excluyen vacíos y no enumeran valores de identificación o contacto. Para GeoJSON, la zona lógica agrupa polígonos y cauces.

| Hoja XLSX | Filas de datos o texto | Solo CSV | Solo Excel |
| --- | --- | --- | --- |
| LEEME | 12 | — | — |
| inmuebles | 915 | 535 | 535 |
| hogares | 1220 | 0 | 0 |
| eventos_historicos | 140 | 0 | 0 |
| estaciones_lluvia | 4 | 0 | 0 |
| costos_referencia | 8 | 0 | 0 |
| diccionario | 54 | 0 | 0 |

Excel almacenó como números 535 códigos prediales. La comparación preserva los códigos del CSV como texto para identificar pérdidas de representación o precisión.

## Calidad y alcance de los controles

En CSV hay 15 vacíos de material y 22 de estado. Las siguientes métricas se calculan sobre claves de inmueble utilizables, con una copia por duplicado exacto y exclusión de claves en conflicto.

| Control | Inmuebles |
| --- | --- |
| barrio distinto al catálogo | 6 |
| barrio resoluble por normalización | 6 |
| localidad distinta al catálogo | 0 |
| sin material o estado | 37 |
| construcción del año de corte | 41 |
| construcción del año de corte sin fecha de visita | 30 |
| construcción del año de corte sin visita válida | 39 |
| visita anterior al año de construcción | 27 |
| evento anterior al año de construcción | 85 |
| visita posterior al corte | 0 |
| último evento posterior al corte | 0 |
| conteo y fecha de evento incompatibles | 0 |
| variable espacial aplicable faltante o inválida | 0 |
| información mínima incompleta | 41 |

La información mínima de auditoría exige material, estado, zona reconocida, coordenada local, variable espacial aplicable y hogares para usos residenciales o mixtos. Es un criterio de revisión. El año de corte define construcción reciente y una visita válida exige una fecha interpretable, desde el año de construcción hasta el corte. El año aproximado limita la interpretación de las anomalías temporales.

Los límites verifican no negatividad, estrato 1–3, pisos positivos y año hasta el corte. Se detectaron **0** infracciones de campo bajo esos límites. Las coordenadas se evalúan por separado. El JSON registra errores de formato y rangos por archivo. Fecha de septiembre de 2026 interpretada como calendario local sin offset.

## Relaciones y vulnerabilidad

Hogar → inmueble es muchos a uno. Inmueble y evento → zona son muchos a uno. Estación ↔ zona es muchos a muchos según la lista de cobertura. Lluvia → estación es muchos a uno. La clave de lluvia es estación y hora. Unir cada inmueble a eventos solo por zona multiplicaría las filas y no probaría daños en ese inmueble.

| Control | Resultado |
| --- | --- |
| inmuebles sin zona | 0 |
| inmuebles con amenaza inconsistente | 0 |
| eventos sin zona | 0 |
| eventos tipo inconsistente con zona | 0 |
| referencias estación zona inválidas | 0 |
| zonas sin estación asignada | 0 |
| lluvia sin estación | 0 |

Hay 0 hogares huérfanos y 23 inmuebles sin hogar, de los cuales 0 son residenciales o mixtos. El total vinculado incluye 865 menores de 5, 431 adultos mayores y 85 personas con discapacidad. Las discrepancias por campo figuran en el JSON.

## Geoespacial y tres amenazas

CRS de entrada EPSG:4326. Se hallaron 28 polígonos y 7 líneas, con 0 geometrías inválidas. Hay 3 inversiones plausibles y 1 puntos fuera de la envolvente en su orden original.

| Amenaza | Zonas | Inmuebles | Personas | Eventos | Evaluables | Fuera de su polígono | Alta/media sin coincidencia |
| --- | --- | --- | --- | --- | --- | --- | --- |
| inundacion | 7 | 480 | 2498 | 67 | 477 | 37 | 3 |
| deslizamiento | 5 | 340 | 1632 | 54 | 340 | 95 | 0 |
| incendio_forestal | 2 | 90 | 430 | 19 | 90 | 21 | 1 |

El cruce incluye bordes con covers y excluye coordenadas inválidas o con inversión plausible. Hay 7 polígonos altos contenidos por completo en el polígono medio de su zona. La coincidencia con varios polígonos no equivale a varios inmuebles ni la ausencia de cobertura implica ausencia de amenaza. El JSON incluye distribución por localidad y solapamientos por amenaza.

Las distancias al cauce de la zona se calcularon en EPSG:32618. Se compararon 477 valores con el campo de origen. La diferencia absoluta mediana fue 0.29 m. Pendiente y distancia a vegetación se perfilan como atributos. El sample carece de DEM y de geometría de bordes de vegetación.

La serie de lluvia tiene 2880 observaciones y 0 horas faltantes en el calendario esperado. Su cobertura es mensual.

## Etiquetas y evaluación de ML

Hay 140 eventos en 14 zonas, 136 días distintos y 138 pares zona-día. El intervalo observado es 2015-05-03 a 2026-12-13. Hay 1 filas posteriores al corte.

| Resultado observado | n | Ceros | Valores distintos | Mínimo | Mediana | Máximo |
| --- | --- | --- | --- | --- | --- | --- |
| viviendas_afectadas | 140 | 0 | 8 | 1.0 | 3.0 | 35.0 |
| viviendas_destruidas | 140 | 98 | 7 | 0.0 | 0.0 | 7.0 |
| personas_afectadas | 140 | 0 | 22 | 3.0 | 15.0 | 175.0 |
| personas_heridas | 140 | 105 | 4 | 0.0 | 0.0 | 3.0 |

## Variables e incertidumbre

- Amenaza: tipo, intensidad categórica del sitio, fuente, distancia a cauce o vegetación y pendiente. El nivel de amenaza registrado y el cruce geométrico son evidencias distintas.
- Vulnerabilidad física: material, estado, pisos, año, área, alcantarillado y muro cuando aplica. Vulnerabilidad social: composición de hogares, SISBÉN y tenencia, agregados antes de unir por inmueble.
- Exposición: hogares y personas, uso, área y avalúo ficticio donde existe. Menores de 5, adultos mayores y discapacidad son subgrupos que pueden solaparse. La suma de personas usa hogares únicos; no hay identificadores individuales para detectar una persona repetida entre hogares.
- Incertidumbre: antigüedad y ausencia de visitas, fechas incompatibles, vacíos estructurales, coordenadas sospechosas, discrepancias de cobertura y procedencia sintética. Distancias o muros fuera de su amenaza pueden ser no aplicables.

## Viabilidad y diseño de validación

- La fila histórica representa un evento con etiqueta de impacto agregado. Las filas de inmuebles y hogares son observaciones transversales sin etiquetas de daño por inmueble. Los días, zonas y combinaciones zona-día dan límites de agrupación, sin demostrar independencia entre eventos.
- Random Forest Regressor es candidato experimental para estimar viviendas afectadas condicionado a la ocurrencia de un evento. Comparar primero mediana y regresión de conteo Poisson regularizada con MAE y RMSE. Reportar errores por amenaza solo con tamaño suficiente.
- Random Forest Classifier podría explorar un umbral operacional de daño con soporte por clase, definido antes de evaluar. Todos los eventos registran al menos una vivienda afectada en el sample. La ausencia de días sin evento y de predios negativos impide estimar ocurrencia o clasificar predios afectados.
- Un MLP denso regularizado y pequeño sería exploratorio. La repetición de zonas y el tamaño efectivo limitado elevan el riesgo de sobreajuste en MLP y Random Forest. Los impactos de destrucción y lesiones requieren revisar la concentración de ceros antes de definir una tarea.
- Candidatas disponibles al momento de inferencia: tipo de amenaza, estación del año y variables territoriales versionadas. La lluvia acumulada del día solo sirve si está completa en el instante de inferencia. Para anticipar impactos se necesitan ventanas anteriores o pronósticos archivados.
- Evitar usar atendido_por, otros impactos contemporáneos, eventos previos calculados con datos posteriores y agregados 2026 para reconstruir exposición histórica. Barrio y zona pueden memorizar grupos. Para medir generalización usar cortes temporales, agrupar eventos relacionados y validar por zonas retenidas. Las dos zonas de incendio limitan esa evaluación.
- Las etiquetas sintéticas permiten ensayar el procedimiento. Para validar predicción real hacen falta impactos observados, exposición contemporánea y más eventos independientes. Los puntajes derivados de una fórmula no son etiquetas de riesgo real.
- CNN futura para segmentar agua, vegetación y cambios con imágenes multitemporales, resolución, fecha y procedencia verificables. Requiere correspondencia territorial real, etiquetas y validación espacial y temporal. El sample sintético carece de imágenes y de correspondencia real para este fin.

## Documentación y discrepancias

- Se revisaron los documentos de proyecto, el reto oficial en docs/reference, el diccionario CSV y la hoja LEEME.
- Falta el README original del paquete que cita el reto. El README del repositorio dice BAQ Fusion 2.0 y describe ramas anteriores. Para esta entrega se siguieron PROJECT.md y la asignación de DATA-001 en feat/data-engine.
- El reto describe el Excel como una compilación de las tablas. No incluye la serie de lluvia horaria ni la capa GeoJSON. El diccionario agrupa varios campos y carece de zona horaria explícita y reglas detalladas sobre vigencia y precedencia espacial.

## Recomendaciones para DATA-002

- Conservar el CSV como referencia textual para códigos prediales. Registrar conflictos, correcciones y versiones, y reconciliar los totales después de agregar hogares por inmueble.
- Normalizar barrios contra el catálogo de cada zona. Confirmar inversiones con geometría y conservar coordenadas originales en trazabilidad interna. Revisar por separado puntos fuera de zona y discrepancias de nivel.
- Distinguir cero, no aplicable y desconocido. Revisar visitas anteriores a la construcción, eventos futuros y la semántica de eventos previos frente al año aproximado. Priorizar revisión de construcciones recientes sin visita.

## Requisitos para ARCH-001

- Acordar con Fullstack claves y cardinalidades, vocabulario de amenazas, GeoJSON en EPSG:4326, unidades, fechas, zona horaria y reglas de precedencia entre zona declarada y cruce espacial. Las fechas de lluvia del sample carecen de offset.
- Versionar esquemas de inmuebles, zonas, geometrías por nivel, agregados y resultados. Definir nulos, estados de calidad, fecha de corte, procedencia e incertidumbre. Separar nivel de amenaza de puntaje, nivel y explicación de riesgo.
- Definir agregados públicos por zona o barrio y DTO operativos bajo autorización en servidor. Mantener los hogares, identificadores y puntos individuales fuera de la consulta pública. Acordar deduplicación entre amenazas y protección de celdas pequeñas.
- Mantener el motor Python independiente del API. Prever estrategias por amenaza, proveedor de características, interfaz de predicción opcional y configuraciones versionadas. Dejar contratos de entrada/salida y metadatos para procesamiento por lotes, futura persistencia PostGIS y artefactos exportados de Colab.

## Ejecución local

Consulta [las instrucciones de auditoría](../../intelligence/data_processing/README.md).
