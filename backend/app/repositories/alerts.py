"""Almacenamiento SQLite independiente para BAQ Citizen y BAQ Alerts (CITIZEN-001 + ALERT-001)."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    level TEXT NOT NULL,
    locality TEXT NOT NULL,
    zone_id TEXT,
    drill_label TEXT NOT NULL,
    source_context_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    sent_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_alerts_created
    ON alerts (created_at DESC);

CREATE TABLE IF NOT EXISTS alert_subscriptions (
    citizen_id TEXT PRIMARY KEY,
    display_label TEXT NOT NULL,
    locality TEXT NOT NULL,
    zone_id TEXT,
    consent_enabled INTEGER NOT NULL DEFAULT 0,
    session_revoked INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alert_deliveries (
    id TEXT PRIMARY KEY,
    alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
    citizen_id TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    received_at TEXT,
    read_at TEXT,
    UNIQUE(alert_id, citizen_id)
);

CREATE INDEX IF NOT EXISTS idx_deliveries_citizen
    ON alert_deliveries (citizen_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deliveries_alert
    ON alert_deliveries (alert_id, status);

CREATE TABLE IF NOT EXISTS alert_events (
    id TEXT PRIMARY KEY,
    alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
    delivery_id TEXT,
    event_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT ''
);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class AlertsStore:
    """Persistencia SQLite aislada para alertas de simulacro, suscripciones y entregas reales."""

    def __init__(self, db_path: Path):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.executescript(SCHEMA_SQL)

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(self.db_path, timeout=15.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def ensure_citizen_subscription(
        self,
        citizen_id: str,
        *,
        display_label: str,
        default_locality: str = "Riomar",
    ) -> dict[str, Any]:
        now = utc_now_iso()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM alert_subscriptions WHERE citizen_id = ?",
                (citizen_id,),
            ).fetchone()
            if row is None:
                conn.execute(
                    """
                    INSERT INTO alert_subscriptions (
                        citizen_id, display_label, locality, zone_id, consent_enabled, session_revoked, updated_at
                    ) VALUES (?, ?, ?, NULL, 0, 0, ?)
                    ON CONFLICT(citizen_id) DO NOTHING
                    """,
                    (citizen_id, display_label, default_locality, now),
                )
                row = conn.execute(
                    "SELECT * FROM alert_subscriptions WHERE citizen_id = ?",
                    (citizen_id,),
                ).fetchone()
        assert row is not None
        return self._sub_from_row(row)

    @staticmethod
    def _sub_from_row(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "citizen_id": row["citizen_id"],
            "display_label": row["display_label"],
            "locality": row["locality"],
            "zone_id": row["zone_id"],
            "consent_enabled": bool(row["consent_enabled"]),
            "session_revoked": bool(row["session_revoked"]),
            "updated_at": row["updated_at"],
        }

    def is_session_revoked(self, citizen_id: str) -> bool:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT session_revoked FROM alert_subscriptions WHERE citizen_id = ?",
                (citizen_id,),
            ).fetchone()
        return bool(row and row["session_revoked"])

    def set_session_revoked(self, citizen_id: str, revoked: bool) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT * FROM alert_subscriptions WHERE citizen_id = ?",
                (citizen_id,),
            ).fetchone()
            if existing is None:
                return None
            conn.execute(
                "UPDATE alert_subscriptions SET session_revoked = ?, updated_at = ? WHERE citizen_id = ?",
                (1 if revoked else 0, now, citizen_id),
            )
            row = conn.execute(
                "SELECT * FROM alert_subscriptions WHERE citizen_id = ?",
                (citizen_id,),
            ).fetchone()
        return self._sub_from_row(row) if row else None

    def update_preferences(
        self,
        citizen_id: str,
        *,
        display_label: str,
        locality: str | None = None,
        zone_id: str | None = None,
        clear_zone: bool = False,
        consent_enabled: bool | None = None,
    ) -> dict[str, Any]:
        self.ensure_citizen_subscription(citizen_id, display_label=display_label)
        now = utc_now_iso()
        with self._connect() as conn:
            updates = ["updated_at = ?"]
            params: list[Any] = [now]
            if locality is not None:
                updates.append("locality = ?")
                params.append(locality)
            if clear_zone:
                updates.append("zone_id = NULL")
            elif zone_id is not None:
                updates.append("zone_id = ?")
                params.append(zone_id)
            if consent_enabled is not None:
                updates.append("consent_enabled = ?")
                params.append(1 if consent_enabled else 0)
            params.append(citizen_id)
            conn.execute(
                f"UPDATE alert_subscriptions SET {', '.join(updates)} WHERE citizen_id = ?",
                params,
            )
            row = conn.execute(
                "SELECT * FROM alert_subscriptions WHERE citizen_id = ?",
                (citizen_id,),
            ).fetchone()
        assert row is not None
        return self._sub_from_row(row)

    def list_subscriptions(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM alert_subscriptions ORDER BY citizen_id ASC"
            ).fetchall()
        return [self._sub_from_row(r) for r in rows]

    @staticmethod
    def _alert_from_row(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "title": row["title"],
            "message": row["message"],
            "level": row["level"],
            "locality": row["locality"],
            "zone_id": row["zone_id"],
            "drill_label": row["drill_label"],
            "source_context": json.loads(row["source_context_json"] or "{}"),
            "status": row["status"],
            "created_by": row["created_by"],
            "created_at": row["created_at"],
            "sent_at": row["sent_at"],
        }

    def create_alert(
        self,
        *,
        title: str,
        message: str,
        level: str,
        locality: str,
        zone_id: str | None,
        drill_label: str,
        source_context: dict[str, Any],
        created_by: str,
    ) -> dict[str, Any]:
        alert_id = f"ALT-{uuid4().hex[:10].upper()}"
        now = utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO alerts (
                    id, title, message, level, locality, zone_id, drill_label,
                    source_context_json, status, created_by, created_at, sent_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'borrador', ?, ?, NULL)
                """,
                (
                    alert_id,
                    title,
                    message,
                    level,
                    locality,
                    zone_id,
                    drill_label,
                    json.dumps(source_context, ensure_ascii=False),
                    created_by,
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO alert_events (id, alert_id, delivery_id, event_type, actor_id, timestamp, detail)
                VALUES (?, ?, NULL, 'creada', ?, ?, ?)
                """,
                (f"AEV-{uuid4().hex[:10].upper()}", alert_id, created_by, now, f"Borrador para {locality}"),
            )
        detail = self.get_alert(alert_id)
        assert detail is not None
        return detail

    def send_alert(
        self,
        alert_id: str,
        *,
        recipient_ids: list[str],
        actor_id: str,
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        now = utc_now_iso()
        created_deliveries: list[dict[str, Any]] = []
        with self._connect() as conn:
            conn.execute(
                "UPDATE alerts SET status = 'enviada', sent_at = COALESCE(sent_at, ?) WHERE id = ?",
                (now, alert_id),
            )
            for cid in recipient_ids:
                delivery_id = f"DEL-{uuid4().hex[:10].upper()}"
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO alert_deliveries (
                        id, alert_id, citizen_id, status, created_at, received_at, read_at
                    ) VALUES (?, ?, ?, 'pendiente', ?, NULL, NULL)
                    """,
                    (delivery_id, alert_id, cid, now),
                )
                if cur.rowcount > 0:
                    created_deliveries.append(
                        {
                            "delivery_id": delivery_id,
                            "alert_id": alert_id,
                            "citizen_id": cid,
                            "status": "pendiente",
                            "created_at": now,
                        }
                    )
            conn.execute(
                """
                INSERT INTO alert_events (id, alert_id, delivery_id, event_type, actor_id, timestamp, detail)
                VALUES (?, ?, NULL, 'enviada', ?, ?, ?)
                """,
                (
                    f"AEV-{uuid4().hex[:10].upper()}",
                    alert_id,
                    actor_id,
                    now,
                    f"{len(created_deliveries)} entrega(s) autorizada(s) generada(s)",
                ),
            )
        detail = self.get_alert(alert_id)
        assert detail is not None
        return detail, created_deliveries

    def list_alerts(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM alerts ORDER BY created_at DESC").fetchall()
            deliveries = conn.execute("SELECT * FROM alert_deliveries").fetchall()

        by_alert: dict[str, list[sqlite3.Row]] = {}
        for d in deliveries:
            by_alert.setdefault(d["alert_id"], []).append(d)

        result: list[dict[str, Any]] = []
        for row in rows:
            item = self._alert_from_row(row)
            dlist = by_alert.get(item["id"], [])
            item["resumen_entregas"] = {
                "total": len(dlist),
                "pendientes": sum(1 for d in dlist if d["status"] == "pendiente"),
                "recibidas": sum(1 for d in dlist if d["status"] in ("recibida", "leida")),
                "leidas": sum(1 for d in dlist if d["status"] == "leida"),
            }
            result.append(item)
        return result

    def get_alert(self, alert_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM alerts WHERE id = ?", (alert_id,)).fetchone()
            if row is None:
                return None
            deliv_rows = conn.execute(
                "SELECT * FROM alert_deliveries WHERE alert_id = ? ORDER BY citizen_id ASC",
                (alert_id,),
            ).fetchall()
            evt_rows = conn.execute(
                "SELECT * FROM alert_events WHERE alert_id = ? ORDER BY timestamp ASC",
                (alert_id,),
            ).fetchall()

        item = self._alert_from_row(row)
        item["entregas"] = [
            {
                "id": d["id"],
                "alert_id": d["alert_id"],
                "citizen_id": d["citizen_id"],
                "status": d["status"],
                "created_at": d["created_at"],
                "received_at": d["received_at"],
                "read_at": d["read_at"],
            }
            for d in deliv_rows
        ]
        item["resumen_entregas"] = {
            "total": len(deliv_rows),
            "pendientes": sum(1 for d in deliv_rows if d["status"] == "pendiente"),
            "recibidas": sum(1 for d in deliv_rows if d["status"] in ("recibida", "leida")),
            "leidas": sum(1 for d in deliv_rows if d["status"] == "leida"),
        }
        item["eventos"] = [
            {
                "id": e["id"],
                "alert_id": e["alert_id"],
                "delivery_id": e["delivery_id"],
                "event_type": e["event_type"],
                "actor_id": e["actor_id"],
                "timestamp": e["timestamp"],
                "detail": e["detail"],
            }
            for e in evt_rows
        ]
        return item

    def list_citizen_deliveries(self, citizen_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT d.id AS delivery_id, d.status AS delivery_status,
                       d.created_at AS delivery_created_at, d.received_at, d.read_at,
                       a.*
                FROM alert_deliveries d
                JOIN alerts a ON a.id = d.alert_id
                WHERE d.citizen_id = ?
                ORDER BY COALESCE(a.sent_at, a.created_at) DESC
                """,
                (citizen_id,),
            ).fetchall()
        return [
            {
                "delivery_id": r["delivery_id"],
                "delivery_status": r["delivery_status"],
                "delivery_created_at": r["delivery_created_at"],
                "received_at": r["received_at"],
                "read_at": r["read_at"],
                "alert": self._alert_from_row(r),
            }
            for r in rows
        ]

    def mark_delivery_received(self, *, alert_id: str, citizen_id: str) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM alert_deliveries WHERE alert_id = ? AND citizen_id = ?",
                (alert_id, citizen_id),
            ).fetchone()
            if row is None:
                return None
            if row["status"] == "pendiente":
                conn.execute(
                    "UPDATE alert_deliveries SET status = 'recibida', received_at = ? WHERE id = ?",
                    (now, row["id"]),
                )
                conn.execute(
                    """
                    INSERT INTO alert_events (id, alert_id, delivery_id, event_type, actor_id, timestamp, detail)
                    VALUES (?, ?, ?, 'recibida', ?, ?, 'Recepción confirmada por cliente')
                    """,
                    (f"AEV-{uuid4().hex[:10].upper()}", alert_id, row["id"], citizen_id, now),
                )
            elif row["received_at"] is None:
                conn.execute(
                    "UPDATE alert_deliveries SET received_at = ? WHERE id = ?",
                    (now, row["id"]),
                )
            updated = conn.execute(
                """
                SELECT d.id AS delivery_id, d.status AS delivery_status,
                       d.created_at AS delivery_created_at, d.received_at, d.read_at,
                       a.*
                FROM alert_deliveries d
                JOIN alerts a ON a.id = d.alert_id
                WHERE d.id = ?
                """,
                (row["id"],),
            ).fetchone()
        assert updated is not None
        return {
            "delivery_id": updated["delivery_id"],
            "delivery_status": updated["delivery_status"],
            "delivery_created_at": updated["delivery_created_at"],
            "received_at": updated["received_at"],
            "read_at": updated["read_at"],
            "alert": self._alert_from_row(updated),
        }

    def mark_delivery_read(self, *, alert_id: str, citizen_id: str) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM alert_deliveries WHERE alert_id = ? AND citizen_id = ?",
                (alert_id, citizen_id),
            ).fetchone()
            if row is None:
                return None
            if row["status"] != "leida":
                conn.execute(
                    """
                    UPDATE alert_deliveries
                    SET status = 'leida',
                        received_at = COALESCE(received_at, ?),
                        read_at = ?
                    WHERE id = ?
                    """,
                    (now, now, row["id"]),
                )
                conn.execute(
                    """
                    INSERT INTO alert_events (id, alert_id, delivery_id, event_type, actor_id, timestamp, detail)
                    VALUES (?, ?, ?, 'leida', ?, ?, 'Lectura confirmada por usuario')
                    """,
                    (f"AEV-{uuid4().hex[:10].upper()}", alert_id, row["id"], citizen_id, now),
                )
            updated = conn.execute(
                """
                SELECT d.id AS delivery_id, d.status AS delivery_status,
                       d.created_at AS delivery_created_at, d.received_at, d.read_at,
                       a.*
                FROM alert_deliveries d
                JOIN alerts a ON a.id = d.alert_id
                WHERE d.id = ?
                """,
                (row["id"],),
            ).fetchone()
        assert updated is not None
        return {
            "delivery_id": updated["delivery_id"],
            "delivery_status": updated["delivery_status"],
            "delivery_created_at": updated["delivery_created_at"],
            "received_at": updated["received_at"],
            "read_at": updated["read_at"],
            "alert": self._alert_from_row(updated),
        }
