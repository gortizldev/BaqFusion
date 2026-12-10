"""Agrupa candidatas verificadas y propone una instancia por estrategia y zona."""

from collections import defaultdict
from itertools import chain

from intelligence.digital_twin.compatibility import select
from intelligence.prevention_planner.costing import summarize
from intelligence.prevention_planner.coverage import population

from ..schemas.twin import MAX_MEASURES

LABELS = {
    ("mitigar", "individual"): "Mitigación por inmueble",
    ("mitigar", "compartida"): "Mitigación de alcance compartido",
    ("reubicar", "individual"): "Evaluación de reubicación",
    ("vigilar", "individual"): "Revisión de exposición individual",
    ("vigilar", "zonal"): "Vigilancia territorial",
    ("comunicar", "zonal"): "Comunicación preventiva",
}


def strategy_id(row):
    return ":".join(row[field] for field in ("tipo_amenaza", "categoria", "alcance"))


def requires_review(row):
    return bool(row["revision_profesional"] or row["estado"] == "requiere_revision_tecnica"
                or row["informacion_para_ejecucion"] or row["dependencias"]
                or row["id_medida"] == "reubicacion")


def available(twin, row, profile):
    if row["estado"] not in {"aplicable", "requiere_revision_tecnica"} or not row["inmuebles_objetivo"]:
        return False
    if row["id_medida"] == "reubicacion":
        count = population(row["inmuebles_objetivo"], twin.provider.people)["personas"]
        return count is not None and count > 0
    return row["componente_potencial"] is None or twin.effect_for(row["id_medida"], profile) is not None


def summarize_rows(twin, rows):
    return dict(
        cobertura=population(chain.from_iterable(row["inmuebles_objetivo"] for row in rows), twin.provider.people),
        costos=summarize(rows),
    )


def catalog(twin):
    groups = defaultdict(list)
    for row in twin.verified_plan["candidates"].values():
        groups[row["id_zona"], strategy_id(row)].append(row)
    result = []
    measures = twin.verified_plan["catalog"]
    for (zone, key), rows in sorted(groups.items()):
        first = rows[0]
        category, scope = first["categoria"], first["alcance"]
        types = sorted({row["id_medida"] for row in rows})
        result.append(dict(
            id_estrategia=key, id_zona=zone, tipo_amenaza=first["tipo_amenaza"],
            categoria=category, alcance=scope, nombre=LABELS[category, scope],
            tipos=[dict(id_medida=code, nombre=measures[code]["nombre"],
                        descripcion=measures[code]["descripcion"],
                        componente=measures[code]["componente"]) for code in types],
            candidatas=len(rows), elegibles=sum(available(twin, row, "intermedio") for row in rows),
            requieren_validacion=sum(requires_review(row) for row in rows),
            restricciones=sorted({item for row in rows for item in row["restricciones"]}),
            validaciones=sorted({item for row in rows for field in (
                "dependencias", "informacion_para_ejecucion") for item in row[field]}),
            **summarize_rows(twin, rows),
        ))
    return result


def resolve(twin, request):
    """Selecciona una candidata priorizada; la selección avanzada puede añadir otras."""
    picked = {}
    if request.ids_estrategia and not request.id_zona:
        raise ValueError("Elige una zona para resolver estrategias.")
    scoped = [
        row for row in twin.verified_plan["candidates"].values()
        if row["id_zona"] == request.id_zona and row["tipo_amenaza"] in request.amenazas
        and (not request.ids_plan or twin.verified_plan["membership"][row["id_intervencion"]]["id_plan"]
             in request.ids_plan)
    ]
    for key in sorted(request.ids_estrategia):
        rows = [row for row in scoped if strategy_id(row) == key and available(twin, row, request.perfil)]
        if not rows:
            raise ValueError("Una estrategia no tiene candidatas elegibles en el ámbito solicitado.")
        picked[key] = min(rows, key=lambda row: (
            row["posicion_riesgo"] if row["posicion_riesgo"] is not None else float("inf"),
            row["orden"], row["id_intervencion"],
        ))["id_intervencion"]
    selected = tuple(sorted(set(request.ids_intervencion).union(picked.values())))
    if len(selected) > MAX_MEASURES:
        raise ValueError(f"La selección resuelta supera {MAX_MEASURES} medidas. Reduce el alcance.")
    return selected, picked


def preview(twin, plans, selected, picked, context, accepted, require_confirmation):
    rows = [twin.verified_plan["candidates"][key] for key in selected]
    measures = [
        dict(id_intervencion=row["id_intervencion"], id_medida=row["id_medida"],
             nombre=twin.verified_plan["catalog"][row["id_medida"]]["nombre"],
             ids_estrategia=[key for key, value in picked.items() if value == row["id_intervencion"]],
             requiere_validacion=requires_review(row), dependencias=row["dependencias"],
             validaciones=row["informacion_para_ejecucion"], restricciones=row["restricciones"],
             revision_profesional=row["revision_profesional"],
             alcance=row["alcance"], tipo_amenaza=row["tipo_amenaza"], id_zona=row["id_zona"],
             objetivo=row["objetivo"], costo_cop=row["costo"]["costo_estimado_cop"])
        for row in rows
    ]
    blockers = []
    try:
        _, eligible = select(plans, selected, context, twin.verified_plan)
        # El motor también rechaza efectos distintos sobre un mismo componente y par.
        effects = {}
        for row in eligible:
            code = row["id_medida"]
            effect = twin.effect_for(code, context.perfil)
            if effect is None:
                continue
            for identifier in row["inmuebles_objetivo"]:
                for threat in twin.target_threats(code, identifier, row["tipo_amenaza"]):
                    key = (identifier, threat, effect.componente)
                    if effects.setdefault(key, row["clave_costo"]) != row["clave_costo"]:
                        raise ValueError("Efectos solapados sobre un componente sin hipótesis conjunta.")
    except ValueError as error:
        blockers.append(str(error))
    confirmation = require_confirmation and any(row["requiere_validacion"] for row in measures)
    if confirmation and not accepted:
        blockers.append("Confirma los supuestos de revisión, dependencias o traslado indicados.")
    return dict(medidas=measures, ids_plan=list(plans), bloqueos=blockers,
                requiere_confirmacion=confirmation, limite_medidas=MAX_MEASURES,
                **summarize_rows(twin, rows))
