"""Proyecciones documentales. Los PDF y CSV reciben únicamente campos permitidos."""

from collections import Counter
from dataclasses import dataclass
from typing import Sequence

from intelligence.prevention_planner.costing import summarize
from intelligence.prevention_planner.coverage import population
from intelligence.risk_engine.configuration import LEVELS

from .. import territory
from . import source

THREATS = {
    "inundacion": "Inundación por desbordamiento",
    "deslizamiento": "Deslizamiento",
    "incendio_forestal": "Incendio de cobertura vegetal",
}
COMPONENTS = {
    "amenaza": "Amenaza", "vulnerabilidad_fisica": "Vulnerabilidad física",
    "vulnerabilidad_social": "Vulnerabilidad social", "vulnerabilidad": "Vulnerabilidad combinada",
    "exposicion": "Exposición",
}
LEVEL_LABELS = {"bajo": "Bajo", "moderado": "Moderado", "alto": "Alto", "critico": "Crítico",
                "no_evaluable": "No evaluable", "pendiente": "Pendiente"}


@dataclass(frozen=True)
class Section:
    title: str
    paragraphs: tuple[str, ...] = ()
    headers: tuple[str, ...] = ()
    rows: Sequence[Sequence[object]] = ()
    widths: tuple[float, ...] = ()
    bars: tuple[tuple[str, int], ...] = ()


def display(value) -> str:
    if value is None:
        return "Sin dato"
    if isinstance(value, float):
        return f"{value:.4f}".rstrip("0").rstrip(".")
    return str(value)


def cop(value: int | None) -> str | None:
    return f"{value:,}".replace(",", ".") if value is not None else None


def readable(value: str) -> str:
    return value.replace("_", " ").capitalize()


def joined(values) -> str:
    if isinstance(values, str):
        return values or "—"
    return "; ".join(values) or "—"


def metrics(title, rows, paragraphs=()):
    return Section(title, paragraphs, ("Indicador", "Valor"), rows, (0.72, 0.28))


def diagnosis(data, body):
    filters = source.filters(data, body)
    ranked = territory.ranking(data, filters)
    source.check_size(ranked)
    totals = territory.summary(data, ranked)
    rows = [entry["evaluacion"] for entry in ranked]
    identifiers = {row["id_inmueble"] for row in rows}
    evaluated = {row["id_inmueble"] for row in rows if row["puntaje"] is not None}
    not_evaluable = {row["id_inmueble"] for row in rows if row["estado_evaluacion"] == "no_evaluable"}
    households = [data.provider.people[key]["num_hogares"] for key in identifiers]
    known_population = population(identifiers, data.provider.people)
    states = totals["evaluaciones_por_nivel"]
    threats = Counter(row["tipo_amenaza"] for row in rows)
    zones = territory.indicators(data, filters, public=False, ranked=ranked)
    ordered_zones = sorted(zones, key=lambda row: (-row["inmuebles_por_estado"]["critico"],
                                                   -row["inmuebles_por_estado"]["alto"],
                                                   row["id_zona"], row["tipo_amenaza"]))
    configs = data.twin.evaluator.configurations
    scope = " · ".join(filter(None, (body.id_zona, body.localidad, body.barrio,
                                      THREATS.get(body.amenaza)))) or "Todo el snapshot"
    sections = [
        metrics("Resumen ejecutivo", [
            ("Inmuebles en el alcance", len(identifiers)),
            ("Inmuebles con al menos una evaluación calculada", len(evaluated)),
            ("Inmuebles con algún par no evaluable", len(not_evaluable)),
            ("Inmuebles sin evaluación calculada", len(identifiers - evaluated)),
            ("Evaluaciones calculadas · pares inmueble–amenaza", totals["evaluaciones_calculadas"]),
            ("Evaluaciones no evaluables · pares", totals["evaluaciones_no_evaluables"]),
            ("Hogares con registro conocido", sum(value for value in households if value is not None)),
            ("Inmuebles con cantidad de hogares desconocida", households.count(None)),
            ("Población total", known_population["personas"]),
            ("Personas registradas con dato conocido", known_population["personas_conocidas"]),
            ("Inmuebles con población desconocida", known_population["inmuebles_con_poblacion_desconocida"]),
        ], (f"Alcance: {scope}.", "Sin coincidencias para estos filtros." if not rows else
            "Una propiedad puede estar expuesta a varias amenazas. Los totales sociales se cuentan una vez por inmueble.")),
        Section("Distribución por nivel de riesgo",
                ("Cada barra representa pares evaluados de inmueble y amenaza.",),
                bars=tuple((LEVEL_LABELS[level], states[level]) for level in LEVELS)),
        metrics("Prioridad de inspección",
                [(readable(key), value) for key, value in totals["prioridades_inspeccion"].items()],
                ("La prioridad de inspección se determina a partir de la calidad y vigencia de los datos.",)),
        metrics("Amenazas predominantes", [(THREATS[key], value)
                for key, value in sorted(threats.items(), key=lambda item: (-item[1], item[0]))],
                ("Frecuencia de pares por amenaza en el alcance, incluida evidencia incompleta.",)),
        Section("Zonas prioritarias", ("Orden por número de pares críticos y luego altos en cada zona y amenaza.",),
                ("Zona", "Amenaza", "Críticos", "Altos", "Inmuebles", "Personas"),
                [(row["id_zona"], THREATS[row["tipo_amenaza"]], row["inmuebles_por_estado"]["critico"],
                  row["inmuebles_por_estado"]["alto"], row["inmuebles"], row["personas"]) for row in ordered_zones],
                (0.12, 0.34, 0.12, 0.10, 0.16, 0.16)),
        Section("Metodología de riesgo", (
            "RISK-001 calcula un índice de priorización de 0 a 100 como el producto de la amenaza, "
            "la vulnerabilidad ponderada y la exposición normalizadas, multiplicado por 100.",
            "Los umbrales son los límites inferiores de los niveles moderado, alto y crítico respectivamente.",
        ), ("Amenaza", "Configuración", "Umbrales"),
                [(THREATS[key], config.version, " / ".join(map(str, config.thresholds)))
                 for key, config in configs.items() if key in threats], (0.55, 0.20, 0.25)),
        Section("Limitaciones de los datos", (
            "El índice ordena prioridades y sus componentes describen contribuciones matemáticas. "
            "Las evaluaciones sin evidencia suficiente se mantienen separadas.",
            "La adscripción territorial es la declarada en el lote. Verifica en campo las discrepancias geográficas, "
            "la condición de los inmuebles y los registros de población desconocidos.",
        )),
    ]
    return sections


