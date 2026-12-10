"""Ejecución y proyección de Twin y Optimizer con los límites operativos existentes."""

from contextlib import contextmanager

from intelligence.digital_twin.indicators import compare
from intelligence.prevention_planner.costing import summarize

from .. import optimization, twin
from . import source
from .sections import LEVEL_LABELS, THREATS, Section, cop, joined, metrics, readable


class BusyReport(Exception):
    pass


@contextmanager
def available_slot(slot):
    if not slot.acquire(blocking=False):
        raise BusyReport
    try:
        yield
    finally:
        slot.release()


SIM_COLUMNS = ("id_inmueble", "id_zona", "tipo_amenaza", "estado_antes", "estado_despues",
               "nivel_antes", "nivel_despues", "puntaje_antes", "puntaje_despues",
               "reduccion_absoluta", "reduccion_relativa_pct", "ids_intervencion")
OPT_COLUMNS = ("id_plan", "id_intervencion", "id_zona", "tipo_amenaza", "id_medida",
               "clave_costo", "costo_referencia_cop", "estado_costo")


def run_simulation(data, body):
    request = body.escenario
    # La precondición se aplica también cuando el cliente omite el campo.
    verified = request.model_copy(update={
        "aceptar_validacion_condicionada": request.aceptar_validacion_condicionada,
    })
    with available_slot(twin.simulation_slots):
        try:
            result = twin.simulate(data, verified)
        except ValueError as error:
            raise source.InvalidReport(str(error)) from None
    comparisons = [
        row for row in result["comparisons"]
        if request.id_zona in (None, row["id_zona"]) and row["tipo_amenaza"] in request.amenazas
    ]
    source.check_size(comparisons)
    return result, comparisons


def simulation_rows(rows):
    return ((*[row[key] for key in SIM_COLUMNS[:-1]], "|".join(row["intervenciones"])) for row in rows)


def selected_measures(data, rows):
    return [
        (row["id_intervencion"], data.twin.verified_plan["catalog"][row["id_medida"]]["nombre"],
         THREATS[row["tipo_amenaza"]], cop(row["costo"]["costo_estimado_cop"]))
        for row in rows
    ]


def cost_metrics(costs):
    return [("Subtotal conocido (COP)", cop(costs["subtotal_conocido_cop"])),
            ("Costo total (COP)", cop(costs["costo_total_cop"])),
            ("Líneas de costo pendientes", costs["lineas_pendientes"])]


def simulation(data, body):
    result, rows = run_simulation(data, body)
    scenario = result["metadata"]
    scope = body.escenario
    remaining = {row["id_inmueble_origen"]: row["personas_restantes"] for row in result["movements"]}
    summary = compare(rows, data.provider.people, remaining)
    index = summary["indice"]
    coverage = result["indicators"]["cobertura_potencial"]
    return [
        metrics("Escenario base e impacto hipotético", [
            ("Pares comparables", index["pares_comparables"]),
            ("Índice medio antes (0–100)", index["media_antes"]),
            ("Índice medio después (0–100)", index["media_despues"]),
            ("Reducción media (puntos)", index["reduccion_absoluta"]),
            ("Reducción media relativa (%)", index["reduccion_relativa_pct"]),
            ("Inmuebles que bajan de nivel", summary["inmuebles_bajan"]),
            ("Inmuebles que suben de nivel", summary["inmuebles_suben"]),
            ("Personas en inmuebles que bajan de nivel", summary["personas_bajan"]),
        ], ("Escenario hipotético. La base son las evaluaciones RISK-001 del snapshot activo.",
            f"Zona: {scope.id_zona or 'Todo el territorio'}. Perfil: {readable(scope.perfil)}.",
            "Amenazas: " + joined(THREATS[threat] for threat in scope.amenazas) + ".",
            f"Versión de efectos: {scenario['version_efectos']}. Indicadores del alcance filtrado.")),
        Section("Distribución antes y después", ("Pares inmueble–amenaza del alcance solicitado.",),
                ("Nivel", "Antes", "Después"),
                [(LEVEL_LABELS[level], count, summary["despues"]["pares"][level])
                 for level, count in summary["antes"]["pares"].items()], (0.50, 0.25, 0.25)),
        Section("Medidas seleccionadas", (), ("Identificador", "Medida", "Amenaza", "COP"),
                selected_measures(data, scenario["intervenciones"]), (0.36, 0.26, 0.23, 0.15)),
        metrics("Cobertura y costos de las medidas", [
            ("Inmuebles únicos con cobertura potencial", coverage["inmuebles"]),
            ("Personas cubiertas", coverage["personas"]),
            ("Personas cubiertas con dato conocido", coverage["personas_conocidas"]),
            *cost_metrics(scenario["costos"]),
        ]),
        Section("Supuestos y limitaciones", (
            *result["advertencias"],
            *(f"{readable(code)} · {effect['componente']} · {effect['valor']} {effect['unidad']}. "
              f"{effect['justificacion']}" for code, effect in scenario["supuestos"].items()),
            *(f"Dependencia asumida: {readable(item)}." for item in scenario["dependencias_hipoteticas"]),
            *scenario["restricciones"],
        )),
    ]


