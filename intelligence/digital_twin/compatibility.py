"""Resolución de alcance y precondiciones verificadas por PLAN-001."""

from collections import defaultdict
from itertools import combinations

from .models import ScenarioContext


def eligibility_issues(row: dict, context: ScenarioContext) -> tuple[str, ...]:
    issues = []
    if row["estado"] not in {"aplicable", "requiere_revision_tecnica"} or not row["inmuebles_objetivo"]:
        issues.append(row["estado"] if row["estado"] != "aplicable" else "sin_objetivos")
    review = (row["revision_profesional"] or row["estado"] == "requiere_revision_tecnica"
              or row["informacion_para_ejecucion"])
    if review and not context.aceptar_revision_condicionada:
        issues.append("revision_tecnica_pendiente")
    if set(row["dependencias"]) - context.dependencias_hipoteticas:
        issues.append("precondicion_sin_evidencia_ni_supuesto")
    return tuple(issues)


def select(plan: str | tuple[str, ...], ids: tuple[str, ...], context: ScenarioContext,
           verified: dict) -> tuple[tuple[str, ...], list[dict]]:
    plans = (plan,) if isinstance(plan, str) else tuple(sorted(set(plan)))
    if any(key not in verified["plans"] for key in plans):
        raise ValueError("Plan desconocido.")
    selected = []
    properties = defaultdict(list)
    shared = defaultdict(list)
    for key in sorted(set(ids)):
        row = verified["candidates"].get(key)
        if row is None or verified["membership"][key]["id_plan"] not in plans:
            raise ValueError(f"Intervención fuera de los planes solicitados: {key}.")
        issues = eligibility_issues(row, context)
        if issues:
            raise ValueError(f"Precondiciones SIM-001 incumplidas para {key}: {', '.join(issues)}.")
        selected.append(row)
        if row["alcance"] != "individual":
            shared[row["id_zona"]].append(row)
        for identifier in row["inmuebles_objetivo"]:
            properties[identifier].append(row)
    for rows in (*properties.values(), *shared.values()):
        for left, right in combinations(rows, 2):
            if (left["id_medida"] in right["incompatible_con"]
                    or right["id_medida"] in left["incompatible_con"]):
                raise ValueError("Intervenciones mutuamente excluyentes con alcance coincidente.")
    return plans, selected
