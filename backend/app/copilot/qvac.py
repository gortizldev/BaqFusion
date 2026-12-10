"""Bounded asynchronous client for the configured QVAC chat endpoint."""
import asyncio
import json
import logging
from collections.abc import Iterator
from dataclasses import dataclass, field
from math import isfinite
from os import environ
import re
from typing import Annotated, Literal
from urllib.parse import urlsplit

import httpx
from pydantic import BaseModel, Field

log = logging.getLogger("uvicorn.error")
MAX_UPSTREAM_BYTES = 65_536
MAX_ERROR_BYTES = 4096
BUSY_MESSAGE = "The server is busy, try again later"
BUSY_BACKOFF_SECONDS = (0.75, 1.5, 3.0)
REMOTE_CODES = frozenset({
    "context_length_exceeded", "max_context_length_exceeded", "model_not_found",
    "tools_not_enabled", "invalid_tools", "invalid_request_error",
    "rate_limit_exceeded", "server_error", "overloaded",
})
MAX_CALLS_PER_RESPONSE = 3
DEFAULT_GENERATION_TOKENS = 2048
MAX_GENERATION_TOKENS = 4096


@dataclass(frozen=True)
class QvacConfig:
    enabled: bool = False
    base_url: str = ""
    token: str = field(default="", repr=False)
    model: str = ""
    timeout: float = 45
    generation_tokens: int = DEFAULT_GENERATION_TOKENS

    @classmethod
    def from_env(cls):
        try:
            timeout = float(environ.get("QVAC_TIMEOUT_SECONDS", "45"))
        except ValueError:
            timeout = 0
        try:
            generation_tokens = int(environ.get("QVAC_MAX_GENERATION_TOKENS", str(DEFAULT_GENERATION_TOKENS)))
        except ValueError:
            generation_tokens = 0
        return cls(
            environ.get("QVAC_ENABLED", "").strip().lower() in {"true", "1"},
            environ.get("QVAC_BASE_URL", "").strip(),
            environ.get("QVAC_API_TOKEN", "").strip(),
            environ.get("QVAC_MODEL", "").strip(),
            timeout,
            generation_tokens,
        )

    @property
    def endpoint(self) -> str | None:
        try:
            parts = urlsplit(self.base_url)
            port = parts.port
        except ValueError:
            return None
        local = parts.hostname in {"localhost", "127.0.0.1", "::1"}
        if (not parts.hostname or parts.username is not None or parts.password is not None
                or parts.query or parts.fragment or port == 0
                or any(char.isspace() or char == "\\" for char in self.base_url)
                or (parts.scheme != "https" and not (parts.scheme == "http" and local))):
            return None
        base = self.base_url.rstrip("/")
        if parts.path.rstrip("/").endswith("/chat/completions"):
            return base
        return base + ("/chat/completions" if parts.path.strip("/") else "/v1/chat/completions")

    @property
    def problem(self) -> str | None:
        if not self.enabled:
            return "QVAC está deshabilitado en el servidor."
        if not self.endpoint or not self.model or len(self.model) > 200:
            return "Configura la URL autorizada y el alias del modelo QVAC."
        if urlsplit(self.endpoint).hostname not in {"localhost", "127.0.0.1", "::1"} and not self.token:
            return "Falta configurar la credencial del servidor QVAC."
        if self.token and not re.fullmatch(r"[!-~]{1,4096}", self.token):
            return "La credencial QVAC tiene un formato inválido."
        if not isfinite(self.timeout) or not 1 <= self.timeout <= 180:
            return "Configura un plazo QVAC de 1 a 180 segundos."
        if not 256 <= self.generation_tokens <= MAX_GENERATION_TOKENS:
            return f"Configura un límite QVAC de 256 a {MAX_GENERATION_TOKENS} tokens."
        return None


class FunctionCall(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=80, pattern=r"^[a-z_][a-z_0-9]*$")]
    arguments: Annotated[str, Field(max_length=2400)]


class ToolCall(BaseModel):
    id: Annotated[str, Field(min_length=1, max_length=128, pattern=r"^[a-zA-Z0-9_-]+$")]
    type: Literal["function"]
    function: FunctionCall


