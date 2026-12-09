"""Composición territorial de candidatas, explicaciones y colas independientes."""

from collections import Counter, defaultdict
from dataclasses import asdict
from typing import Iterable, Mapping

from intelligence.risk_engine.feature_provider import Data002Provider

from .catalog import Intervention, Priorities, Reference, VERSION
from .costing import estimate, summarize
from .coverage import coverage, population
from .eligibility import decide


def distribution(rows: Iterable[dict]) -> dict:
    counts = Counter(row["nivel"] or row["estado_evaluacion"] for row in rows)
    return {code: counts[code] for code in ("bajo", "moderado", "alto", "critico", "no_evaluable")}


def recommendation(measure: Intervention, evaluation: dict, factors: dict, zone: str,
                   stations: tuple[str, ...], use: str, position: int | None, *, secondary: bool) -> dict:
    identifier, threat = evaluation["id_inmueble"], evaluation["tipo_amenaza"]
    quality = evaluation["calidad"]
    spatial_review = secondary or quality["estado_geoespacial"] != "zona_declarada_confirmada" or bool(
        {"múltiples_zonas_coincidentes", "nivel_declarado_sin_coincidencia"} & set(quality["motivos"])
    )
    evidence_fields = measure.condiciones.keys() | set(measure.evidencia_requerida) | {
        "nivel_amenaza", "material_predominante", "estado_estructural", "exposicion"
    }
    relevant = [
        {key: factor[key] for key in ("codigo", "estado", "valor_observado", "fuente", "unidad")}
        for factor in factors["factores"] if factor["codigo"] in evidence_fields
    ]
    evidence = {factor["codigo"]: factor["valor_observado"] for factor in relevant
                if factor["estado"] == "disponible"}
    evidence.update(uso=use, exposicion=evaluation["componentes"]["exposicion"],
                    estaciones_zona=stations or None)
    decision = decide(measure, threat, evidence, spatial_review=spatial_review)
    missing = ", ".join(decision.faltantes)
    priority = (f"Posición {position} del ranking de riesgo RISK-001."
                if position is not None else "Sin puntaje de riesgo. Consultar la cola de inspección.")
    rule_evidence = ", ".join(f"{field}={evidence[field]}" for field in sorted(evidence_fields | {"uso"})
                              if field in evidence and evidence[field] is not None)
    explanation = f"{measure.descripcion} {decision.motivo} {priority}"
    if rule_evidence:
        explanation += f" Evidencia: {rule_evidence}."
    if missing:
        explanation += f" Falta verificar {missing}."
    return dict(
        id_inmueble=identifier, id_zona=zone, tipo_amenaza=threat, id_medida=measure.id,
        estado=decision.estado, posicion_riesgo=position, nivel=evaluation["nivel"],
        puntaje=evaluation["puntaje"], prioridad_riesgo=evaluation["prioridad_intervencion"],
        explicacion=dict(
            texto=explanation, condicion=measure.descripcion, evidencia=relevant, uso=use,
            exposicion=evaluation["componentes"]["exposicion"], estaciones_declaradas=list(stations),
            calidad=quality, revision_espacial=spatial_review, amenaza_secundaria=secondary,
            faltantes=list(decision.faltantes), informacion_para_ejecucion=measure.informacion_para_ejecucion,
            justificacion_prioridad=priority, componente_potencial=measure.componente,
            restricciones=measure.restricciones, revision_profesional=measure.revision_profesional
            or decision.estado == "requiere_revision_tecnica",
        ),
    )


def inspections(ranked: list[dict], inspection_rows: Mapping[str, dict], provider: Data002Provider,
                catalog: Mapping[str, Intervention], priorities: Priorities, visit: Reference) -> list[dict]:
    by_property = defaultdict(list)
    for row in ranked:
        evaluation = row["evaluacion"]
        by_property[evaluation["id_inmueble"]].append(evaluation)
    strategies = {m.amenazas[0]: m for m in catalog.values() if m.cola == "inspeccion"}
    queue = []
    for identifier, quality in inspection_rows.items():
        prop = provider.properties[identifier]
        failed = [dict(tipo_amenaza=e["tipo_amenaza"], motivo=e["motivo_evaluacion"])
                  for e in by_property[identifier] if e["estado_evaluacion"] == "no_evaluable"]
        tasks = [dict(id_medida=strategies[e["tipo_amenaza"]].id, tipo_amenaza=e["tipo_amenaza"],
                      descripcion=strategies[e["tipo_amenaza"]].descripcion)
                 for e in by_property[identifier]]
        priority = quality["prioridad_inspeccion"]
        required = priority != "baja" or bool(failed)
        text = ("Atender la construcción reciente pendiente de inspección." if priority == "urgente"
                else "Revisar los motivos de calidad y programar seguimiento según RISK-001.")
        if failed:
            text += " Verificar los datos faltantes para reevaluar los pares sin puntaje."
        queue.append(dict(
            id_inmueble=identifier, id_zona=prop["id_zona"], tipo_amenaza=prop["tipo_amenaza"],
            prioridad=priority, requerida=required, justificacion=text, motivos=quality["motivos"],
            evaluaciones_no_realizables=failed, tareas=tasks, revision_profesional=True,
            clave_costo=f"visita:{identifier}",
            costo=estimate(visit, 1 if required else None, "individual", applicable=required),
        ))
    queue.sort(key=lambda row: (priorities.inspeccion.index(row["prioridad"]),
                                not row["evaluaciones_no_realizables"], row["id_inmueble"]))
    for order, row in enumerate(queue, 1):
        row["orden"] = order
    return queue


