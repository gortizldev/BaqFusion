# Diccionario e intercambio

El [diccionario DATA-002](../data/reports/DATA-002-diccionario.md) define las columnas reales, los artefactos internos y la disponibilidad de campos. El [catálogo v1](../contracts/schemas/v1/catalogo.schema.json) define las proyecciones autorizadas del API.

| Dato | Mapeo y unidad |
| --- | --- |
| Inmueble | Una fila por `id_inmueble`. `id_zona` de origen se publica en la ficha operativa como `id_zona_declarada`. Punto GeoJSON construido desde longitud y latitud si es utilizable. |
| Estructura | Área en m², pendiente en porcentaje, distancias en m. Fechas de visita como fechas de calendario. |
| Población | Agregar primero por inmueble. Conteos enteros o nulos. Los subgrupos pueden solaparse. Los 23 comerciales sin hogares tienen ceros respaldados por la fuente. |
| Zona | Catálogo lógico por `id_zona`. Geometría operativa por zona, elemento y nivel. `barrios` se toma del catálogo normalizado, no del texto de geometría. |
| Evento | Conservar los ocho tipos descriptivos observados en `tipo_evento`. Obtener `tipo_amenaza` por la FK `id_zona`. Acumulado de 24 horas en mm. |
| Lluvia | Clave estación-hora. Acumulado de 60 minutos en mm y umbral territorial en mm/h. Comparar ventanas equivalentes. |
| Calidad | Conservar estados y motivos de DATA-002. Las claves con acentos se proyectan según la guía de integración. |
| Costos | Enteros en COP, con referencias sintéticas. Costo desconocido como nulo. |

## Cruce y revisión humana

GeoJSON usa EPSG:4326 en orden longitud, latitud, en grados decimales. Distancia al cauce en DATA-002 se calcula en EPSG:32618 y se expresa en metros. El cruce `covers` incluye bordes. Las geometrías deben validarse al ingerir el lote, incluido cierre de anillos y topología. La capa carece de polígonos de amenaza baja.

Propuesta para el MVP: conservar la adscripción original para filtros, planes e indicadores y usar el cruce como evidencia paralela. Preservar todos los pares de zona y nivel. Para evidencia espacial resumida, considerar el nivel más intenso en la zona declarada entre coincidencias de esa zona y registrar la regla. Enviar a revisión las 153 discrepancias de adscripción, las 13 coincidencias multizona, las cuatro discrepancias de nivel, las coordenadas fuera de envolvente y las inconsistencias temporales. Estos conjuntos pueden solaparse. Verificar evidencia y registrar cualquier corrección como una nueva versión. Deduplicar por inmueble antes de agregar población.

Las horas del sample son etiquetas locales ISO `AAAA-MM-DDTHH:00` sin offset. El diccionario y el procesamiento conservan el acumulado horario, pero la fuente tampoco confirma si la etiqueta indica inicio o fin de ventana. Mantener `zona_horaria: null`, ordenar dentro de la serie por la etiqueta y evitar convertir a UTC o mezclar con series en instantes absolutos hasta verificar ambos puntos.