class AssistantMessage(BaseModel):
    role: Literal["assistant"]
    content: Annotated[str, Field(max_length=4800)] | None = None
    tool_calls: Annotated[list[ToolCall], Field(max_length=MAX_CALLS_PER_RESPONSE)] | None = None


class CompleteChoice(BaseModel):
    message: AssistantMessage
    finish_reason: Literal["stop", "tool_calls"]


class TruncatedChoice(BaseModel):
    finish_reason: Literal["length"]


Choice = Annotated[CompleteChoice | TruncatedChoice, Field(discriminator="finish_reason")]


class Completion(BaseModel):
    choices: Annotated[list[Choice], Field(min_length=1, max_length=1)]


class QvacError(Exception):
    def __init__(self, code: str, message: str, status: int = 503):
        super().__init__(message)
        self.code = code
        self.status = status


class UpstreamError(QvacError):
    def __init__(self, status: int, payload: bytes, retry_after: str | None = None):
        self.upstream_status = status
        self.remote_code, self.remote_message, message = remote_diagnostic(payload)
        self.retry_after = retry_delay(retry_after)
        if status in (401, 403):
            super().__init__("qvac_credencial_rechazada", "QVAC rechazó la credencial configurada.")
        elif status == 503 and self.remote_message == BUSY_MESSAGE:
            super().__init__("qvac_ocupado", "QVAC está ocupado. Intenta nuevamente en unos segundos.")
        elif status == 429:
            super().__init__("qvac_limite_servicio", "QVAC alcanzó su límite de solicitudes. Intenta nuevamente más tarde.")
        elif 300 <= status < 400:
            super().__init__("qvac_redireccion_rechazada", "La URL de QVAC devolvió una redirección inesperada.", 502)
        elif status >= 500:
            super().__init__("qvac_error_remoto", "El servidor QVAC no pudo completar la consulta. Intenta nuevamente.")
        elif self.remote_code in {"context_length_exceeded", "max_context_length_exceeded"} or (
            status in (400, 413, 422) and any(marker in message for marker in (
                "context length", "context window", "context size", "context is too long",
            ))
        ):
            super().__init__("qvac_limite_contexto", "La consulta excede el contexto de QVAC. Acorta la pregunta o borra la conversación.", 422)
        elif self.remote_code in {"tools_not_enabled", "invalid_tools"}:
            super().__init__("qvac_herramientas_rechazadas", "QVAC rechazó la configuración de herramientas.", 502)
        elif self.remote_code == "model_not_found":
            super().__init__("qvac_modelo_no_disponible", "QVAC no encuentra el modelo configurado.")
        elif status == 404:
            super().__init__("qvac_endpoint_no_disponible", "QVAC no encontró la ruta de chat configurada.")
        else:
            super().__init__("qvac_solicitud_rechazada", "QVAC rechazó el formato de la solicitud.", 502)


def remote_diagnostic(payload: bytes) -> tuple[str | None, str | None, str]:
    """Recognize fixed vendor phrases. Arbitrary remote text never leaves this function."""
    try:
        body = json.loads(payload)
    except (ValueError, RecursionError):
        body = payload.decode(errors="replace")
    error = body.get("error", body) if isinstance(body, dict) else body
    code = error.get("code") if isinstance(error, dict) else None
    message = (error.get("message") or error.get("detail")) if isinstance(error, dict) else error
    normalized = " ".join(message.split()).lower().rstrip(".") if isinstance(message, str) else ""
    safe_code = code if isinstance(code, str) and code in REMOTE_CODES else None
    safe_message = BUSY_MESSAGE if normalized == BUSY_MESSAGE.lower() else None
    return safe_code, safe_message, normalized


def retry_delay(header: str | None) -> float:
    if header is None:
        return 0
    try:
        seconds = float(header)
    except ValueError:
        return 0
    return seconds if isfinite(seconds) and seconds > 0 else 0


async def read_upstream(response: httpx.Response, limit: int, *, truncate: bool = False) -> bytes:
    payload = bytearray()
    async for chunk in response.aiter_bytes():
        remaining = limit - len(payload)
        if len(chunk) > remaining:
            if truncate:
                payload.extend(chunk[:remaining])
                break
            raise QvacError("qvac_respuesta_invalida", "La respuesta de QVAC excede el límite.", 502)
        payload.extend(chunk)
    return bytes(payload)


