"""Diagnóstico agregado del baseline, sin identificadores ni registros de inmuebles."""

from collections import defaultdict
from statistics import mean

from .components import SOCIAL_GROUPS

COMPONENTS = ("amenaza", "vulnerabilidad_fisica", "vulnerabilidad_social",
              "vulnerabilidad", "exposicion")
METRICS = ("minimo", "maximo", "media", "mediana", "p25", "p75", "p90", "p95", "p99")


def distribution(values):
    values = sorted(values)
    if not values:
        return dict(n=0, **dict.fromkeys(METRICS))

    def percentile(fraction):
        position = fraction * (len(values) - 1)
        left = int(position)
        right = min(left + 1, len(values) - 1)
        return values[left] + (values[right] - values[left]) * (position - left)

    return dict(n=len(values), minimo=values[0], maximo=values[-1], media=mean(values),
                mediana=percentile(.5), p25=percentile(.25), p75=percentile(.75),
                p90=percentile(.9), p95=percentile(.95), p99=percentile(.99))


def summarize_group(rows, social_count):
    components = {
        key: distribution(row["componentes"][key] for row in rows)
        for key in COMPONENTS
    }
    scores = [row["puntaje"] for row in rows]
    limits = {}
    for component in ("amenaza", "vulnerabilidad", "exposicion"):
        others = tuple(key for key in ("amenaza", "vulnerabilidad", "exposicion") if key != component)
        limits[component] = max(
            (100 * row["componentes"][others[0]] * row["componentes"][others[1]] for row in rows),
            default=None,
        )
    top_score = max(scores, default=None)
    top = [row["componentes"] for row in rows if row["puntaje"] == top_score]
    return dict(
        componentes=components, puntaje=distribution(scores),
        pares_social_aplicable=social_count,
        maxima_puntuacion_si_un_componente_fuera_uno=limits,
        cota_por_maximos_marginales=None if not rows else (
            100 * components["amenaza"]["maximo"] * components["vulnerabilidad"]["maximo"]
            * components["exposicion"]["maximo"]
        ),
        componentes_del_maximo={
            key: {"minimo": min(row[key] for row in top), "maximo": max(row[key] for row in top)}
            for key in COMPONENTS
        } if top else {},
        exposicion_saturada=sum(row["componentes"]["exposicion"] == 1 for row in rows),
        exposicion_hasta_un_cuarto=sum(row["componentes"]["exposicion"] <= .25 for row in rows),
    )


def diagnostics(results, provider):
    groups = defaultdict(list)
    social_counts = defaultdict(int)
    missing = defaultdict(int)
    for result in results:
        row = result.dto
        use = provider.properties[row["id_inmueble"]].get("uso") or "desconocido"
        for key in (("Todas", "Todos"), (row["tipo_amenaza"], "Todos"),
                    ("Todas", use), (row["tipo_amenaza"], use)):
            if row["puntaje"] is None:
                missing[key] += 1
            else:
                groups[key].append(row)
                social_counts[key] += result.vulnerability_weights[1] > 0
    summaries = {}
    for threat, use in sorted(groups.keys() | missing.keys()):
        metrics = summarize_group(groups[threat, use], social_counts[threat, use])
        summaries.setdefault(threat, {})[use] = dict(metrics, **{
            "no_evaluables": missing[threat, use],
        })

    occupied = [people for people in provider.people.values()
                if people["estado_población"] == "disponible" and people["num_personas"] > 0]
    coexistence = sum(sum(row[group] > 0 for group in SOCIAL_GROUPS) > 1 for row in occupied)
    # Solo cotas de unión a partir de conteos marginales, sin asumir intersecciones.
    gaps = [(min(row["num_personas"], sum(row[group] for group in SOCIAL_GROUPS))
             - max(row[group] for group in SOCIAL_GROUPS)) / row["num_personas"]
            for row in occupied]
    return dict(distribucion=summaries, subgrupos_sociales=dict(
        inmuebles_con_poblacion_positiva=len(occupied),
        inmuebles_con_varios_subgrupos=coexistence,
        amplitud_cota_union=distribution(gaps),
    ))
