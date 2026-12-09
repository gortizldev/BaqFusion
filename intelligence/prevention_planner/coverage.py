"""Cobertura operativa deduplicada por inmueble, con totales parciales explícitos."""

from collections.abc import Iterable, Mapping


def population(ids: Iterable[str], people: Mapping[str, dict]) -> dict:
    identifiers = set(ids)
    known = unknown = 0
    for identifier in identifiers:
        row = people[identifier]
        value = row["num_personas"]
        if type(value) is int and value >= 0 and (
            row["estado_población"] == "disponible" or row["estado_población"] == "no_aplica" and value == 0
        ):
            known += value
        else:
            unknown += 1
    return dict(inmuebles=len(identifiers), personas=None if unknown else known,
                personas_conocidas=known, inmuebles_con_poblacion_desconocida=unknown)


def coverage(targets: Iterable[dict], people: Mapping[str, dict]) -> dict:
    groups = {key: set() for key in ("aplicable", "requiere_revision_tecnica", "pendiente_informacion")}
    for item in targets:
        if item["estado"] in groups:
            groups[item["estado"]].add(item["id_inmueble"])
    eligible = groups["aplicable"]
    review = groups["requiere_revision_tecnica"]
    return dict(
        inmuebles_elegibles=len(eligible),
        inmuebles_seleccionados=0,
        inmuebles_pendientes_revision=len(review),
        inmuebles_pendientes_informacion=len(groups["pendiente_informacion"]),
        **population(eligible | review, people),
    )
