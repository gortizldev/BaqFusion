"""Normalización, disponibilidad y contribución aditiva por componente."""

from dataclasses import replace
from math import fsum

from .configuration import Configuration, finite
from .models import Factor, Features


def observed(row, field):
    value = row.get(field)
    return value, row.get("estados_campos", {}).get(
        field, "desconocido" if value is None else "disponible"
    )


def factor(code, component, value, state, unit, transformation, source, normalize):
    normalized = normalize(value) if state == "disponible" else None
    if state == "disponible" and (not finite(normalized) or not 0 <= normalized <= 1):
        state, normalized = "inválido", None
    return Factor(code, component, value, state, unit, transformation, source, normalized)


def category(values, value):
    return values.get(value) if isinstance(value, str) else None


def ramp(value, denominator, *, inverse=False):
    if not finite(value) or value < 0:
        return None
    fraction = min(value / denominator, 1)
    return 1 - fraction if inverse else fraction


def aggregate(factors: list[Factor], config: Configuration) -> tuple[
    float | None, list[Factor], list[str]
]:
    weights = config.weights[factors[0].component]
    unavailable = [
        f"{f.code} ({f.state})" for f in factors
        if f.state != "disponible"
        and (f.code in config.required
             or (config.optional_policy == "exigir" and f.state != "no_aplica"))
    ]
    total = fsum(weights[f.code] for f in factors if f.state == "disponible")
    if unavailable or not total:
        return None, factors, unavailable or [f"sin evidencia para {factors[0].component}"]
    weighted = [replace(f, weight=weights[f.code] / total) if f.state == "disponible"
                else f for f in factors]
    return min(1, fsum(f.weight * f.normalized for f in weighted if f.weight is not None)), weighted, []


def physical(features: Features, config: Configuration) -> list[Factor]:
    result = []
    for code in config.weights["vulnerabilidad_fisica"]:
        value, state = observed(features.property, code)
        values = config.categories[code]
        if code in {"tiene_alcantarillado", "tiene_muro_contencion"}:
            if state == "disponible" and type(value) is not bool:
                state = "inválido"
            unit = "booleano"
        else:
            unit = "categoría"
        result.append(factor(
            code, "vulnerabilidad_fisica", value, state, unit,
            f"Escala de fragilidad candidata {dict(values)}", "inmuebles",
            lambda v: category(values, str(v)) if isinstance(v, (str, bool)) else None,
        ))
    return result


SOCIAL_GROUPS = ("menores_5", "adultos_mayores", "personas_discapacidad")


def population_state(features: Features) -> str:
    people = features.population
    state = people.get("estado_población", "desconocido")
    if state != "disponible":
        return state
    total = people.get("num_personas")
    counts = [people.get(code) for code in SOCIAL_GROUPS]
    if total is None or any(value is None for value in counts):
        return "desconocido"
    if type(total) is not int or total < 0 or any(
        type(value) is not int or not 0 <= value <= total for value in counts
    ):
        return "inválido"
    return "disponible"


def social(features: Features) -> list[Factor]:
    people = features.population
    total = people.get("num_personas")
    counts = {code: people.get(code) for code in SOCIAL_GROUPS}
    return [factor(
        "composicion_hogares", "vulnerabilidad_social",
        dict(counts, num_personas=total), population_state(features), "personas",
        "Mayor proporción de los tres subgrupos sobre habitantes; cero si se observaron "
        "cero habitantes. El máximo evita sumar grupos solapados",
        "hogares_agregados", lambda _: max(counts.values()) / total if total else 0,
    )]


def exposure(features: Features, config: Configuration) -> list[Factor]:
    row, people = features.property, features.population
    use, state = observed(row, "uso")
    limit_people = config.scales["num_personas"]
    limit_area = config.scales["area_construida_m2"]
    total = people.get("num_personas")
    area, area_state = observed(row, "area_construida_m2")
    person_state = people.get("estado_población", "desconocido")
    if person_state == "disponible":
        if total is None:
            person_state = "desconocido"
        elif type(total) is not int or total < 0:
            person_state = "inválido"
    if use not in ("Residencial", "Mixto", "Comercial") and state == "disponible":
        state = "inválido"
    factors = [factor("uso", "exposicion", use, state, "categoría",
                      "Selecciona exposición de residentes, activos o ambas según el uso",
                      "inmuebles", lambda _: 1)]
    factors.append(factor(
        "num_personas", "exposicion", total,
        person_state if use in ("Residencial", "Mixto") else "no_aplica", "personas",
        f"Mínimo entre habitantes/{limit_people:g} y 1", "hogares_agregados",
        lambda v: ramp(v, limit_people),
    ))
    factors.append(factor(
        "area_construida_m2", "exposicion", area,
        area_state if use in ("Comercial", "Mixto") else "no_aplica", "m²",
        f"Mínimo entre área/{limit_area:g} y 1 como aproximación de activos",
        "inmuebles", lambda v: ramp(v, limit_area),
    ))
    return factors


def exposure_component(features: Features, config: Configuration, factors: list[Factor]):
    use = features.property.get("uso")
    relevant = {"Residencial": ("num_personas",), "Comercial": ("area_construida_m2",),
                "Mixto": ("num_personas", "area_construida_m2")}.get(use, ())
    required = {"uso", *relevant}
    missing = [f"{f.code} ({f.state})" for f in factors
               if f.code in required and f.state != "disponible"]
    if missing:
        return None, factors, missing
    candidates = [f for f in factors if f.code in relevant]
    chosen = max(candidates, key=lambda f: f.normalized)
    return chosen.normalized, [
        replace(f, weight=float(f is chosen)) if f.code in relevant else f for f in factors
    ], []