def candidates(decisions: Iterable[dict], catalog: Mapping[str, Intervention],
               provider: Data002Provider, priorities: Priorities) -> list[dict]:
    groups = defaultdict(list)
    for row in decisions:
        if row["estado"] == "no_aplicable":
            continue
        measure = catalog[row["id_medida"]]
        target = row["id_inmueble"] if measure.alcance == "individual" else row["id_zona"]
        groups[row["id_zona"], row["tipo_amenaza"], measure.id, target].append(row)
    queue = []
    for (zone, threat, code, target), rows in sorted(groups.items()):
        measure = catalog[code]
        status = min((row["estado"] for row in rows), key=priorities.elegibilidad.index)
        covered = sorted({row["id_inmueble"] for row in rows if row["estado"] != "pendiente_informacion"})
        positions = [row["posicion_riesgo"] for row in rows
                     if row["posicion_riesgo"] is not None and
                     (row["estado"] != "pendiente_informacion" or not covered)]
        position = min(positions, default=None)
        priority = next((r["prioridad_riesgo"] for r in rows if position is not None
                         and r["posicion_riesgo"] == position), None)
        reference = measure.referencia
        quantity = 1 if reference and reference.unidad == "vivienda" and measure.alcance == "individual" \
            and status != "pendiente_informacion" else None
        pending = len(rows) - len(covered)
        text = (f"{measure.descripcion} Cobertura potencial de {len(covered)} inmuebles; "
                f"{pending} pendientes de información. "
                + (f"Mejor posición aplicable del ranking RISK-001: {position}." if position is not None
                   else "Sin una posición evaluable de referencia."))
        queue.append(dict(
            id_intervencion=f"{zone}:{threat}:{code}:{target}", id_medida=code, id_zona=zone,
            tipo_amenaza=threat, alcance=measure.alcance, categoria=measure.categoria,
            objetivo=target, estado=status, prioridad=priority, posicion_riesgo=position,
            inmuebles_objetivo=covered, justificacion=text, cobertura=coverage(rows, provider.people),
            clave_costo=f"{zone}:{code}:{target}", costo=estimate(reference, quantity, measure.alcance),
            revision_profesional=measure.revision_profesional
            or any(r["explicacion"]["revision_profesional"] for r in rows),
            componente_potencial=measure.componente, dependencias=measure.dependencias,
            compatible_con=measure.compatible_con, incompatible_con=measure.incompatible_con,
            restricciones=measure.restricciones, condiciones_previas=measure.condiciones,
            informacion_para_ejecucion=measure.informacion_para_ejecucion,
            supuestos=["Cobertura potencial del lote sintético. La selección y los efectos se evaluarán por escenario."],
            estado_validacion=measure.estado_validacion, version=measure.version,
            beneficio_hipotetico=None,
        ))
    queue.sort(key=lambda row: (
        row["posicion_riesgo"] is None, row["posicion_riesgo"] or 0,
        priorities.elegibilidad.index(row["estado"]), row["revision_profesional"],
        -row["cobertura"]["inmuebles"], priorities.alcance.index(row["alcance"]), row["id_intervencion"],
    ))
    for order, row in enumerate(queue, 1):
        row["orden"] = order
    return queue


