"""Comparación pareada y consolidación territorial por el peor nivel evaluable."""

from collections import Counter, defaultdict
from math import fsum

from intelligence.prevention_planner.coverage import population
from intelligence.risk_engine.configuration import LEVELS

STATES = ("no_evaluable", *LEVELS)


def relative(reduction: float, baseline: float) -> float | None:
    return 100 * reduction / baseline if baseline else None


def transitions(pairs: list[tuple[str, str]]) -> dict:
    counts = Counter(pairs)
    return {before: {after: counts[before, after] for after in STATES} for before in STATES}


def score_summary(rows: list[dict]) -> dict:
    scores = [(row["puntaje_antes"], row["puntaje_despues"]) for row in rows
              if row["puntaje_antes"] is not None and row["puntaje_despues"] is not None]
    count = len(scores)
    before = fsum(a for a, _ in scores) / count if count else None
    after = fsum(b for _, b in scores) / count if count else None
    reduction = fsum(a - b for a, b in scores) / count if count else None
    return dict(pares_comparables=count, media_antes=before, media_despues=after,
                maximo_antes=max((a for a, _ in scores), default=None),
                maximo_despues=max((b for _, b in scores), default=None),
                reduccion_absoluta=reduction,
                reduccion_relativa_pct=relative(reduction, before) if count else None)


def compare(rows: list[dict], people: dict, remaining: dict[str, int]) -> dict:
    by_property = defaultdict(list)
    pair_states = []
    for row in rows:
        states = tuple(row[f"nivel_{phase}"] or "no_evaluable" for phase in ("antes", "despues"))
        pair_states.append(states)
        by_property[row["id_inmueble"]].append(states)

    property_states = {identifier: tuple(max(phase, key=STATES.index) for phase in zip(*states))
                       for identifier, states in by_property.items()}
    improved, worsened, unchanged = set(), set(), set()
    for identifier, (before, after) in property_states.items():
        if before == after:
            unchanged.add(identifier)
        elif "no_evaluable" not in (before, after):
            (improved if STATES.index(after) < STATES.index(before) else worsened).add(identifier)
    result = dict(matriz_pares=transitions(pair_states),
                  matriz_inmuebles=transitions(list(property_states.values())),
                  inmuebles_bajan=len(improved), inmuebles_suben=len(worsened),
                  inmuebles_sin_cambios=len(unchanged), personas_bajan=0,
                  inmuebles_no_comparables=len(by_property) - len(improved | worsened | unchanged),
                  indice=score_summary(rows))
    population_after = dict(people)
    for identifier, count in remaining.items():
        population_after[identifier] = dict(people[identifier], num_personas=count)
    result["personas_bajan"] = population(improved, population_after)["personas"]
    for position, phase in enumerate(("antes", "despues")):
        pair_counts = Counter(states[position] for states in pair_states)
        groups = {state: {identifier for identifier, states in property_states.items()
                          if states[position] == state} for state in STATES}
        result[phase] = dict(
            pares={state: pair_counts[state] for state in STATES},
            inmuebles={state: len(ids) for state, ids in groups.items()},
            personas_en_origen={state: population(ids, people if position == 0 else population_after)
                               for state, ids in groups.items()},
        )
    for level, key in (("alto", "altas"), ("critico", "criticas")):
        initial = result["antes"]["pares"][level]
        reduction = initial - result["despues"]["pares"][level]
        result[f"reduccion_{key}"] = dict(absoluta=reduction, relativa_pct=relative(reduction, initial))
    return result
