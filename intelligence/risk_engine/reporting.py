"""Indicadores internos y resúmenes sintéticos sin registros individuales."""

from collections import Counter
from dataclasses import replace
from itertools import groupby
from math import fsum
from statistics import StatisticsError, correlation
from types import MappingProxyType

from .configuration import LEVELS
from .diagnostics import METRICS, distribution
from .engine import RiskEvaluator


POPULATION = ("num_personas", "menores_5", "adultos_mayores", "personas_discapacidad")


def summarize(results):
    scores = [r.dto["puntaje"] for r in results if r.dto["puntaje"] is not None]
    return dict(
        pares=len(results), evaluables=len(scores), no_evaluables=len(results) - len(scores),
        niveles={level: sum(r.dto["nivel"] == level for r in results) for level in LEVELS},
        motivos_no_evaluable=dict(Counter(issue for r in results for issue in r.issues)),
        extremos=dict(minimo=min(scores, default=None), maximo=max(scores, default=None)),
    )


def indicators(results, provider):
    critical_ids = {r.dto["id_inmueble"] for r in results if r.dto["nivel"] == "critico"}
    levels_by_property = {}
    for result in results:
        row = result.dto
        identifier, level = row["id_inmueble"], row["nivel"]
        previous = levels_by_property.get(identifier)
        if level is not None and (previous is None or LEVELS.index(level) > LEVELS.index(previous)):
            levels_by_property[identifier] = level

    def consolidated(identifiers):
        critical = identifiers & critical_ids
        known = {field: sum(provider.people[key][field] is not None for key in critical)
                 for field in POPULATION}
        return dict(
            inmuebles=len(identifiers),
            inmuebles_por_nivel_maximo=dict(Counter(
                levels_by_property.get(key, "sin_evaluacion") for key in identifiers
            )),
            inmuebles_criticos=len(critical),
            cobertura_poblacion_critica=known,
            poblacion_critica={
                field: sum(provider.people[key][field] for key in critical)
                if known[field] == len(critical) else None for field in POPULATION
            },
        )

    zones = {zone: set() for zone in provider.zones}
    for identifier, row in provider.properties.items():
        zones[row["id_zona"]].add(identifier)
    return {
        "consolidado": consolidated(set(provider.properties)),
        "zonas_declaradas": {zone: consolidated(ids) for zone, ids in sorted(zones.items())},
    }


def scenarios(config):
    reduced = dict(config.weights)
    reduced["amenaza"] = MappingProxyType({
        code: .95 if code == "nivel_amenaza" else .05 for code in config.weights["amenaza"]
    })
    base_version = config.version.split("-", 1)[0]
    return {
        "fisica_40_social_60": replace(config, version=f"{base_version}-fisica40", vulnerability=(.4, .6)),
        "fisica_80_social_20": replace(config, version=f"{base_version}-fisica80", vulnerability=(.8, .2)),
        "amenaza_nivel_95": replace(config, version=f"{base_version}-nivel95", weights=MappingProxyType(reduced)),
        "umbrales_20_45_70": replace(config, version=f"{base_version}-umbrales", thresholds=(20, 45, 70)),
        "opcionales_exigidos": replace(config, version=f"{base_version}-exigir", optional_policy="exigir"),
        "exposicion_12_personas_150_m2": replace(
            config, version=f"{base_version}-exposicion", scales=MappingProxyType(dict(
                config.scales, num_personas=12, area_construida_m2=150
            )),
        ),
    }


def average_ranks(values):
    ranks = [0.0] * len(values)
    order = sorted(range(len(values)), key=values.__getitem__)
    position = 1
    for _, ties in groupby(order, key=values.__getitem__):
        indices = list(ties)
        average = position + (len(indices) - 1) / 2
        for index in indices:
            ranks[index] = average
        position += len(indices)
    return ranks


