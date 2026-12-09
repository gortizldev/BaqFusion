"""Resolución de alcance y precondiciones verificadas por PLAN-001."""

from collections import defaultdict
from itertools import combinations

from .models import ScenarioContext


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
        if row["estado"] not in {"aplicable", "requiere_revision_tecnica"} or not row["inmuebles_objetivo"]:
            raise ValueError(f"Elegibilidad o información insuficiente: {key}.")
        review = (row["revision_profesional"] or row["estado"] == "requiere_revision_tecnica"
                  or row["informacion_para_ejecucion"])
        if review and not context.aceptar_revision_condicionada:
            raise ValueError(f"Se requiere aceptación de la hipótesis condicionada: {key}.")
        if set(row["dependencias"]) - context.dependencias_hipoteticas:
            raise ValueError(f"Dependencias sin supuesto explícito: {key}.")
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
