from csv import writer
from datetime import datetime, timezone
from io import StringIO
from uuid import uuid4

from .. import territory
from . import evidence, scenarios, sections, source, templates
from .models import CSVInput, NOTICE, PDFInput
from .sections import THREATS

MAX_FILE_BYTES = 12 * 1024 * 1024

BUILD = {
    "diagnostico": sections.diagnosis,
    "prevencion": sections.prevention,
    "inmueble": sections.property_sheet,
    "simulacion": scenarios.simulation,
    "optimizacion": scenarios.optimized,
}

PURPOSE = {
    "diagnostico": "Evaluación territorial y prioridades de inspección",
    "prevencion": "Alternativas de prevención y cobertura potencial",
    "inmueble": "Evaluación individual para revisión operativa",
    "simulacion": "Escenario hipotético de intervención",
    "optimizacion": "Cartera hipotética bajo restricciones presupuestarias",
    "evidencia": "Evaluación experimental y validación temporal de ML-001",
}


def check_request(data, body):
    snapshot = body.escenario.snapshot if body.tipo == "simulacion" else body.snapshot
    source.check_snapshot(data, snapshot)


def generate(data, body: PDFInput, settings) -> tuple[str, bytes]:
    check_request(data, body)
    report_id = f"BAQ-{uuid4().hex}"
    content = evidence.evidence(data, settings) if body.tipo == "evidencia" else BUILD[body.tipo](data, body)
    if body.tipo == "prevencion":
        scope = f"{body.id_zona} · {THREATS[body.amenaza]}"
    elif body.tipo == "inmueble":
        scope = f"Inmueble {body.id_inmueble}"
    else:
        scope = PURPOSE[body.tipo]
    payload = templates.render_pdf(source.TITLES[body.tipo], scope, report_id, datetime.now(timezone.utc),
                                   data.provider.snapshot, data.meta["fecha_corte"], content)
    return f"{report_id}-{body.tipo}.pdf", payload


def safe_cell(value: object) -> object:
    if not isinstance(value, str):
        return value
    # Preserve numbers as numbers while neutralizing text interpreted as Excel formulas.
    if value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")):
        return "'" + value
    return value


def csv_bytes(headers, rows, snapshot: str, cutoff: str) -> bytes:
    buffer = StringIO(newline="")
    output = writer(buffer, delimiter=";")
    output.writerow((*headers, "snapshot", "fecha_corte", "aviso"))
    for row in rows:
        output.writerow((*map(safe_cell, row), snapshot, cutoff, NOTICE))
    return buffer.getvalue().encode("utf-8-sig")


def export(data, body: CSVInput) -> tuple[str, bytes]:
    check_request(data, body)
    if body.tipo == "ranking":
        ranked = territory.ranking(data, source.filters(data, body), body.nivel, body.estado_evaluacion)
        source.check_size(ranked)
        columns = ("id_inmueble", "puntaje", "nivel", "posicion", "id_zona", "tipo_amenaza", "estado_evaluacion")
        rows = [
            (row["id_inmueble"], row["puntaje"], row["nivel"], entry["posicion"],
             data.provider.properties[row["id_inmueble"]]["id_zona"], row["tipo_amenaza"], row["estado_evaluacion"])
            for entry in ranked for row in (entry["evaluacion"],)
        ]
    elif body.tipo == "prevencion":
        _, measures = source.plan_rows(data, body.id_zona, body.amenaza)
        columns, rows = sections.PLAN_COLUMNS, sections.measure_rows(measures)
    elif body.tipo == "simulacion":
        _, comparisons = scenarios.run_simulation(data, body)
        columns, rows = scenarios.SIM_COLUMNS, scenarios.simulation_rows(comparisons)
    else:
        result = scenarios.run_optimization(data, body)
        rows = scenarios.optimization_rows(body, result)
        source.check_size(rows)
        columns = scenarios.OPT_COLUMNS
    payload = csv_bytes(columns, rows, data.provider.snapshot, data.meta["fecha_corte"])
    return f"BAQ-{uuid4().hex}-{body.tipo}.csv", payload
