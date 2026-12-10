"""Almacenamiento SQLite independiente del snapshot para BAQ Field (FIELD-001)."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS field_visits (
    id TEXT PRIMARY KEY,
    property_id TEXT NOT NULL,
    scheduled_at TEXT,
    visited_at TEXT,
    status TEXT NOT NULL,
    inspection_priority TEXT NOT NULL,
    inspection_reason TEXT NOT NULL,
    objective TEXT NOT NULL DEFAULT '',
    planning_notes TEXT NOT NULL DEFAULT '',
    technical_notes TEXT NOT NULL DEFAULT '',
    recommendations TEXT NOT NULL DEFAULT '',
    needs_specialist_review INTEGER NOT NULL DEFAULT 0,
    hazard_signals_json TEXT NOT NULL DEFAULT '[]',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    snapshot_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_field_visits_property_updated
    ON field_visits (property_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_field_visits_status
    ON field_visits (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS field_observations (
    id TEXT PRIMARY KEY,
    visit_id TEXT NOT NULL REFERENCES field_visits(id) ON DELETE CASCADE,
    field_name TEXT NOT NULL,
    previous_value TEXT,
    observed_value TEXT NOT NULL,
    observation TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_field_observations_visit
    ON field_observations (visit_id, created_at ASC);

CREATE TABLE IF NOT EXISTS field_visit_events (
    id TEXT PRIMARY KEY,
    visit_id TEXT NOT NULL REFERENCES field_visits(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_field_events_visit
    ON field_visit_events (visit_id, timestamp ASC);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class FieldVisitStore:
    """Repositorio SQLite autónomo para agenda, observaciones y bitácora de visitas."""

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

    @staticmethod
    def _visit_from_row(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "property_id": row["property_id"],
            "scheduled_at": row["scheduled_at"],
            "visited_at": row["visited_at"],
            "status": row["status"],
            "inspection_priority": row["inspection_priority"],
            "inspection_reason": row["inspection_reason"],
            "objective": row["objective"],
            "planning_notes": row["planning_notes"],
            "technical_notes": row["technical_notes"],
            "recommendations": row["recommendations"],
            "needs_specialist_review": bool(row["needs_specialist_review"]),
            "hazard_signals": json.loads(row["hazard_signals_json"] or "[]"),
            "created_by": row["created_by"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "snapshot_id": row["snapshot_id"],
        }

    def list_visits(
        self,
        *,
        property_id: str | None = None,
        status: str | None = None,
    ) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if property_id is not None:
            clauses.append("property_id = ?")
            params.append(property_id)
        if status is not None:
            clauses.append("status = ?")
            params.append(status)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._connect() as conn:
            rows = conn.execute(
                f"SELECT * FROM field_visits {where} ORDER BY updated_at DESC, created_at DESC",
                params,
            ).fetchall()
        return [self._visit_from_row(row) for row in rows]

    def latest_visits_by_property(self) -> dict[str, dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM field_visits ORDER BY updated_at DESC, created_at DESC"
            ).fetchall()
        latest: dict[str, dict[str, Any]] = {}
        for row in rows:
            pid = row["property_id"]
            if pid not in latest:
                latest[pid] = self._visit_from_row(row)
        return latest

    def get_visit(self, visit_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM field_visits WHERE id = ?",
                (visit_id,),
            ).fetchone()
            if row is None:
                return None
            obs_rows = conn.execute(
                "SELECT * FROM field_observations WHERE visit_id = ? ORDER BY created_at ASC",
                (visit_id,),
            ).fetchall()
            event_rows = conn.execute(
                "SELECT * FROM field_visit_events WHERE visit_id = ? ORDER BY timestamp ASC",
                (visit_id,),
            ).fetchall()

        visit = self._visit_from_row(row)
        visit["observations"] = [
            {
                "id": o["id"],
                "visit_id": o["visit_id"],
                "field_name": o["field_name"],
                "previous_value": o["previous_value"],
                "observed_value": o["observed_value"],
                "observation": o["observation"],
                "created_at": o["created_at"],
            }
            for o in obs_rows
        ]
        visit["events"] = [
            {
                "id": e["id"],
                "visit_id": e["visit_id"],
                "event_type": e["event_type"],
                "actor_id": e["actor_id"],
                "timestamp": e["timestamp"],
                "reason": e["reason"],
            }
            for e in event_rows
        ]
        return visit

    def create_visit(
        self,
        *,
        property_id: str,
        scheduled_at: str | None,
        status: str,
        inspection_priority: str,
        inspection_reason: str,
        objective: str,
        planning_notes: str,
        actor_id: str,
        snapshot_id: str,
    ) -> dict[str, Any]:
        visit_id = f"VIS-{uuid4().hex[:10].upper()}"
        now = utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO field_visits (
                    id, property_id, scheduled_at, visited_at, status,
                    inspection_priority, inspection_reason, objective, planning_notes,
                    technical_notes, recommendations, needs_specialist_review,
                    hazard_signals_json, created_by, created_at, updated_at, snapshot_id
                ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, '', '', 0, '[]', ?, ?, ?, ?)
                """,
                (
                    visit_id,
                    property_id,
                    scheduled_at,
                    status,
                    inspection_priority,
                    inspection_reason,
                    objective,
                    planning_notes,
                    actor_id,
                    now,
                    now,
                    snapshot_id,
                ),
            )
            conn.execute(
                """
                INSERT INTO field_visit_events (id, visit_id, event_type, actor_id, timestamp, reason)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    f"EVT-{uuid4().hex[:10].upper()}",
                    visit_id,
                    "programada" if status == "programada" else "creada",
                    actor_id,
                    now,
                    objective or inspection_reason,
                ),
            )
        created = self.get_visit(visit_id)
        assert created is not None
        return created

    def update_visit(
        self,
        visit_id: str,
        *,
        status: str | None = None,
        scheduled_at: str | None = None,
        visited_at: str | None = None,
        objective: str | None = None,
        planning_notes: str | None = None,
        technical_notes: str | None = None,
        recommendations: str | None = None,
        needs_specialist_review: bool | None = None,
        hazard_signals: list[str] | None = None,
        event_type: str,
        actor_id: str,
        reason: str = "",
    ) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM field_visits WHERE id = ?",
                (visit_id,),
            ).fetchone()
            if existing is None:
                return None

            updates: list[str] = ["updated_at = ?"]
            params: list[Any] = [now]
            if status is not None:
                updates.append("status = ?")
                params.append(status)
            if scheduled_at is not None:
                updates.append("scheduled_at = ?")
                params.append(scheduled_at)
            if visited_at is not None:
                updates.append("visited_at = ?")
                params.append(visited_at)
            if objective is not None:
                updates.append("objective = ?")
                params.append(objective)
            if planning_notes is not None:
                updates.append("planning_notes = ?")
                params.append(planning_notes)
            if technical_notes is not None:
                updates.append("technical_notes = ?")
                params.append(technical_notes)
            if recommendations is not None:
                updates.append("recommendations = ?")
                params.append(recommendations)
            if needs_specialist_review is not None:
                updates.append("needs_specialist_review = ?")
                params.append(1 if needs_specialist_review else 0)
            if hazard_signals is not None:
                updates.append("hazard_signals_json = ?")
                params.append(json.dumps(hazard_signals, ensure_ascii=False))

            params.append(visit_id)
            conn.execute(
                f"UPDATE field_visits SET {', '.join(updates)} WHERE id = ?",
                params,
            )
            conn.execute(
                """
                INSERT INTO field_visit_events (id, visit_id, event_type, actor_id, timestamp, reason)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    f"EVT-{uuid4().hex[:10].upper()}",
                    visit_id,
                    event_type,
                    actor_id,
                    now,
                    reason,
                ),
            )
        return self.get_visit(visit_id)

    def add_observations(
        self,
        visit_id: str,
        items: list[dict[str, Any]],
        *,
        actor_id: str,
        reason: str = "",
    ) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM field_visits WHERE id = ?",
                (visit_id,),
            ).fetchone()
            if existing is None:
                return None
            for item in items:
                conn.execute(
                    """
                    INSERT INTO field_observations (
                        id, visit_id, field_name, previous_value, observed_value, observation, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        f"OBS-{uuid4().hex[:10].upper()}",
                        visit_id,
                        item["field_name"],
                        item["previous_value"],
                        item["observed_value"],
                        item["observation"],
                        now,
                    ),
                )
            conn.execute(
                "UPDATE field_visits SET updated_at = ? WHERE id = ?",
                (now, visit_id),
            )
            conn.execute(
                """
                INSERT INTO field_visit_events (id, visit_id, event_type, actor_id, timestamp, reason)
                VALUES (?, ?, 'observacion_registrada', ?, ?, ?)
                """,
                (
                    f"EVT-{uuid4().hex[:10].upper()}",
                    visit_id,
                    actor_id,
                    now,
                    reason or f"{len(items)} observación(es) registrada(s)",
                ),
            )
        return self.get_visit(visit_id)
