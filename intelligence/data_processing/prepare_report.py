"""Informes agregados de DATA-002."""

from .audit_report import table


def reports(stats: dict) -> dict[str, str]:
    from .prepare import encoded

    pop = stats["población"]
    cross = stats["cruce"]
    counts = stats["filas_salida"]
    markdown = "\n\n".join([
        "# DATA-002 · Limpieza e integración",
        f"Corte {stats['fecha_corte']}. Se generaron **{counts['inmuebles.json']} inmuebles**, "
        f"**{counts['zonas.json']} zonas**, **{counts['eventos_historicos.json']} eventos históricos** y "
        f"**{counts['precipitaciones.json']} observaciones de lluvia**. La muestra es sintética.",
        "## Resumen de transformaciones",
        table(("Operación", "Registros"), ((k.replace("_", " "), v) for k, v in stats["transformaciones"].items())),
        "Se conserva la primera fila de cada duplicado exacto. La trazabilidad interna registra el ordinal de la fila de "
        "datos, el antes y después de las correcciones y su evidencia. Se preservan los códigos prediales como texto del CSV.",
        "## Reconciliación con DATA-001",
        f"Las {stats['filas_entrada']['inmuebles']} filas originales pasan a {counts['inmuebles.json']} claves. "
        f"Se mantienen {pop['totales']['num_hogares']} hogares y {pop['totales']['num_personas']} personas tras "
        "agregar por inmueble. Las pruebas comparan los totales contra DATA-001.",
        table(("Indicador", "Total"), pop["totales"].items()),
        f"Hay {pop['estados'].get('no_aplica', 0)} inmuebles comerciales sin hogares con ceros respaldados por los "
        "conteos originales. Los inmuebles sin información suficiente conservan nulos. Los subgrupos vulnerables pueden solaparse.",
        f"Eventos de origen: {stats['filas_entrada']['eventos_historicos']}. "
        f"Exclusiones por fecha posterior al corte: {stats['eventos_excluidos'].get('posterior_al_corte', 0)}. "
        "Cada exclusión queda en un archivo interno con motivo y referencia de origen.",
        "## Cruce territorial",
        f"Se usa {stats['crs_intercambio']} para intercambio y {stats['crs_métrico']} para distancia a cauces de la zona "
        "declarada. El criterio covers incluye bordes y conserva todos los polígonos coincidentes. La capa no tiene "
        "polígonos de nivel bajo y, en esos casos, la coincidencia de nivel queda nula.",
        f"Hay **{cross['fuera_de_zona_declarada']}** inmuebles sin coincidencia en su zona declarada, "
        f"**{cross['múltiples_zonas']}** con coincidencias en varias zonas y **{cross['nivel_sin_coincidencia']}** "
        "sin coincidencia para su nivel alto o medio. Las inversiones corregidas recuperan coincidencia en la "
        "zona y nivel declarados. Los puntos fuera de envolvente conservan sus coordenadas. Los cruces "
        "describen la cartografía disponible y la asignación original se conserva.",
        "## BAQ Data Confidence",
        f"Se identificaron **{stats['construcciones_recientes']} construcciones recientes**, con "
        f"**{stats['recientes_pendientes_inspección']}** pendientes de inspección. La vigencia es de "
        f"{stats['vigencia_inspección_días']} días inclusive. Una visita previa al año de construcción, posterior al corte "
        "o ilegible se marca inválida. Las fechas interpretables se conservan para revisión.",
        table(("Indicador", "Estado", "Inmuebles"), (
            (field, state, n) for field, values in stats["calidad"].items() for state, n in values.items()
        )),
        table(("Motivo", "Inmuebles"), stats["motivos_calidad"].items()),
        "La calidad contiene estados y motivos individuales. Los datos faltantes se conservan sin imputar y no modifican el riesgo.",
        "## Preparación histórica",
        f"Hay {counts['eventos_ml.json']} filas para experimentación. El mes se deriva del calendario. Fecha y zona "
        "permiten planear particiones. Tipo informado, barrio y coordenadas del reporte requieren evidencia de disponibilidad previa. "
        "La lluvia diaria puede incluir horas posteriores y la entidad de respuesta se conoce después. "
        "El snapshot territorial 2026 queda fuera de las predictoras. Los cuatro impactos sintéticos son etiquetas.",
        "## Archivos generados",
        table(("Artefacto interno", "Filas o elementos"), counts.items()),
        "El manifiesto contiene configuración y huellas SHA-256. Consulta el [diccionario](DATA-002-diccionario.md), "
        "la [propuesta ARCH-001](DATA-002-ARCH-001.md) y la "
        "[ejecución local](../../intelligence/data_processing/README.md).",
    ]) + "\n"
    return {"DATA-002.md": markdown, "DATA-002.json": encoded(stats)}
