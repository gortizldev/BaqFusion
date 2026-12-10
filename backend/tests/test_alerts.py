"""Pruebas de integración backend para BAQ Citizen y BAQ Alerts (CITIZEN-001 + ALERT-001)."""

import asyncio
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.dependencies import OfficialActor, require_official
from backend.app.main import create_app
from backend.app.schemas.alerts import DRILL_LABEL
from backend.app.services import alerts as alerts_service
from backend.tests.auth_support import create_user, enable_csrf, identity_database, login, use_session

OFFICIAL = "alerts-official@example.test"
CITIZENS = ("alerts-a@example.test", "alerts-b@example.test", "alerts-c@example.test")


@unittest.skipUnless(
    all(os.environ.get(k) for k in ("BAQ_DATA_PATH", "BAQ_RISK_PATH", "BAQ_PLAN_PATH")),
    "Configurar las tres rutas del lote validado",
)
class AlertsAndCitizenTests(unittest.TestCase):
    def setUp(self):
        self.base = Settings.from_env()
        self.tmpdir = TemporaryDirectory()
        self.alerts_db = Path(self.tmpdir.name) / "alerts.sqlite3"
        self.field_db = Path(self.tmpdir.name) / "field.sqlite3"
        alerts_service._SEND_TIMESTAMPS.clear()
        self.settings = Settings(
            self.base.data,
            self.base.risk,
            self.base.plan,
            field_db=self.field_db,
            alerts_db=self.alerts_db,
            alerts_rate_limit_per_min=5,
        )
        self.identity = identity_database()
        self.identity.__enter__()
        self.addCleanup(self.identity.__exit__, None, None, None)
        self.addCleanup(self.tmpdir.cleanup)

    def _client(self):
        return TestClient(create_app(self.settings), base_url="http://127.0.0.1")

    def _prepare(self, client):
        enable_csrf(client)
        create_user(client, OFFICIAL, "official_manager")
        self.citizen_ids = [f"user:{create_user(client, email, 'citizen')}" for email in CITIZENS]
        self.official = login(client, OFFICIAL)
        self.sessions = [login(client, email) for email in CITIZENS]

    def _as_official(self, client):
        use_session(client, self.official)

    def _as_citizen(self, client, index):
        use_session(client, self.sessions[index])

    def test_auth_permissions_and_reject_url_token(self):
        with self._client() as client:
            self.assertEqual(client.get("/api/v1/alertas").status_code, 401)
            self.assertEqual(client.get("/api/v1/ciudadano/perfil").status_code, 401)
            # Rechazar tokens en URL
            self.assertEqual(
                client.get("/api/v1/ciudadano/alertas?token=forbidden").status_code,
                401,
            )

        app = create_app(self.settings)
        app.dependency_overrides[require_official] = lambda: OfficialActor(
            actor_id="reader-only",
            permissions=frozenset(("alerts:read",)),
        )
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/v1/alertas").status_code, 200)
            self.assertEqual(
                client.post(
                    "/api/v1/alertas",
                    json={"title": "Prueba", "message": "Mensaje de prueba simulacro", "level": "preventiva"},
                ).status_code,
                403,
            )

    def test_segmentation_delivery_lifecycle_isolation_and_persistence(self):
        with self._client() as client:
            self._prepare(client)
            # Configurar preferencias: A y B en Suroriente con consentimiento; C en Riomar
            for index, locality in ((0, "Suroriente"), (1, "Suroriente"), (2, "Riomar")):
                self._as_citizen(client, index)
                self.assertFalse(client.get("/api/v1/ciudadano/perfil").json()["perfil"]["consent_enabled"])
                response = client.patch(
                    "/api/v1/ciudadano/preferencias",
                    json={"locality": locality, "consent_enabled": True},
                )
                self.assertEqual(response.status_code, 200, response.text)

            # Crear borrador sin enviar (no autoenvía)
            self._as_official(client)
            draft = client.post(
                "/api/v1/alertas",
                json={
                    "title": "Simulacro de lluvias Suroriente",
                    "message": "Activación de monitoreo preventivo territorial.",
                    "level": "alerta",
                    "locality": "Suroriente",
                    "confirmar_envio": False,
                },
            )
            self.assertEqual(draft.status_code, 201)
            draft_data = draft.json()["alerta"]
            self.assertEqual(draft_data["status"], "borrador")
            self.assertEqual(draft_data["drill_label"], DRILL_LABEL)
            alert_id = draft_data["id"]

            # Ningún ciudadano ha recibido el borrador aún
            self._as_citizen(client, 0)
            self.assertEqual(client.get("/api/v1/ciudadano/alertas").json()["items"], [])

            # Enviar tras confirmación explícita
            self._as_official(client)
            sent = client.post(
                f"/api/v1/alertas/{alert_id}/enviar",
                json={"confirmar_envio": True},
            )
            self.assertEqual(sent.status_code, 200, sent.text)
            self.assertEqual(sent.json()["enviadas"], 2)

            # Verificar que siguen en 'pendiente' antes de confirmar cliente
            detail_before = client.get(f"/api/v1/alertas/{alert_id}").json()["alerta"]
            self.assertEqual(detail_before["resumen_entregas"], {"total": 2, "pendientes": 2, "recibidas": 0, "leidas": 0})

            # C en Riomar NO recibió la alerta de Suroriente
            self._as_citizen(client, 2)
            self.assertEqual(client.get("/api/v1/ciudadano/alertas").json()["items"], [])
            # C no puede confirmar recepción de una alerta ajena
            self.assertEqual(
                client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir").status_code,
                404,
            )

            # A confirma recepción y lectura; B solo recepción
            self._as_citizen(client, 0)
            self.assertEqual(client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir").status_code, 200)
            self.assertEqual(client.post(f"/api/v1/ciudadano/alertas/{alert_id}/leer").status_code, 200)
            self._as_citizen(client, 1)
            self.assertEqual(client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir").status_code, 200)

            self._as_official(client)
            detail_after = client.get(f"/api/v1/alertas/{alert_id}").json()["alerta"]
            self.assertEqual(detail_after["resumen_entregas"], {"total": 2, "pendientes": 0, "recibidas": 2, "leidas": 1})

        # Reiniciar app sobre el mismo SQLite y comprobar persistencia
        with self._client() as client_restarted:
            enable_csrf(client_restarted)
            self._as_citizen(client_restarted, 0)
            a_alerts = client_restarted.get("/api/v1/ciudadano/alertas").json()
            self._as_citizen(client_restarted, 1)
            b_alerts = client_restarted.get("/api/v1/ciudadano/alertas").json()
            self.assertEqual(a_alerts["no_leidas"], 0)
            self.assertEqual(a_alerts["items"][0]["delivery_status"], "leida")
            self.assertEqual(b_alerts["no_leidas"], 1)
            self.assertEqual(b_alerts["items"][0]["delivery_status"], "recibida")

    def test_sse_replay_deduplication_revocation_and_rate_limit(self):
        with self._client() as client:
            self._prepare(client)
            for index in (0, 1):
                self._as_citizen(client, index)
                response = client.patch(
                    "/api/v1/ciudadano/preferencias",
                    json={"locality": "Riomar", "consent_enabled": True},
                )
                self.assertEqual(response.status_code, 200, response.text)
            self._as_official(client)
            res = client.post(
                "/api/v1/alertas",
                json={
                    "title": "Simulacro SSE Replay",
                    "message": "Verificación de entrega pendiente y deduplicación.",
                    "level": "preventiva",
                    "locality": "Riomar",
                    "recipient_ids": [self.citizen_ids[0]],
                    "confirmar_envio": True,
                },
            )
            self.assertEqual(res.status_code, 201)
            delivery_id = res.json()["alerta"]["entregas"][0]["id"]

            # Probar broker async directamente: primer connect recupera pendiente, Last-Event-ID deduplica
            broker = client.app.state.alerts_broker
            store = client.app.state.alerts_store

            async def _run_sse_checks():
                pending = [
                    d for d in store.list_citizen_deliveries(self.citizen_ids[0]) if d["delivery_status"] == "pendiente"
                ]
                stream1 = broker.stream_citizen(
                    self.citizen_ids[0],
                    pending_deliveries=pending,
                    last_event_id=None,
                    is_revoked_fn=lambda: store.is_session_revoked(self.citizen_ids[0]),
                )
                first_chunk = await stream1.__anext__()
                second_chunk = await stream1.__anext__()
                self.assertIn("event: connected", first_chunk)
                self.assertIn("event: alert", second_chunk)
                self.assertIn(delivery_id, second_chunk)
                await stream1.aclose()

                # Reconexión con Last-Event-ID no reenvía delivery_id ya entregado
                stream2 = broker.stream_citizen(
                    self.citizen_ids[0],
                    pending_deliveries=pending,
                    last_event_id=delivery_id,
                    is_revoked_fn=lambda: store.is_session_revoked(self.citizen_ids[0]),
                )
                s2_first = await stream2.__anext__()
                self.assertIn("event: connected", s2_first)
                # Siguiente debería esperar/heartbeat en vez de duplicar
                broker.heartbeat_seconds = 0.01
                await broker.publish_to_citizen(self.citizen_ids[0], {"delivery_id": delivery_id, "alert": {"id": "dup"}})
                self.assertIn(": heartbeat", await anext(stream2))
                await stream2.aclose()

                # Un evento encolado no debe salir si la sesión vence durante la espera.
                revoked = False
                stream3 = broker.stream_citizen(
                    self.citizen_ids[0], pending_deliveries=[], is_revoked_fn=lambda: revoked,
                )
                self.assertIn("event: connected", await anext(stream3))
                waiting = asyncio.create_task(anext(stream3))
                await asyncio.sleep(0)
                revoked = True
                await broker.publish_to_citizen(self.citizen_ids[0], {"delivery_id": "nueva"})
                self.assertIn("event: revoked", await waiting)
                with self.assertRaises(StopAsyncIteration):
                    await anext(stream3)

            asyncio.run(_run_sse_checks())

            # Revocar sesión ciudadana -> corta acceso HTTP inmediatamente con 401
            rev = client.post(f"/api/v1/alertas/sesiones/{self.citizen_ids[0]}/revocar")
            self.assertEqual(rev.status_code, 200)
            self._as_citizen(client, 0)
            self.assertEqual(client.get("/api/v1/ciudadano/alertas").status_code, 401)
            self.assertEqual(client.get("/api/v1/auth/session").status_code, 401)
            login(client, CITIZENS[0])
            self.assertEqual(client.get("/api/v1/ciudadano/perfil").status_code, 200)
            self._as_citizen(client, 0)
            self.assertEqual(client.get("/api/v1/auth/session").status_code, 401)

            # Límite de frecuencia de envío -> 429 al exceder alerts_rate_limit_per_min=5
            self._as_official(client)
            for idx in range(4):
                r = client.post(
                    "/api/v1/alertas",
                    json={
                        "title": f"Simulacro lote {idx}",
                        "message": "Prueba de frecuencia máxima autorizada.",
                        "level": "informativa",
                        "locality": "Todas",
                        "recipient_ids": [self.citizen_ids[1]],
                        "confirmar_envio": True,
                    },
                )
                self.assertEqual(r.status_code, 201)
            limited = client.post(
                "/api/v1/alertas",
                json={
                    "title": "Simulacro exceso",
                    "message": "Esta alerta debe disparar control de frecuencia.",
                    "level": "informativa",
                    "locality": "Todas",
                    "recipient_ids": [self.citizen_ids[1]],
                    "confirmar_envio": True,
                },
            )
            self.assertEqual(limited.status_code, 429)
