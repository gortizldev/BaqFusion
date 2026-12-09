"""Interpretación de DATA-001 y presentación de los resultados agregados."""

ASSESSMENT = {
    "documentación": [
        "Se revisaron los documentos de proyecto, el reto oficial en docs/reference, el diccionario CSV y la hoja LEEME.",
        "Falta el README original del paquete que cita el reto. El README del repositorio dice BAQ Fusion 2.0 y describe ramas anteriores. Para esta entrega se siguieron PROJECT.md y la asignación de DATA-001 en feat/data-engine.",
        "El reto describe el Excel como una compilación de las tablas. No incluye la serie de lluvia horaria ni la capa GeoJSON. El diccionario agrupa varios campos y carece de zona horaria explícita y reglas detalladas sobre vigencia y precedencia espacial.",
    ],
    "vulnerabilidad_y_exposición": [
        "Amenaza: tipo, intensidad categórica del sitio, fuente, distancia a cauce o vegetación y pendiente. El nivel de amenaza registrado y el cruce geométrico son evidencias distintas.",
        "Vulnerabilidad física: material, estado, pisos, año, área, alcantarillado y muro cuando aplica. Vulnerabilidad social: composición de hogares, SISBÉN y tenencia, agregados antes de unir por inmueble.",
        "Exposición: hogares y personas, uso, área y avalúo ficticio donde existe. Menores de 5, adultos mayores y discapacidad son subgrupos que pueden solaparse. La suma de personas usa hogares únicos; no hay identificadores individuales para detectar una persona repetida entre hogares.",
        "Incertidumbre: antigüedad y ausencia de visitas, fechas incompatibles, vacíos estructurales, coordenadas sospechosas, discrepancias de cobertura y procedencia sintética. Distancias o muros fuera de su amenaza pueden ser no aplicables.",
    ],
    "machine_learning": [
        "La fila histórica representa un evento con etiqueta de impacto agregado. Las filas de inmuebles y hogares son observaciones transversales sin etiquetas de daño por inmueble. Los días, zonas y combinaciones zona-día dan límites de agrupación, sin demostrar independencia entre eventos.",
        "Random Forest Regressor es candidato experimental para estimar viviendas afectadas condicionado a la ocurrencia de un evento. Comparar primero mediana y regresión de conteo Poisson regularizada con MAE y RMSE. Reportar errores por amenaza solo con tamaño suficiente.",
        "Random Forest Classifier podría explorar un umbral operacional de daño con soporte por clase, definido antes de evaluar. Todos los eventos registran al menos una vivienda afectada en el sample. La ausencia de días sin evento y de predios negativos impide estimar ocurrencia o clasificar predios afectados.",
        "Un MLP denso regularizado y pequeño sería exploratorio. La repetición de zonas y el tamaño efectivo limitado elevan el riesgo de sobreajuste en MLP y Random Forest. Los impactos de destrucción y lesiones requieren revisar la concentración de ceros antes de definir una tarea.",
        "Candidatas disponibles al momento de inferencia: tipo de amenaza, estación del año y variables territoriales versionadas. La lluvia acumulada del día solo sirve si está completa en el instante de inferencia. Para anticipar impactos se necesitan ventanas anteriores o pronósticos archivados.",
        "Evitar usar atendido_por, otros impactos contemporáneos, eventos previos calculados con datos posteriores y agregados 2026 para reconstruir exposición histórica. Barrio y zona pueden memorizar grupos. Para medir generalización usar cortes temporales, agrupar eventos relacionados y validar por zonas retenidas. Las dos zonas de incendio limitan esa evaluación.",
        "Las etiquetas sintéticas permiten ensayar el procedimiento. Para validar predicción real hacen falta impactos observados, exposición contemporánea y más eventos independientes. Los puntajes derivados de una fórmula no son etiquetas de riesgo real.",
        "CNN futura para segmentar agua, vegetación y cambios con imágenes multitemporales, resolución, fecha y procedencia verificables. Requiere correspondencia territorial real, etiquetas y validación espacial y temporal. El sample sintético carece de imágenes y de correspondencia real para este fin.",
    ],
    "data_002": [
        "Conservar el CSV como referencia textual para códigos prediales. Registrar conflictos, correcciones y versiones, y reconciliar los totales después de agregar hogares por inmueble.",
        "Normalizar barrios contra el catálogo de cada zona. Confirmar inversiones con geometría y conservar coordenadas originales en trazabilidad interna. Revisar por separado puntos fuera de zona y discrepancias de nivel.",
        "Distinguir cero, no aplicable y desconocido. Revisar visitas anteriores a la construcción, eventos futuros y la semántica de eventos previos frente al año aproximado. Priorizar revisión de construcciones recientes sin visita.",
    ],
    "arch_001": [
        "Acordar con Fullstack claves y cardinalidades, vocabulario de amenazas, GeoJSON en EPSG:4326, unidades, fechas, zona horaria y reglas de precedencia entre zona declarada y cruce espacial. Las fechas de lluvia del sample carecen de offset.",
        "Versionar esquemas de inmuebles, zonas, geometrías por nivel, agregados y resultados. Definir nulos, estados de calidad, fecha de corte, procedencia e incertidumbre. Separar nivel de amenaza de puntaje, nivel y explicación de riesgo.",
        "Definir agregados públicos por zona o barrio y DTO operativos bajo autorización en servidor. Mantener los hogares, identificadores y puntos individuales fuera de la consulta pública. Acordar deduplicación entre amenazas y protección de celdas pequeñas.",
        "Mantener el motor Python independiente del API. Prever estrategias por amenaza, proveedor de características, interfaz de predicción opcional y configuraciones versionadas. Dejar contratos de entrada/salida y metadatos para procesamiento por lotes, futura persistencia PostGIS y artefactos exportados de Colab.",
    ],
}


