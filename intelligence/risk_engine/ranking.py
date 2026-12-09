"""Orden contractual. Entregar al ranking el conjunto ya filtrado."""

from collections.abc import Iterable


def rank(evaluations: Iterable[dict]) -> list[dict]:
    def key(item):
        score = item["puntaje"]
        return (score is None, -score if score is not None else 0,
                item["id_inmueble"], item["tipo_amenaza"])

    return [dict(posicion=i if evaluation["puntaje"] is not None else None, evaluacion=evaluation)
            for i, evaluation in enumerate(sorted(evaluations, key=key), 1)]