def plan(provider: Data002Provider, ranked: list[dict], factors: Mapping[tuple[str, str], dict],
         inspection_rows: Mapping[str, dict], stations: Mapping[str, tuple[str, ...]],
         catalog: Mapping[str, Intervention], priorities: Priorities, visit: Reference) -> tuple[dict, dict]:
    by_zone = defaultdict(list)
    decisions = []
    for row in ranked:
        evaluation = row["evaluacion"]
        key = evaluation["id_inmueble"], evaluation["tipo_amenaza"]
        prop = provider.properties[key[0]]
        zone = prop["id_zona"]
        by_zone[zone].append(evaluation)
        for measure in catalog.values():
            if measure.cola == "preventiva" and key[1] in measure.amenazas:
                decisions.append(recommendation(measure, evaluation, factors[key], zone,
                                                stations.get(zone, ()) if key[1] == prop["tipo_amenaza"] else (),
                                                prop["uso"], row["posicion"],
                                                secondary=key[1] != prop["tipo_amenaza"]))
    preventive = candidates(decisions, catalog, provider, priorities)
    inspection = inspections(ranked, inspection_rows, provider, catalog, priorities, visit)
    plans = []
    def best(zone: str) -> int:
        return next((r["orden"] for r in preventive if r["id_zona"] == zone), len(preventive) + 1)

    for order, zone in enumerate(sorted(provider.zones, key=lambda zone: (best(zone), zone)), 1):
        evaluations = by_zone[zone]
        measures = [r for r in preventive if r["id_zona"] == zone]
        visits = [r for r in inspection if r["id_zona"] == zone]
        local = [r for r in decisions if r["id_zona"] == zone]
        declared = provider.zones[zone]["tipo_amenaza"]
        ids = {r["id_inmueble"] for r in evaluations}
        discrepancy = sum(provider.quality[key]["estado_geoespacial"] != "zona_declarada_confirmada" for key in ids)
        secondary = sum(r["tipo_amenaza"] != declared for r in evaluations)
        diagnostic = (f"{len(ids)} inmuebles adscritos y {len(evaluations)} pares evaluados, "
                      f"con {secondary} pares secundarios y {discrepancy} discrepancias de adscripción.")
        plans.append(dict(
            id_plan=f"plan-v1:{zone}", id_zona=zone, tipo_amenaza=declared, orden=order,
            diagnostico=diagnostic, justificacion=diagnostic + " Orden según la primera candidata del ranking preventivo.",
            riesgo=distribution(evaluations), pares=len(evaluations), pares_secundarios=secondary,
            discrepancias=discrepancy, cobertura=coverage(local, provider.people),
            intervenciones=measures, inspecciones_requeridas=sum(r["requerida"] for r in visits),
            inspecciones_urgentes=sum(r["prioridad"] == "urgente" for r in visits),
            costos=summarize([*measures, *visits]), estado="propuesto", version=VERSION,
            restricciones=["Conservar adscripción declarada y verificar discrepancias en campo."],
        ))
    all_evaluations = [r["evaluacion"] for r in ranked]
    by_threat = {}
    for threat in sorted({m for measure in catalog.values() for m in measure.amenazas}):
        rows = [r for r in all_evaluations if r["tipo_amenaza"] == threat]
        measures = [r for r in preventive if r["tipo_amenaza"] == threat]
        by_threat[threat] = dict(
            pares=len(rows), riesgo=distribution(rows), medidas_candidatas=len(measures),
            cobertura=coverage((r for r in decisions if r["tipo_amenaza"] == threat), provider.people),
            costos_preventivos=summarize(measures),
        )
    costs = dict(total=summarize([*preventive, *inspection]), preventivas=summarize(preventive),
                 inspecciones=summarize(inspection))
    risk = distribution(all_evaluations)
    indicators = dict(
        zonas_con_plan=len(plans), cobertura=coverage(decisions, provider.people),
        universo=population(provider.properties, provider.people), riesgo=risk,
        pares=len(ranked), pares_secundarios=sum(r["pares_secundarios"] for r in plans),
        discrepancias=sum(r["discrepancias"] for r in plans),
        medidas_candidatas=len(preventive), por_categoria=dict(Counter(r["categoria"] for r in preventive)),
        intervenciones_pendientes_revision=sum(r["revision_profesional"] for r in preventive),
        inspecciones=dict(Counter(r["prioridad"] for r in inspection)),
        inspecciones_requeridas=sum(r["requerida"] for r in inspection),
        no_evaluables_con_verificacion=sum(len(r["evaluaciones_no_realizables"]) for r in inspection),
        reduccion_porcentual_criticos=dict(valor=None, estado="pendiente_simulacion" if risk["critico"] else "no_aplicable"),
        por_amenaza=by_threat, costos=costs,
        por_zona=[{key: value for key, value in p.items() if key not in {"intervenciones", "id_plan"}} for p in plans],
    )
    return dict(catalogo=[asdict(m) for m in catalog.values()], planes=plans, decisiones=decisions,
                ranking_preventivo=preventive, cola_inspecciones=inspection, indicadores=indicators,
                resumen_costos=costs), indicators