def measure_rows(measures):
    for plan, row, projection in measures:
        yield (plan, row["orden"], row["id_intervencion"], row["id_zona"], row["tipo_amenaza"],
               row["id_medida"], projection["descripcion"], row["justificacion"], row["estado"],
               len(row["inmuebles_objetivo"]), projection["personas_cubiertas"],
               row["costo"]["estado"], row["costo"]["costo_estimado_cop"],
               joined(row["restricciones"]), joined(row["dependencias"]),
               joined(projection["incompatible_con"]))


PLAN_COLUMNS = ("id_plan", "orden", "id_intervencion", "id_zona", "tipo_amenaza", "id_medida",
                "descripcion", "justificacion", "estado", "inmuebles_cubiertos", "personas_cubiertas",
                "estado_costo", "costo_estimado_cop", "restricciones", "dependencias", "incompatible_con")


def prevention(data, body):
    plans, measures = source.plan_rows(data, body.id_zona, body.amenaza)
    coverage = population((key for _, row, _ in measures for key in row["inmuebles_objetivo"]),
                          data.provider.people)
    costs = summarize(row for _, row, _ in measures)
    zone = data.provider.zones[body.id_zona]
    table = []
    for _, row, dto in measures:
        name = data.twin.verified_plan["catalog"][row["id_medida"]]["nombre"]
        notes = [name, row["id_intervencion"], row["justificacion"]]
        for label, field in (("Restricciones", "restricciones"), ("Dependencias", "dependencias"),
                             ("Tipos incompatibles", "incompatible_con")):
            if row[field]:
                notes.append(f"{label}: {joined(readable(value) for value in row[field])}")
        if row["revision_profesional"]:
            notes.append("Revisión profesional requerida.")
        cost = row["costo"]
        table.append((row["orden"], "\n".join(notes), readable(row["estado"]),
                      len(row["inmuebles_objetivo"]), dto["personas_cubiertas"],
                      cop(cost["costo_estimado_cop"]) if cost["estado"] == "conocido" else readable(cost["estado"])))
    return [
        metrics("Alcance y cobertura potencial", [
            ("Alternativas candidatas", len(measures)),
            ("Inmuebles únicos cubiertos", coverage["inmuebles"]),
            ("Personas cubiertas", coverage["personas"]),
            ("Personas cubiertas con dato conocido", coverage["personas_conocidas"]),
            ("Inmuebles con población desconocida", coverage["inmuebles_con_poblacion_desconocida"]),
            ("Subtotal de referencias conocidas (COP)", cop(costs["subtotal_conocido_cop"])),
            ("Líneas con costo pendiente", costs["lineas_pendientes"]),
        ], (f"{zone['nombre_zona']} ({body.id_zona}) · {THREATS[body.amenaza]}.",
            "Catálogo de alternativas condicionadas. Requiere selección compatible, validación técnica "
            "y aprobación de un presupuesto antes de la ejecución.",
            *(f"{plan['id_plan']} · prioridad territorial {plan['orden']}." for plan in plans))),
        Section("Medidas recomendadas en orden PLAN-001",
                ("La cobertura por medida puede superponerse. El subtotal deduplica referencias físicas y "
                 "excluye costos pendientes. Puede contener alternativas incompatibles.",),
                ("Orden", "Medida, justificación y condiciones", "Estado", "Inm.", "Pers.", "Costo COP"),
                table, (0.085, 0.475, 0.12, 0.065, 0.085, 0.17)),
        Section("Indicadores de seguimiento", (
            "Registrar las inspecciones verificadas, las validaciones de dependencias y el número de medidas "
            "que pasan de propuestas a ejecutadas.",
            "Actualizar la cobertura de inmuebles y personas únicas y contrastar los costos verificados con "
            "los costos pendientes. Las cifras de cobertura corresponden a alternativas del snapshot.",
        )),
        Section("Restricciones del plan",
                tuple(note for plan in plans for note in
                      data.twin.verified_plan["plans"][plan["id_plan"]]["restricciones"])),
    ]


