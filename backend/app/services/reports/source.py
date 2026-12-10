from collections import defaultdict

from intelligence.optimizer import VERSION as OPT_VERSION

from ...repositories.snapshot import Snapshot
from .. import territory
from .access import GENERATE, ReportAccess
from .models import NOTICE, CatalogEntry, TerritorialInput

CATALOG = (
    CatalogEntry(tipo="diagnostico", titulo="Diagnóstico territorial", exportacion="ranking",
                 descripcion="Panorama del riesgo y prioridades de inspección por territorio.",
                 contenido=["Población e inmuebles evaluados", "Distribución del riesgo", "Zonas prioritarias",
                            "Metodología y calidad de los datos"]),
    CatalogEntry(tipo="prevencion", titulo="Plan de prevención", exportacion="prevencion",
                 descripcion="Medidas recomendadas y costos de referencia para una zona y amenaza.",
                 contenido=["Alternativas en orden de prioridad", "Cobertura potencial",
                            "Costos, restricciones y dependencias", "Indicadores de seguimiento"]),
    CatalogEntry(tipo="inmueble", titulo="Ficha técnica de inmueble", exportacion=None,
                 descripcion="Evaluación explicable para preparar una inspección de campo.",
                 contenido=["Amenazas, niveles y componentes", "Calidad y prioridad de inspección",
                            "BAQ Explain y recomendaciones"]),
    CatalogEntry(tipo="simulacion", titulo="Informe de simulación", exportacion="simulacion",
                 descripcion="Comparación hipotética del riesgo antes y después de las medidas.",
                 contenido=["Escenario base y perfil", "Medidas y supuestos",
                            "Cambios de nivel y puntaje", "Cobertura y costos"]),
    CatalogEntry(tipo="optimizacion", titulo="Informe de optimización", exportacion="optimizacion",
                 descripcion="Cartera de medidas para un presupuesto y objetivo definidos.",
                 contenido=["Presupuesto y medidas seleccionadas", "Cobertura", "Comparación con la selección voraz",
                            "Restricciones y costos excluidos"]),
    CatalogEntry(tipo="evidencia", titulo="Evidencia de Intelligence", exportacion=None,
                 descripcion="Resultados experimentales de ML-001 y su validación temporal.",
                 contenido=["Modelos y mediana de referencia", "MAE y RMSE", "Validación temporal",
                            "Limitaciones para el uso operativo"]),
)

TITLES = {entry.tipo: entry.titulo for entry in CATALOG}


class InvalidReport(ValueError):
    pass


class MissingReport(LookupError):
    pass


class OversizedReport(ValueError):
    pass


MAX_ROWS = 10_000


def check_size(rows) -> None:
    if len(rows) > MAX_ROWS:
        raise OversizedReport


def check_snapshot(data: Snapshot, snapshot: str) -> None:
    if snapshot != data.provider.snapshot:
        raise InvalidReport("El snapshot seleccionado cambió. Recarga el catálogo y vuelve a seleccionar el alcance.")


def catalog(data: Snapshot, access: ReportAccess) -> dict:
    entries = [entry.model_copy(update={"exportacion": None}) if
               entry.exportacion and not access.allows_data(entry.exportacion) else entry
               for entry in CATALOG if access.allows_data(entry.tipo)]
    zones = []
    if any(entry.tipo != "evidencia" for entry in entries):
        threats = defaultdict(set)
        for identifier, threat in data.twin.baseline:
            threats[data.provider.properties[identifier]["id_zona"]].add(threat)
        plans = {row["id_zona"]: row["id_plan"] for row in data.twin.verified_plan["plans"].values()}
        zones = [dict(id_zona=identifier, nombre=row["nombre_zona"], localidad=row["localidad"],
                      amenazas=sorted(threats[identifier] | {row["tipo_amenaza"]}),
                      id_plan=plans.get(identifier) if "plans:read" in access.permissions else None)
                 for identifier, row in sorted(data.provider.zones.items())
                 if access.zones is None or identifier in access.zones]
    return dict(snapshot=data.provider.snapshot, fecha_corte=data.meta["fecha_corte"], aviso=NOTICE,
                informes=entries, zonas=zones, version_optimizacion=OPT_VERSION if
                access.allows_data("optimizacion") else None, puede_generar=GENERATE in access.permissions)


def filters(data: Snapshot, body: TerritorialInput) -> territory.Filters:
    if body.id_zona and body.id_zona not in data.provider.zones:
        raise MissingReport
    return territory.Filters((body.amenaza,) if body.amenaza else (), body.id_zona,
                             body.localidad, body.barrio)


def plan_rows(data: Snapshot, zone: str, threat: str):
    if zone not in data.provider.zones:
        raise MissingReport
    plans = territory.plans(data, territory.Filters((threat,), zone), 1, 100, details=True)["items"]
    candidates = data.twin.verified_plan["candidates"]
    measures = [(plan["id_plan"], candidates[row["id_intervencion"]], row)
                for plan in plans for row in plan["intervenciones"]]
    check_size(measures)
    return plans, sorted(measures, key=lambda item: item[1]["orden"])


def property_rows(data: Snapshot, identifier: str, threat: str | None):
    prop = data.provider.properties.get(identifier)
    if prop is None:
        raise MissingReport
    rows = [data.twin.baseline[identifier, code]
            for code in data.twin.threats_by_property.get(identifier, ()) if threat in (None, code)]
    if threat and not rows:
        raise InvalidReport("La amenaza seleccionada no tiene una evaluación para este inmueble.")
    candidates = [row for row in data.twin.verified_plan["candidates"].values()
                  if identifier in row["inmuebles_objetivo"] and threat in (None, row["tipo_amenaza"])]
    check_size(candidates)
    return prop["id_zona"], rows, sorted(candidates, key=lambda row: row["orden"])