def run_optimization(data, body):
    request = body.parametros
    if request.id_plan not in data.twin.verified_plan["plans"]:
        raise source.MissingReport
    with available_slot(optimization.optimizer_slot):
        try:
            return optimization.optimize(data, request, True, zone_comparison=True)
        except ValueError:
            raise source.InvalidReport("El plan, presupuesto o versión de optimización son incompatibles.") from None


def optimization_rows(body, result):
    return [
        (body.parametros.id_plan, row["id_intervencion"], row["id_zona"], row["tipo_amenaza"], row["id_medida"],
         row["clave_costo"], row["costo"]["costo_estimado_cop"], row["costo"]["estado"])
        for row in result["detalle_solver"]["milp"]["cartera"]
    ]


def optimized(data, body):
    result = run_optimization(data, body)
    detail = result["detalle_solver"]
    actual = detail["milp"]["indicadores"]
    baseline = detail["voraz"]["indicadores"]
    actual_zone = result["comparacion_zonal"]["milp"]
    baseline_zone = result["comparacion_zonal"]["voraz"]
    coverage = actual["cobertura_seleccionada"]
    plan = data.twin.verified_plan["plans"][body.parametros.id_plan]
    known = summarize(plan["intervenciones"])
    return [
        metrics("Presupuesto y cobertura de la cartera", [
            ("Presupuesto configurado (COP)", cop(body.parametros.presupuesto_cop)),
            ("Presupuesto utilizado (COP)", cop(result["costo_total_cop"])),
            ("Presupuesto restante (COP)", cop(actual["restante_cop"])),
            ("Medidas seleccionadas", actual["seleccionadas"]),
            ("Inmuebles únicos cubiertos", coverage["inmuebles"]),
            ("Personas cubiertas", coverage["personas"]),
            ("Personas cubiertas con dato conocido", coverage["personas_conocidas"]),
        ], (f"Plan {plan['id_plan']} · {plan['id_zona']} · todas las amenazas del plan.",
            f"Objetivo: {readable(body.parametros.objetivo)}.",
            f"Resultado condicional · estado MILP: {readable(actual['estado_solver'])}.")),
        Section("Comparación con el baseline voraz",
                ("Ambas carteras se reevaluaron con Twin. La comparación muestra el alcance zonal del plan.",),
                ("Indicador", "MILP", "Voraz"),
                [
                    ("Costo (COP)", cop(actual["utilizado_cop"]), cop(baseline["utilizado_cop"])),
                    ("Inmuebles que bajan de nivel", actual_zone["inmuebles_bajan"],
                     baseline_zone["inmuebles_bajan"]),
                    ("Personas en inmuebles que bajan de nivel", actual_zone["personas_bajan"],
                     baseline_zone["personas_bajan"]),
                    ("Reducción media del índice (puntos)", actual_zone["indice"]["reduccion_absoluta"],
                     baseline_zone["indice"]["reduccion_absoluta"]),
                ], (0.60, 0.20, 0.20)),
        Section("Medidas seleccionadas", ("Los importes son referencias por medida. El total deduplica costos físicos.",),
                ("Identificador", "Medida", "Amenaza", "COP"),
                selected_measures(data, detail["milp"]["cartera"]), (0.36, 0.26, 0.23, 0.15)),
        Section("Restricciones, costos excluidos y supuestos", (
            "Se aplican el tope presupuestario, las incompatibilidades y las precondiciones del catálogo.",
            f"Referencias de costo pendientes del plan, excluidas del presupuesto: {known['lineas_pendientes']}.",
            *result["supuestos"], *detail["restricciones"],
        )),
    ]