def compare_scores(base, alternative):
    common = base.keys() & alternative.keys()
    pairs = sorted(common)
    before = sorted(common, key=lambda pair: (-base[pair]["puntaje"], pair))
    after = sorted(common, key=lambda pair: (-alternative[pair]["puntaje"], pair))
    positions = {pair: position for position, pair in enumerate(before)}
    movements = [abs(positions[pair] - position) for position, pair in enumerate(after)]
    scores_before = [base[pair]["puntaje"] for pair in pairs]
    scores_after = [alternative[pair]["puntaje"] for pair in pairs]
    changes = [new - old for old, new in zip(scores_before, scores_after)]
    transitions = {level: dict.fromkeys(LEVELS, 0) for level in LEVELS}
    for pair in pairs:
        transitions[base[pair]["nivel"]][alternative[pair]["nivel"]] += 1
    try:
        spearman = correlation(average_ranks(scores_before), average_ranks(scores_after))
    except StatisticsError:
        spearman = None
    return dict(
        pares_comparables=len(common),
        nuevos_no_evaluables=len(base.keys() - alternative.keys()),
        nuevos_evaluables=len(alternative.keys() - base.keys()),
        cambios_de_nivel=sum(count for old, row in transitions.items()
                             for new, count in row.items() if old != new),
        cambios_de_posicion=sum(value > 0 for value in movements),
        desplazamiento_maximo=max(movements, default=0),
        desplazamiento_medio=fsum(movements) / len(common) if common else None,
        diferencia_maxima_puntaje=max(map(abs, changes), default=None),
        cambio_absoluto_medio_puntaje=fsum(map(abs, changes)) / len(common) if common else None,
        cambios_de_puntaje=distribution(changes),
        matriz_transicion_nivel=transitions, spearman=spearman,
        **{f"coincidencias_top_{k}": len(set(before[:k]) & set(after[:k])) for k in (20, 50, 100)},
    )


def sensitivity(evaluator, provider, context, baseline):
    pairs = provider.pairs()
    base_index = {pair: result.dto for pair, result in zip(pairs, baseline)
                  if result.dto["puntaje"] is not None}
    configurations = {code: scenarios(c) for code, c in evaluator.configurations.items()}
    comparisons = {}
    for name in next(iter(configurations.values())):
        scenario = RiskEvaluator(provider, evaluator.strategies, {
            code: variants[name] for code, variants in configurations.items()
        })
        alternative = [scenario.evaluar(*pair, context) for pair in pairs]
        alternative_index = {pair: result.dto for pair, result in zip(pairs, alternative)
                             if result.dto["puntaje"] is not None}
        comparisons[name] = dict(
            compare_scores(base_index, alternative_index),
            por_amenaza={
                code: dict(
                    summarize([r for r in alternative if r.dto["tipo_amenaza"] == code]),
                    **compare_scores(
                        {pair: row for pair, row in base_index.items() if pair[1] == code},
                        {pair: row for pair, row in alternative_index.items() if pair[1] == code},
                    ),
                ) for code in configurations
            },
        )
    return comparisons


