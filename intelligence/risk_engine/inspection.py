"""Política de inspección 1.0.0, independiente del índice."""

VERSION = "1.0.0"


def inspection_priority(quality):
    if not quality:
        return None
    if quality["reciente_pendiente_inspección"]:
        return "urgente"
    if (
        quality["estado_inspección"] == "inválida"
        or quality["estado_geoespacial"] != "zona_declarada_confirmada"
        or quality["estado_coordenadas"] not in {"normal", "corregida"}
        or {"múltiples_zonas_coincidentes", "nivel_declarado_sin_coincidencia"}
        .intersection(quality["motivos"])
    ):
        return "alta"
    if (
        quality["estado_inspección"] != "vigente"
        or quality["estado_estructural_datos"] == "incompleta"
        or quality["estado_temporal"] == "requiere_revisión"
    ):
        return "media"
    return "baja"


def quality_dto(quality) -> dict:
    result = {field: quality[field] for field in (
        "estado_coordenadas", "estado_estructural_datos", "estado_social", "estado_temporal",
        "estado_geoespacial", "motivos",
    )}
    return dict(result, estado_inspeccion=quality["estado_inspección"],
                construccion_reciente=quality["construcción_reciente"],
                reciente_pendiente_inspeccion=quality["reciente_pendiente_inspección"],
                prioridad_inspeccion=inspection_priority(quality))