class QvacClient:
    def __init__(self, config: QvacConfig, http: httpx.AsyncClient):
        self.config = config
        self.http = http
        self.reachable: bool | None = None

    async def _request(self, body: dict, headers: dict) -> Choice:
        async with self.http.stream("POST", self.config.endpoint, json=body, headers=headers,
                                    timeout=self.config.timeout) as response:
            if not response.is_success:
                try:
                    payload = await read_upstream(response, MAX_ERROR_BYTES, truncate=True)
                except httpx.HTTPError:
                    payload = b""
                raise UpstreamError(response.status_code, payload, response.headers.get("Retry-After"))
            payload = await read_upstream(response, MAX_UPSTREAM_BYTES)
        return Completion.model_validate_json(payload).choices[0]

    async def _request_with_retry(self, body: dict, headers: dict, request_id: str | None,
                                  deadline: float, backoffs: Iterator[float]) -> Choice:
        loop = asyncio.get_running_loop()
        while True:
            try:
                return await self._request(body, headers)
            except UpstreamError as error:
                backoff = next(backoffs, None) if error.code == "qvac_ocupado" else None
                delay = max(backoff, error.retry_after) if backoff is not None else None
                retry = delay is not None and loop.time() + delay < deadline
                log.warning(json.dumps({
                    "evento": "qvac_rechazo_remoto", "id_solicitud": request_id,
                    "estado_remoto": error.upstream_status, "codigo": error.code,
                    "codigo_remoto": error.remote_code, "mensaje_remoto": error.remote_message,
                    "mensajes": len(body["messages"]), "herramientas": len(body["tools"]),
                    "max_tokens": body["max_tokens"], "tool_choice": body["tool_choice"],
                    "temperatura": body["temperature"], "reintento": retry,
                }))
                if not retry:
                    raise
                await asyncio.sleep(delay)

    async def complete(self, messages: list[dict], tools: list[dict],
                       *, request_id: str | None = None) -> AssistantMessage:
        if self.config.problem:
            raise QvacError("qvac_no_configurado", self.config.problem)
        headers = {"Accept": "application/json"}
        if self.config.token:
            headers["Authorization"] = f"Bearer {self.config.token}"
        body = dict(model=self.config.model, messages=messages, stream=False, temperature=0.1,
                    max_tokens=self.config.generation_tokens, tools=tools, tool_choice="auto")
        deadline = asyncio.get_running_loop().time() + self.config.timeout
        backoffs = iter(BUSY_BACKOFF_SECONDS)
        try:
            async with asyncio.timeout_at(deadline):
                choice = await self._request_with_retry(body, headers, request_id, deadline, backoffs)
                if isinstance(choice, TruncatedChoice) and body["max_tokens"] < MAX_GENERATION_TOKENS:
                    # Discard truncated text and calls. Retry this turn once, within the original deadline.
                    choice = await self._request_with_retry(
                        {**body, "max_tokens": MAX_GENERATION_TOKENS}, headers, request_id, deadline, backoffs,
                    )
                if isinstance(choice, CompleteChoice) and not choice.message.tool_calls and (
                    choice.finish_reason == "tool_calls" or not (choice.message.content or "").strip()
                ):
                    raise ValueError("Respuesta incompleta")
        except (TimeoutError, httpx.TimeoutException):
            self.reachable = False
            raise QvacError("qvac_timeout", "QVAC tardó demasiado en responder.", 504) from None
        except httpx.TransportError:
            self.reachable = False
            raise QvacError("qvac_no_disponible", "No se pudo conectar con el servidor QVAC.") from None
        except (httpx.HTTPError, ValueError, RecursionError):
            self.reachable = False
            raise QvacError("qvac_respuesta_invalida", "No se recibió una respuesta válida de QVAC.", 502) from None
        except QvacError:
            self.reachable = False
            raise
        self.reachable = True
        if isinstance(choice, TruncatedChoice):
            raise QvacError("qvac_limite_generacion", "QVAC agotó el límite de generación. Prueba con una consulta más concreta.", 502)
        return choice.message
