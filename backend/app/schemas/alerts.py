"""Esquemas Pydantic estrictos para BAQ Citizen y BAQ Alerts (CITIZEN-001 + ALERT-001)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

DRILL_LABEL = "SIMULACRO — BAQ Fusion. No corresponde a una emergencia real."

AlertLevel = Literal["informativa", "preventiva", "alerta"]

AllowedLocality = Literal[
    "Todas",
    "Riomar",
    "Norte-Centro Histórico",
    "Suroriente",
    "Suroccidente",
    "Metropolitana",
]

CitizenLocality = Literal[
    "Riomar",
    "Norte-Centro Histórico",
    "Suroriente",
    "Suroccidente",
    "Metropolitana",
]


class SourceContextInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    origen: Literal["manual", "monitor"] = "manual"
    zona: str | None = Field(default=None, max_length=64)
    estacion: str | None = Field(default=None, max_length=64)
    fecha_historica: str | None = Field(default=None, max_length=64)
    precipitacion_mm_h: float | None = None
    umbral_mm_h: float | None = None
    es_reproduccion_sintetica: bool = False


class CreateAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=4, max_length=120)
    message: str = Field(min_length=10, max_length=600)
    level: AlertLevel = "preventiva"
    locality: AllowedLocality = "Todas"
    zone_id: str | None = Field(default=None, max_length=64)
    recipient_ids: list[str] = Field(default_factory=list, max_length=50)
    confirmar_envio: bool = False
    source_context: SourceContextInput = Field(default_factory=SourceContextInput)

    @field_validator("title", "message")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El texto no puede estar vacío.")
        return cleaned


class SendAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    confirmar_envio: bool
    recipient_ids: list[str] = Field(default_factory=list, max_length=50)


class UpdateCitizenPreferencesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locality: CitizenLocality | None = None
    zone_id: str | None = Field(default=None, max_length=64)
    clear_zone: bool = False
    consent_enabled: bool | None = None
