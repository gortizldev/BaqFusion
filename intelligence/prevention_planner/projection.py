"""Proyección operativa cerrada al contrato ARCH-001 v1."""

from collections.abc import Mapping

from .coverage import population


def plans_v1(plans: list[dict], people: Mapping[str, dict], catalog: Mapping[str, dict],
             meta: dict, *, zone: str | None = None, threats: tuple[str, ...] = (),
             page: int = 1, limit: int = 25) -> dict:
    if not 1 <= limit <= 100 or page < 1:
        raise ValueError("Paginación inválida.")
    items = []
    for plan in sorted(plans, key=lambda item: (item["orden"], item["id_plan"])):
        if zone is not None and plan["id_zona"] != zone:
            continue
        # Cada plan conserva la zona declarada. El filtro incluye las medidas secundarias pertinentes.
        candidates = [r for r in plan["intervenciones"] if not threats or r["tipo_amenaza"] in threats]
        if threats and plan["tipo_amenaza"] not in threats and not candidates:
            continue
        projected = []
        for row in candidates:
            measure = catalog[row["id_medida"]]
            alternatives = {r["id_intervencion"] for r in candidates
                            if r["id_medida"] in row["incompatible_con"] and (
                                set(row["inmuebles_objetivo"]) & set(r["inmuebles_objetivo"])
                                or r["alcance"] != "individual" and row["alcance"] != "individual"
                            )}
            projected.append(dict(
                id_intervencion=row["id_intervencion"], id_zona=row["id_zona"], tipo_amenaza=row["tipo_amenaza"],
                tipo="vigilar_controlar_ocupacion" if row["categoria"] == "vigilar" else row["categoria"],
                descripcion=measure["descripcion"], justificacion=row["justificacion"],
                inmuebles_objetivo=row["inmuebles_objetivo"], personas_cubiertas=row["cobertura"]["personas"],
                costo_estimado_cop=row["costo"]["costo_estimado_cop"], incompatible_con=sorted(alternatives),
                supuestos=row["supuestos"],
            ))
        totals = population((key for r in projected for key in r["inmuebles_objetivo"]), people)
        item = {key: plan[key] for key in ("id_plan", "id_zona", "tipo_amenaza", "orden", "justificacion", "estado")}
        items.append(dict(item, intervenciones=projected, inmuebles_cubiertos=totals["inmuebles"],
                          personas_cubiertas=totals["personas"]))
    start = (page - 1) * limit
    return dict(items=items[start:start + limit], meta=meta,
                paginacion=dict(pagina=page, limite=limit, total=len(items)))