def table(headers, rows):
    return "\n".join([
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join("---" for _ in headers) + " |",
        *("| " + " | ".join(str(value) for value in row) + " |" for row in rows),
    ])


def render(result):
    inventory = result["inventario"]
    prop = inventory["inmuebles.csv"]
    pop = result["población"]
    geo = result["geoespacial"]
    quality = result["calidad_inmuebles"]
    historical = result["histórico"]
    threats = result["por_amenaza"]
    workbook = inventory["sample_datos_reto_prevencion.xlsx"]["hojas"]
    affected = historical["impactos"]["viviendas_afectadas"]
    sections = [
        "# DATA-001 · Auditoría del sample Territorio Previene",
        f"Fecha de corte {result['fecha_de_corte']}. La muestra es sintética y carece de validez como mapa oficial.",
        f"Se encontraron **{prop['clave']['claves_distintas']} inmuebles únicos**, "
        f"**{pop['hogares_con_clave_utilizable']} hogares**, **{pop['totales_hogares']['num_personas']} personas** y "
        f"**{result['distribución']['zonas_distintas']} zonas**. La auditoría agrupa hogares por inmueble antes de reconciliar "
        "la población. Los resultados de ML se limitan a viabilidad experimental.",
        "## Inventario",
        table(("Archivo", "Formato", "Filas o elementos", "Clave auditada", "Duplicados exactos excedentes"), (
            (name, obj["formato"], obj.get("filas", f"{len(workbook)} hojas"),
             ", ".join(obj.get("clave", {}).get("columnas", ())) or "—",
             obj.get("duplicados_exactos_excedentes", "—")) for name, obj in inventory.items()
        )),
        "El JSON incluye columnas, formatos lógicos, unidades, cardinalidades, frecuencias de categorías seleccionadas, "
        "faltantes y claves. Los tipos se validan con el diccionario y reglas explícitas. Las cardinalidades excluyen vacíos "
        "y no enumeran valores de identificación o contacto. Para GeoJSON, la zona lógica agrupa polígonos y cauces.",
        table(("Hoja XLSX", "Filas de datos o texto", "Solo CSV", "Solo Excel"), (
            (name, obj.get("filas", obj.get("filas_no_vacías")),
             obj.get("filas_solo_csv", "—"), obj.get("filas_solo_excel", "—"))
            for name, obj in workbook.items()
        )),
        f"Excel almacenó como números {workbook['inmuebles'].get('celdas_codigo_predial_numéricas', 0)} códigos prediales. "
        "La comparación preserva los códigos del CSV como texto para identificar pérdidas de representación o precisión.",
        "## Calidad y alcance de los controles",
        f"En CSV hay {prop['columnas']['material_predominante']['faltantes']} vacíos de material y "
        f"{prop['columnas']['estado_estructural']['faltantes']} de estado. Las siguientes métricas se calculan "
        "sobre claves de inmueble utilizables, con una copia por duplicado exacto y exclusión de claves en conflicto.",
        table(("Control", "Inmuebles"), ((k.replace("_", " "), v) for k, v in quality.items())),
        "La información mínima de auditoría exige material, estado, zona reconocida, coordenada local, variable espacial "
        "aplicable y hogares para usos residenciales o mixtos. Es un criterio de revisión. El año de corte define "
        "construcción reciente y una visita válida exige una fecha interpretable, desde el año de construcción hasta el corte. El año aproximado "
        "limita la interpretación de las anomalías temporales.",
        f"Los límites verifican no negatividad, estrato 1–3, pisos positivos y año hasta el corte. "
        f"Se detectaron **{sum(sum(x.values()) for x in result['rangos_fuera_de_límites_filas_csv'].values())}** infracciones "
        "de campo bajo esos límites. Las coordenadas se evalúan por separado. El JSON registra errores de formato y "
        "rangos por archivo. Fecha de septiembre de 2026 interpretada como calendario local sin offset.",
        "## Relaciones y vulnerabilidad",
        "Hogar → inmueble es muchos a uno. Inmueble y evento → zona son muchos a uno. Estación ↔ zona es muchos a muchos "
        "según la lista de cobertura. Lluvia → estación es muchos a uno. La clave de lluvia es estación y hora. "
        "Unir cada inmueble a eventos solo por zona multiplicaría las filas y no probaría daños en ese inmueble.",
        table(("Control", "Resultado"), ((k.replace("_", " "), v) for k, v in result["relaciones"].items())),
        f"Hay {pop['hogares_sin_inmueble']} hogares huérfanos y {pop['inmuebles_sin_hogares_utilizables']} inmuebles sin hogar, "
        f"de los cuales {pop['inmuebles_residenciales_o_mixtos_sin_hogares_utilizables']} son residenciales o mixtos. "
        f"El total vinculado incluye {pop['totales_hogares']['menores_5']} menores de 5, "
        f"{pop['totales_hogares']['adultos_mayores']} adultos mayores y {pop['totales_hogares']['personas_discapacidad']} "
        "personas con discapacidad. Las discrepancias por campo figuran en el JSON.",
        "## Geoespacial y tres amenazas",
        f"CRS de entrada {geo['crs_usado']}. Se hallaron {geo['tipos_de_geometría'].get('Polygon', 0)} polígonos y "
        f"{geo['tipos_de_geometría'].get('LineString', 0)} líneas, con {geo['problemas_de_geometría']['inválidas']} "
        f"geometrías inválidas. Hay {geo['coordenadas_inmuebles'].get('inversión_plausible', 0)} inversiones plausibles y "
        f"{geo['coordenadas_inmuebles'].get('fuera_de_envolvente', 0)} puntos fuera de la envolvente en su orden original.",
        table(("Amenaza", "Zonas", "Inmuebles", "Personas", "Eventos", "Evaluables", "Fuera de su polígono", "Alta/media sin coincidencia"), (
            (name, item["zonas"], item["inmuebles"], item["población_vinculada"]["num_personas"],
             item["eventos_e_impactos"]["impactos"]["viviendas_afectadas"]["n"],
             *[geo["cruce_por_amenaza"].get(name, {}).get(k, 0) for k in (
                 "evaluables", "fuera_de_su_zona", "nivel_alta_media_sin_polígono_coincidente")])
            for name, item in threats.items()
        )),
        f"El cruce incluye bordes con covers y excluye coordenadas inválidas o con inversión plausible. "
        f"Hay {geo['polígonos_altos_contenidos_en_medio_misma_zona']} polígonos altos contenidos por completo en el "
        "polígono medio de su zona. La coincidencia con varios polígonos no equivale a varios inmuebles ni la ausencia "
        "de cobertura implica ausencia de amenaza. El JSON incluye distribución por localidad y solapamientos por amenaza.",
        f"Las distancias al cauce de la zona se calcularon en {geo['crs_distancias']}. "
        f"Se compararon {geo['diferencia_absoluta_con_distancia_reportada']['n']} valores con el campo de origen. "
        f"La diferencia absoluta mediana fue {geo['diferencia_absoluta_con_distancia_reportada'].get('mediana_m', '—')} m. "
        "Pendiente y distancia a vegetación se perfilan como atributos. El sample carece de DEM y de geometría de bordes de vegetación.",
        f"La serie de lluvia tiene {result['lluvia']['lluvia']['n']} observaciones y "
        f"{result['lluvia']['horas_faltantes']} horas faltantes en el calendario esperado. Su cobertura es mensual.",
        "## Etiquetas y evaluación de ML",
        f"Hay {affected['n']} eventos en {historical['zonas_con_eventos']} zonas, "
        f"{historical['combinaciones_día']} días distintos y {historical['combinaciones_zona_día']} pares zona-día. "
        f"El intervalo observado es {historical['fecha_mín']} a {historical['fecha_máx']}. "
        f"Hay {historical['filas_posteriores_al_corte']} filas posteriores al corte.",
        table(("Resultado observado", "n", "Ceros", "Valores distintos", "Mínimo", "Mediana", "Máximo"), (
            (k, *(v.get(x, "—") for x in ("n", "ceros", "distintos", "mín", "mediana", "máx")))
            for k, v in historical["impactos"].items()
        )),
    ]
    for title, key in (
        ("Variables e incertidumbre", "vulnerabilidad_y_exposición"),
        ("Viabilidad y diseño de validación", "machine_learning"),
        ("Documentación y discrepancias", "documentación"),
        ("Recomendaciones para DATA-002", "data_002"),
        ("Requisitos para ARCH-001", "arch_001"),
    ):
        sections.extend((f"## {title}", "\n".join(f"- {item}" for item in ASSESSMENT[key])))
    sections.extend(("## Ejecución local", "Consulta [las instrucciones de auditoría](../../intelligence/data_processing/README.md)."))
    return "\n\n".join(sections) + "\n"