def markdown(report):
    lines = [
        "# RISK-001 · Motor multiamenaza", "",
        f"Corte {report['fecha_corte']}. Lote sintético de {report['inmuebles']} inmuebles y "
        f"{report['pares']} pares aplicables. Se incluyen {report['pares_secundarios']} pares "
        "con evidencia poligonal de otra amenaza.", "",
        "## Baseline", "",
        "| Amenaza | Pares | Evaluables | Bajo | Moderado | Alto | Crítico | No evaluables | Mín. | Máx. |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for threat, data in report["por_amenaza"].items():
        values = [data["pares"], data["evaluables"], *data["niveles"].values(), data["no_evaluables"]]
        extrema = [f"{v:.4f}" if v is not None else "—" for v in data["extremos"].values()]
        lines.append("| " + " | ".join(map(str, [threat, *values, *extrema])) + " |")
    lines += ["", "Cada fila usa como denominador los pares aplicables de su amenaza. "
              "Los motivos pueden coexistir en un mismo par.", ""]
    for threat, data in report["por_amenaza"].items():
        if data["motivos_no_evaluable"]:
            reasons = ", ".join(f"{reason} {count}" for reason, count in
                                sorted(data["motivos_no_evaluable"].items()))
            lines.append(f"- {threat} · {reasons}.")
    lines += ["", "## Inspección", ""]
    for priority, count in report["inspeccion"].items():
        lines.append(f"- {priority} · {count} inmuebles.")
    audit = report["diagnostico"]
    lines += [
        "", "## Distribución de componentes y puntaje", "",
        "Las tablas usan los pares evaluables. Los componentes van de 0 a 1 y el puntaje de 0 a 100. "
        "Los percentiles interpolan linealmente sobre posiciones (n−1)p. La distribución social "
        "incluye el cero contractual de comercios sin hogares y el JSON registra cuántos pares "
        "tienen vulnerabilidad social aplicable.", "",
    ]
    for threat, uses in audit["distribucion"].items():
        lines += [
            f"### {threat}", "",
            "| Uso | Variable | n | Mín. | Máx. | Media | Mediana | P25 | P75 | P90 | P95 | P99 |",
            "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
        ]
        for use, group in uses.items():
            for component, values in dict(group["componentes"], puntaje=group["puntaje"]).items():
                formatted = ["—" if values[key] is None else f"{values[key]:.4f}" for key in METRICS]
                lines.append(f"| {use} | {component} | {values['n']} | " + " | ".join(formatted) + " |")
        lines.append("")
    total = audit["distribucion"]["Todas"]["Todos"]
    peak = total["componentes_del_maximo"]
    if peak:
        lines += [
            "## Qué limita los puntajes", "",
            f"El máximo observado fue **{total['puntaje']['maximo']:.2f}**. En los pares que lo alcanzan, "
            f"amenaza ≥ {peak['amenaza']['minimo']:.4f}, vulnerabilidad combinada ≥ "
            f"{peak['vulnerabilidad']['minimo']:.4f} y exposición ≥ {peak['exposicion']['minimo']:.4f}.",
            "",
            "| Amenaza | Máximo observado | Máx. con A=1 | Máx. con V=1 | Máx. con E=1 | Cota marginal |",
            "| --- | ---: | ---: | ---: | ---: | ---: |",
        ]
        for threat, uses in audit["distribucion"].items():
            group = uses.get("Todos")
            if group and group["puntaje"]["n"]:
                limits = group["maxima_puntuacion_si_un_componente_fuera_uno"]
                values = [group["puntaje"]["maximo"], limits["amenaza"], limits["vulnerabilidad"],
                          limits["exposicion"], group["cota_por_maximos_marginales"]]
                lines.append(f"| {threat} | " + " | ".join(f"{value:.2f}" for value in values) + " |")
        lines += [
            "", "Cada columna A, V o E en 1 cambia solo ese componente y conserva los otros dos "
            "de cada par. La cota marginal multiplica máximos que pueden pertenecer a pares distintos. "
            "Son diagnósticos matemáticos del lote, ajenos a un escenario de intervención.", "",
        ]
    lines += [
        "## Sensibilidad", "",
        "| Escenario | Comparables | Cambios de nivel | Cambios de posición | Spearman | Top 20 | Top 50 | Top 100 | Cambio abs. medio | Nuevos no evaluables |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, data in report["sensibilidad"].items():
        metrics = [data[key] for key in ("pares_comparables", "cambios_de_nivel", "cambios_de_posicion")]
        metrics += ["—" if data["spearman"] is None else f"{data['spearman']:.5f}"]
        metrics += [data[f"coincidencias_top_{k}"] for k in (20, 50, 100)]
        mean_change = data["cambio_absoluto_medio_puntaje"]
        metrics += ["—" if mean_change is None else f"{mean_change:.3f}", data["nuevos_no_evaluables"]]
        lines.append("| " + " | ".join(map(str, [name, *metrics])) + " |")
    lines += [
        "", "Las métricas comparan pares evaluables en ambas ejecuciones. Spearman se calcula sobre "
        "los rangos de los puntajes con rangos medios en empates. Las coincidencias top K usan el "
        "desempate del contrato. El JSON incluye matrices de transición con filas de origen y columnas "
        "de destino, distribución del cambio firmado y métricas por amenaza.", "",
        "| Escenario | Amenaza | Suben | Bajan | Δ mediana |",
        "| --- | --- | ---: | ---: | ---: |",
    ]
    for name, data in report["sensibilidad"].items():
        for threat, summary in data["por_amenaza"].items():
            transitions = summary["matriz_transicion_nivel"]
            up = sum(transitions[old][new] for i, old in enumerate(LEVELS) for new in LEVELS[i + 1:])
            down = sum(transitions[old][new] for i, old in enumerate(LEVELS) for new in LEVELS[:i])
            median = summary["cambios_de_puntaje"]["mediana"]
            formatted = "—" if median is None else f"{median:+.3f}"
            lines.append(f"| {name} | {threat} | {up} | {down} | {formatted} |")
    social = audit["subgrupos_sociales"]
    lines += [
        "", "## Revisión conceptual", "",
        f"- La exposición residencial vale 0,125 con una persona y 0,25 con dos. "
        f"En el lote, {total['exposicion_hasta_un_cuarto']} pares tienen exposición hasta 0,25 y "
        f"{total['exposicion_saturada']} saturan. La rampa prioriza volumen de exposición y reduce "
        "el índice de hogares pequeños aun con alta fragilidad. Conviene revisar ese efecto por separado "
        "en decisiones que protejan a personas con necesidades críticas.",
        "- La exposición comercial crece hasta 120 m² con el área como aproximación de activos. "
        "Omite ocupación diurna, visitantes y valor de reposición. El uso mixto puede alcanzar "
        "exposición alta por cualquiera de las dos rampas. Comparar usos supone una escala común "
        "por decisión metodológica, sin equivalencia empírica entre personas y activos.",
        f"- En {social['inmuebles_con_varios_subgrupos']} de {social['inmuebles_con_poblacion_positiva']} "
        "inmuebles con población positiva coexisten varios subgrupos. El máximo es una cota inferior "
        "para la proporción de personas en su unión. Dos hogares con igual máximo pueden diferir "
        "en subgrupos coexistentes. Los conteos marginales del lote permiten cotas, pero carecen "
        "de intersecciones para reconstruir la unión.",
        "- El motor usa un nivel por par. Si la cartografía incorporó distancias o pendiente, "
        "el modificador podría volver a ponderar evidencia correlacionada. Su peso del 20 % acota "
        "el efecto. La variante del 5 % mide sensibilidad y la verificación de fuentes queda pendiente.",
        "- La coincidencia con la zona declarada puede cambiar el nivel usado sin cambiar la adscripción. "
        "Ante discrepancia se mantiene nivel declarado como respaldo, y las coincidencias de otra "
        "amenaza admiten pares secundarios. La falta de cartografía de nivel bajo y la incertidumbre "
        "de los cruces justifican mantener inspección independiente y confirmar casos en campo.", "",
        "## Decisión y preparación para PLAN-001 y SIM-001", "",
        "- Mantener v1 como baseline provisional. El resultado sin críticos es consistente con los "
        "productos observados. El diagnóstico muestra que los componentes máximos no necesariamente "
        "coexisten. Las pruebas sintéticas comprueban que v1 puede cruzar 75 con las tres estrategias.",
        "- PLAN-001 puede usar el ranking y el nivel alto para priorización preliminar, junto con una "
        "cola independiente de inspección. Una meta de reducción porcentual de críticos parte de "
        "denominador cero en este lote. Cualquier meta alternativa requiere una decisión explícita.",
        "- SIM-001 puede copiar características y reevaluar con el mismo snapshot, comparar el nivel "
        "por par y deduplicar por inmueble antes de sumar población. El motor admite cero confirmado "
        "de residentes o área según el uso. Para reubicación, el simulador requiere modelar la reducción "
        "de exposición en origen y la condición del destino conservando la identidad de beneficiarios.",
        "- Las transiciones describen cambios del índice ante supuestos. Estimar impactos evitados "
        "requiere evidencia externa sobre eficacia, ocupación y exposición.",
        "- Esta revisión amplía los informes; la configuración principal y el cálculo del índice "
        "conservan el comportamiento previo.", "",
    ]
    return "\n".join(lines)
