"""Esquemas Pydantic estrictos para el módulo BAQ Field (FIELD-001)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


VisitStatus = Literal[
    "pendiente",
    "programada",
    "realizada",
    "pendiente_revision",
    "revisada",
    "cancelada",
]

InspectionPriority = Literal["urgente", "alta", "media", "baja"]

ObservationFieldName = Literal[
    "estado_fisico_observado",
    "material_predominante",
    "estado_estructural",
    "tiene_alcantarillado",
    "tiene_muro_contencion",
    "senales_amenaza",
]

SPECIAL_OBSERVATION_VALUES = {"no_observado", "no_aplica", "desconocido"}

ALLOWED_OBSERVATION_VALUES: dict[ObservationFieldName, set[str]] = {
    "estado_fisico_observado": {
        "consolidado",
        "deterioro_moderado",
        "deterioro_severo",
        "obra_en_curso",
        *SPECIAL_OBSERVATION_VALUES,
    },
    "material_predominante": {
        "Bloque/concreto",
        "Mixto",
        "Madera",
        "Bahareque",
        "Materiales recuperados",
        *SPECIAL_OBSERVATION_VALUES,
    },
    "estado_estructural": {
        "Bueno",
        "Regular",
        "Malo",
        *SPECIAL_OBSERVATION_VALUES,
    },
    "tiene_alcantarillado": {
        "si",
        "no",
        *SPECIAL_OBSERVATION_VALUES,
    },
    "tiene_muro_contencion": {
        "si_buen_estado",
        "si_con_deterioro",
        "no",
        *SPECIAL_OBSERVATION_VALUES,
    },
    "senales_amenaza": {
        "sin_senales_visibles",
        "encharcamiento_o_socavacion",
        "grietas_o_inestabilidad_talud",
        "cobertura_seca_o_quema_cercana",
        *SPECIAL_OBSERVATION_VALUES,
    },
}

HazardSignalCode = Literal[
    "socavacion_o_encharcamiento",
    "grietas_terreno_o_talud",
    "humedad_o_filtracion",
    "combustible_vegetal_cercano",
    "sin_senales_visibles",
    "no_observado",
]


def _validate_iso_datetime_or_date(raw: str) -> str:
    text = raw.strip()
    if not text:
        raise ValueError("La fecha es obligatoria.")
    try:
        if len(text) == 10:
            date.fromisoformat(text)
        else:
            datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("Usa formato ISO 8601 válido (AAAA-MM-DD o fecha/hora ISO).") from exc
    return text


class CreateFieldVisitRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    property_id: str = Field(min_length=3, max_length=64)
    scheduled_at: str = Field(min_length=10, max_length=40)
    objective: str = Field(default="", max_length=400)
    planning_notes: str = Field(default="", max_length=800)

    @field_validator("property_id")
    @classmethod
    def clean_property_id(cls, value: str) -> str:
        return value.strip()

    @field_validator("scheduled_at")
    @classmethod
    def check_scheduled_at(cls, value: str) -> str:
        return _validate_iso_datetime_or_date(value)


class UpdateFieldVisitRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: VisitStatus | None = None
    scheduled_at: str | None = Field(default=None, min_length=10, max_length=40)
    objective: str | None = Field(default=None, max_length=400)
    planning_notes: str | None = Field(default=None, max_length=800)
    reason: str = Field(default="", max_length=400)

    @field_validator("scheduled_at")
    @classmethod
    def check_scheduled_at(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_iso_datetime_or_date(value)


class ObservationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field_name: ObservationFieldName
    observed_value: str = Field(min_length=1, max_length=120)
    observation: str = Field(default="", max_length=600)

    @field_validator("observed_value")
    @classmethod
    def check_observed_value(cls, value: str, info) -> str:
        field_name = info.data.get("field_name")
        cleaned = value.strip()
        if field_name and cleaned not in ALLOWED_OBSERVATION_VALUES[field_name]:
            raise ValueError(f"Valor observado no permitido para {field_name}.")
        return cleaned


class AddObservationsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    observations: list[ObservationInput] = Field(min_length=1, max_length=12)
    reason: str = Field(default="", max_length=400)


class FinalizeFieldVisitRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visited_at: str = Field(min_length=10, max_length=40)
    observations: list[ObservationInput] = Field(default_factory=list, max_length=12)
    hazard_signals: list[HazardSignalCode] = Field(default_factory=list, max_length=6)
    technical_notes: str = Field(default="", max_length=1500)
    recommendations: str = Field(default="", max_length=1200)
    needs_specialist_review: bool = False

    @field_validator("visited_at")
    @classmethod
    def check_visited_at(cls, value: str) -> str:
        return _validate_iso_datetime_or_date(value)
