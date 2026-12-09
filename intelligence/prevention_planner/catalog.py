"""Catálogo versionado y referencias de costo leídas del CSV original."""

import csv
import io
import json
from dataclasses import dataclass

from intelligence.risk_engine.registry import default_registry

VERSION = "1.0.0"
CATEGORIES = {"mitigar", "reubicar", "vigilar", "comunicar"}
SCOPES = {"individual", "compartida", "zonal"}
STATUSES = {"aplicable", "requiere_revision_tecnica", "pendiente_informacion"}
FIELDS = {
    "nivel_amenaza", "estado_estructural", "material_predominante", "uso",
    "tiene_alcantarillado", "tiene_muro_contencion", "distancia_cauce_m",
    "pendiente_terreno_pct", "distancia_vegetacion_m", "exposicion", "estaciones_zona",
}


@dataclass(frozen=True)
class Reference:
    unidad: str
    costo_unitario_cop: int
    registro: str
    fuente: str = "costos_referencia.csv"


@dataclass(frozen=True)
class Intervention:
    id: str
    nombre: str
    descripcion: str
    categoria: str
    amenazas: tuple[str, ...]
    alcance: str
    condiciones: dict[str, tuple]
    evidencia_requerida: tuple[str, ...]
    informacion_para_ejecucion: tuple[str, ...]
    componente: str | None
    referencia: Reference | None
    revision_profesional: bool
    incompatible_con: tuple[str, ...]
    compatible_con: tuple[str, ...]
    dependencias: tuple[str, ...]
    cola: str
    restricciones: tuple[str, ...]
    estado_validacion: str
    version: str


@dataclass(frozen=True)
class Priorities:
    inspeccion: tuple[str, ...]
    elegibilidad: tuple[str, ...]
    alcance: tuple[str, ...]


def references(body: str) -> dict[str, Reference]:
    reader = csv.DictReader(io.StringIO(body))
    if reader.fieldnames != ["intervencion", "unidad", "costo_referencia_cop"]:
        raise ValueError("Columnas de costos incompatibles.")
    result = {}
    for row in reader:
        name, unit, value = (row[field] for field in reader.fieldnames)
        if not name or name in result or not unit or not value or not value.isascii() or not value.isdecimal():
            raise ValueError("Referencia de costo inválida o duplicada.")
        result[name] = Reference(unit, int(value), name)
    return result


def labels(values: list, allowed: set | None = None) -> tuple:
    if (not isinstance(values, list) or any(not isinstance(v, str) or not v.strip() for v in values)
            or len(values) != len(set(values)) or allowed is not None and not set(values) <= allowed):
        raise ValueError("Lista de configuración inválida.")
    return tuple(values)


def load_catalog(body: str, costs: dict[str, Reference]) -> dict[str, Intervention]:
    data = json.loads(body)
    if data["version"] != VERSION or not data["intervenciones"]:
        raise ValueError("Versión o catálogo incompatible.")
    threats = set(default_registry())
    result = {}
    for row in data["intervenciones"]:
        row = dict(row)
        for field in ("evidencia_requerida", "amenazas", "informacion_para_ejecucion", "compatible_con",
                      "incompatible_con", "dependencias", "restricciones"):
            row[field] = labels(row[field], {"evidencia_requerida": FIELDS, "amenazas": threats}.get(field))
        conditions = row["condiciones"]
        if not isinstance(conditions, dict) or not conditions.keys() <= FIELDS or any(
            not isinstance(values, list) or not values or any(type(v) not in (str, bool, int, float) for v in values)
            for values in conditions.values()
        ):
            raise ValueError("Condiciones de elegibilidad inválidas.")
        row["condiciones"] = {field: tuple(values) for field, values in conditions.items()}
        reference = row["referencia"]
        if reference is not None and reference not in costs:
            raise ValueError(f"Referencia de costo inexistente: {reference}.")
        row["referencia"] = costs.get(reference)
        measure = Intervention(**row)
        if (not all(isinstance(v, str) and v.strip() for v in (measure.id, measure.nombre, measure.descripcion))
                or not all(c.isascii() and (c.isalnum() or c == "_") for c in measure.id)
                or measure.id in result or not measure.amenazas or measure.categoria not in CATEGORIES
                or measure.alcance not in SCOPES or measure.version != VERSION
                or measure.estado_validacion != "candidata" or type(measure.revision_profesional) is not bool
                or measure.cola not in {"preventiva", "inspeccion"}
                or measure.cola == "inspeccion" and (len(measure.amenazas) != 1
                    or measure.alcance != "individual" or measure.referencia is None
                    or measure.referencia.unidad != "visita")
                or measure.componente not in {None, "amenaza", "exposicion", "vulnerabilidad_fisica",
                                               "vulnerabilidad_social"}
                or ((measure.categoria in {"mitigar", "reubicar"} or measure.cola == "inspeccion")
                    and not measure.revision_profesional)):
            raise ValueError(f"Intervención inválida: {measure.id}.")
        result[measure.id] = measure
    for measure in result.values():
        compatible, incompatible = set(measure.compatible_con), set(measure.incompatible_con)
        if (compatible & incompatible or measure.id in compatible | incompatible
                or not (compatible | incompatible) <= result.keys()
                or any(measure.id not in result[key].incompatible_con for key in incompatible)):
            raise ValueError(f"Relaciones de compatibilidad inválidas: {measure.id}.")
    for threat in threats:
        if sum(m.cola == "inspeccion" and threat in m.amenazas for m in result.values()) != 1:
            raise ValueError(f"Se requiere una estrategia de inspección para {threat}.")
    return result


def load_priorities(body: str) -> Priorities:
    data = json.loads(body)
    if data.pop("version") != VERSION:
        raise ValueError("Versión de priorización incompatible.")
    for field, allowed in (
        ("inspeccion", {"urgente", "alta", "media", "baja"}),
        ("elegibilidad", STATUSES), ("alcance", SCOPES),
    ):
        data[field] = labels(data[field], allowed)
        if set(data[field]) != allowed or field == "inspeccion" and data[field][0] != "urgente":
            raise ValueError(f"Orden inválido: {field}.")
    return Priorities(**data)
