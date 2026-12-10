"""Broker SSE en memoria por destinatario autenticado para BAQ Citizen / Alerts."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
import json
from typing import Any, AsyncIterator


@dataclass
class _ClientStream:
    loop: asyncio.AbstractEventLoop
    queue: asyncio.Queue[dict[str, Any] | None] = field(
        default_factory=lambda: asyncio.Queue(maxsize=128)
    )
    sent_ids: set[str] = field(default_factory=set)


class AlertBroker:
    """Gestiona suscripciones SSE en vivo, heartbeats, deduplicación y revocación."""

    def __init__(self, heartbeat_seconds: float = 15.0):
        self.heartbeat_seconds = heartbeat_seconds
        self._streams: dict[str, list[_ClientStream]] = {}

    def active_counts(self) -> dict[str, int]:
        return {cid: len(conns) for cid, conns in self._streams.items() if conns}

    def total_active_connections(self) -> int:
        return sum(len(conns) for conns in self._streams.values())

    async def publish_to_citizen(self, citizen_id: str, payload: dict[str, Any]) -> int:
        conns = list(self._streams.get(citizen_id, ()))
        delivered = 0
        delivery_id = str(payload.get("delivery_id") or "")
        for conn in conns:
            if delivery_id and delivery_id in conn.sent_ids:
                continue
            if conn.loop is asyncio.get_running_loop():
                if not conn.queue.full():
                    conn.queue.put_nowait(payload)
                    delivered += 1
            else:
                conn.loop.call_soon_threadsafe(conn.queue.put_nowait, payload)
                delivered += 1
        return delivered

    def revoke_citizen_streams(self, citizen_id: str) -> None:
        conns = list(self._streams.get(citizen_id, ()))
        for conn in conns:
            try:
                conn.loop.call_soon_threadsafe(conn.queue.put_nowait, None)
            except RuntimeError:
                pass

    async def stream_citizen(
        self,
        citizen_id: str,
        *,
        pending_deliveries: list[dict[str, Any]],
        last_event_id: str | None = None,
        is_revoked_fn,
    ) -> AsyncIterator[str]:
        loop = asyncio.get_running_loop()
        client = _ClientStream(loop=loop)
        if last_event_id:
            client.sent_ids.add(last_event_id)
        self._streams.setdefault(citizen_id, []).append(client)

        try:
            yield (
                "event: connected\n"
                f"data: {json.dumps({'citizen_id': citizen_id, 'status': 'connected'}, ensure_ascii=False)}\n\n"
            )

            # Recuperar entregas pendientes al conectar / reconectar deduplicando por delivery_id
            for item in pending_deliveries:
                if is_revoked_fn():
                    yield 'event: revoked\ndata: {"reason":"session_revoked"}\n\n'
                    return
                did = str(item.get("delivery_id") or "")
                if did and did in client.sent_ids:
                    continue
                if did:
                    client.sent_ids.add(did)
                yield (
                    f"id: {did}\n"
                    "event: alert\n"
                    f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
                )

            while True:
                if is_revoked_fn():
                    yield 'event: revoked\ndata: {"reason":"session_revoked"}\n\n'
                    break
                try:
                    item = await asyncio.wait_for(
                        client.queue.get(),
                        timeout=self.heartbeat_seconds,
                    )
                except asyncio.TimeoutError:
                    if is_revoked_fn():
                        yield 'event: revoked\ndata: {"reason":"session_revoked"}\n\n'
                        break
                    yield ": heartbeat\n\n"
                    continue

                if item is None or is_revoked_fn():
                    yield 'event: revoked\ndata: {"reason":"session_revoked"}\n\n'
                    break

                did = str(item.get("delivery_id") or "")
                if did and did in client.sent_ids:
                    continue
                if did:
                    client.sent_ids.add(did)
                yield (
                    f"id: {did}\n"
                    "event: alert\n"
                    f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
                )
        finally:
            bucket = self._streams.get(citizen_id)
            if bucket and client in bucket:
                bucket.remove(client)
                if not bucket:
                    self._streams.pop(citizen_id, None)
