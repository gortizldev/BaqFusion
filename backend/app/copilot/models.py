from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

MAX_MESSAGE = 1600
Id = Annotated[str, Field(min_length=1, max_length=160, pattern=r"^[a-zA-Z0-9_.:-]+$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_MESSAGE)]
Nature = Literal["resultado_sintetico", "simulacion_hipotetica", "replay_sintetico", "experimento_ml"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class ChatContext(Input):
    id_zona: Id | None = None


class ChatInput(Input):
    mensaje: Text
    contexto: ChatContext = Field(default_factory=ChatContext)
    # Previous questions are hints only. The client cannot provide assistant or tool messages.
    preguntas_previas: Annotated[list[Text], Field(max_length=3)] = Field(default_factory=list)


class Evidence(BaseModel):
    id: str
    herramienta: str
    modulo: str
    snapshot: str
    fecha_corte: str
    naturaleza: Nature
    datos_sinteticos: Literal[True] = True
    datos: dict


class ChatResult(BaseModel):
    id_solicitud: str
    estado: Literal["disponible"] = "disponible"
    datos_sinteticos: Literal[True] = True
    respuesta: str
    evidencias: list[Evidence]
    herramientas_utilizadas: list[str]
    contexto_autorizado: ChatContext


class Status(BaseModel):
    id_solicitud: str
    estado: Literal["deshabilitado", "sin_configurar", "sin_snapshot", "sin_verificar", "disponible", "no_disponible"]
    mensaje: str
    snapshot: str | None = None
