"""Indicadores explicables de calidad, separados del motor de riesgo."""

from datetime import date

from .audit import parsed_date


def confidence(row: dict, social: dict, crossing: dict, coordinate_state: str,
               cutoff: date, inspection_days: int) -> dict:
    year = row["anio_construccion_aprox"]
    visit = parsed_date(row["fecha_ultima_visita"])
    event = parsed_date(row["fecha_ultimo_evento"])
    reasons = []
    if coordinate_state != "normal":
        reasons.append("coordenada_" + coordinate_state)
    structural_missing = [k for k in ("material_predominante", "estado_estructural", "num_pisos", "area_construida_m2")
                          if row[k] is None]
    if structural_missing:
        reasons.extend("estructura_sin_" + k for k in structural_missing)
    social_state = social["estado_social"]
    if social_state not in {"disponible", "no_aplica"}:
        reasons.append("información_social_" + social_state)
    if social["discrepa_del_inmueble"]:
        reasons.append("totales_de_hogares_discrepan_del_inmueble")
    temporal = []
    for label, value in (("visita", visit), ("evento", event)):
        if row["estados_campos"].get("fecha_ultima_visita" if label == "visita" else "fecha_ultimo_evento") == "inválido":
            temporal.append(label + "_fecha_inválida")
        if value is not None and year is not None and value.year < year:
            temporal.append(label + "_anterior_a_construcción")
        if value is not None and value > cutoff:
            temporal.append(label + "_posterior_al_corte")
    if row["eventos_previos"] is not None and bool(row["eventos_previos"]) != bool(event):
        temporal.append("conteo_y_fecha_de_evento_incompatibles")
    reasons.extend(temporal)
    if any(reason.startswith("visita_") for reason in temporal):
        inspection = "inválida"
    elif visit is None:
        inspection = "sin_registro"
    elif year is None:
        inspection = "cronología_desconocida"
    else:
        inspection = "vigente" if (cutoff - visit).days <= inspection_days else "vencida"
    if inspection != "vigente":
        reasons.append("inspección_" + inspection)
    recent = year == cutoff.year
    pending = recent and inspection in {"inválida", "sin_registro", "cronología_desconocida"}
    if pending:
        reasons.append("construcción_reciente_pendiente_de_inspección")
    cross = crossing["estado_cruce"]
    if cross != "zona_declarada_confirmada":
        reasons.append("cruce_" + cross)
    if crossing["múltiples_zonas"]:
        reasons.append("múltiples_zonas_coincidentes")
    if crossing["nivel_declarado_coincide"] is False:
        reasons.append("nivel_declarado_sin_coincidencia")
    return {
        "id_inmueble": row["id_inmueble"],
        "estado_coordenadas": coordinate_state,
        "estado_estructural_datos": "incompleta" if structural_missing else "completa",
        "estado_social": social_state,
        "estado_inspección": inspection,
        "estado_temporal": "requiere_revisión" if temporal else "sin_inconsistencia_detectada",
        "estado_geoespacial": cross,
        "construcción_reciente": recent,
        "reciente_pendiente_inspección": pending,
        "motivos": reasons,
    }