def property_sheet(data, body):
    zone, rows, candidates = source.property_rows(data, body.id_inmueble, body.amenaza)
    quality = territory.quality_dto(data.provider.quality[body.id_inmueble])
    sections = [metrics("Identificación operativa y calidad de los datos", [
        ("Identificador", body.id_inmueble), ("Zona declarada", zone),
        ("Prioridad de inspección", readable(quality["prioridad_inspeccion"]) if quality["prioridad_inspeccion"] else None),
        ("Inspección", readable(quality["estado_inspeccion"])),
        ("Evidencia estructural", readable(quality["estado_estructural_datos"])),
        ("Evidencia social", readable(quality["estado_social"])),
        ("Cruce geoespacial", readable(quality["estado_geoespacial"])),
        ("Coordenadas · estado", readable(quality["estado_coordenadas"])),
        ("Vigencia temporal", readable(quality["estado_temporal"])),
    ], (f"Motivos registrados: {joined(readable(reason) for reason in quality['motivos'])}.",))]
    for evaluation in rows:
        level = evaluation["nivel"] or evaluation["estado_evaluacion"]
        sections.extend([
            metrics(THREATS[evaluation["tipo_amenaza"]], [
                ("Nivel de riesgo", LEVEL_LABELS[level]), ("Puntaje (0–100)", evaluation["puntaje"]),
                *[(COMPONENTS[key], value) for key, value in evaluation["componentes"].items()],
            ], (f"RISK-001 · modelo {evaluation['version_modelo']} · configuración {evaluation['version_configuracion']}.",
                evaluation["motivo_evaluacion"] or "Componentes normalizados en escala de 0 a 1.")),
            Section("BAQ Explain", (
                "El puntaje combina el componente de amenaza, la vulnerabilidad ponderada y la exposición. "
                "Los factores muestran el aporte matemático dentro de su componente.",
            ), ("Factor", "Componente", "Evidencia", "Normalizado", "Peso"),
                [(readable(factor["codigo"]), COMPONENTS.get(factor["componente"], readable(factor["componente"])),
                  readable(factor["estado"]), factor["valor_normalizado"], factor["peso"])
                 for factor in evaluation["factores"]], (0.23, 0.24, 0.21, 0.18, 0.14)),
        ])
    sections.append(Section("Recomendaciones disponibles",
                            ("Alternativas PLAN-001 aplicables al inmueble, sujetas a verificación de campo.",)
                            if candidates else ("Sin alternativas PLAN-001 vinculadas a este inmueble en el alcance.",),
                            ("Orden", "Amenaza", "Medida", "Estado"),
                            [(row["orden"], THREATS[row["tipo_amenaza"]],
                              data.twin.verified_plan["catalog"][row["id_medida"]]["nombre"], readable(row["estado"]))
                             for row in candidates], (0.11, 0.30, 0.36, 0.23)))
    return sections
