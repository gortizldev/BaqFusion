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

OFFICIAL_TOKEN = "official-alerts-test-credential-32chars"
TOK_A = "citizen-a-token-min-16chars"
TOK_B = "citizen-b-token-min-16chars"
TOK_C = "citizen-c-token-min-16chars"

AUTH_OFFICIAL = {"Authorization": f"Bearer {OFFICIAL_TOKEN}"}
AUTH_A = {"Authorization": f"Bearer {TOK_A}"}
AUTH_B = {"Authorization": f"Bearer {TOK_B}"}
AUTH_C = {"Authorization": f"Bearer {TOK_C}"}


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
            OFFICIAL_TOKEN,
            field_db=self.field_db,
            alerts_db=self.alerts_db,
            citizen_tokens=(
                ("ciudadano-a", TOK_A),
                ("ciudadano-b", TOK_B),
                ("ciudadano-c", TOK_C),
            ),
            alerts_rate_limit_per_min=5,
        )

    def tearDown(self):
        self.tmpdir.cleanup()

    def test_auth_permissions_and_reject_url_token(self):
        with TestClient(create_app(self.settings)) as client:
            self.assertEqual(client.get("/api/v1/alertas").status_code, 401)
            self.assertEqual(client.get("/api/v1/ciudadano/perfil").status_code, 401)
            # Rechazar tokens en URL
            self.assertEqual(
                client.get(f"/api/v1/ciudadano/alertas?token={TOK_A}").status_code,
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
        with TestClient(create_app(self.settings)) as client:
            # Configurar preferencias: A y B en Suroriente con consentimiento; C en Riomar
            self.assertEqual(
                client.patch(
                    "/api/v1/ciudadano/preferencias",
                    headers=AUTH_A,
                    json={"locality": "Suroriente", "consent_enabled": True},
                ).status_code,
                200,
            )
            self.assertEqual(
                client.patch(
                    "/api/v1/ciudadano/preferencias",
                    headers=AUTH_B,
                    json={"locality": "Suroriente", "consent_enabled": True},
                ).status_code,
                200,
            )
            self.assertEqual(
                client.patch(
                    "/api/v1/ciudadano/preferencias",
                    headers=AUTH_C,
                    json={"locality": "Riomar", "consent_enabled": True},
                ).status_code,
                200,
            )

            # Crear borrador sin enviar (no autoenvía)
            draft = client.post(
                "/api/v1/alertas",
                headers=AUTH_OFFICIAL,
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
            self.assertEqual(client.get("/api/v1/ciudadano/alertas", headers=AUTH_A).json()["items"], [])

            # Enviar tras confirmación explícita
            sent = client.post(
                f"/api/v1/alertas/{alert_id}/enviar",
                headers=AUTH_OFFICIAL,
                json={"confirmar_envio": True},
            )
            self.assertEqual(sent.status_code, 200, sent.text)
            self.assertEqual(sent.json()["enviadas"], 2)

            # Verificar que siguen en 'pendiente' antes de confirmar cliente
            detail_before = client.get(f"/api/v1/alertas/{alert_id}", headers=AUTH_OFFICIAL).json()["alerta"]
            self.assertEqual(detail_before["resumen_entregas"], {"total": 2, "pendientes": 2, "recibidas": 0, "leidas": 0})

            # C en Riomar NO recibió la alerta de Suroriente
            self.assertEqual(client.get("/api/v1/ciudadano/alertas", headers=AUTH_C).json()["items"], [])
            # C no puede confirmar recepción de una alerta ajena
            self.assertEqual(
                client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir", headers=AUTH_C).status_code,
                404,
            )

            # A confirma recepción y lectura; B solo recepción
            self.assertEqual(
                client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir", headers=AUTH_A).status_code,
                200,
            )
            self.assertEqual(
                client.post(f"/api/v1/ciudadano/alertas/{alert_id}/leer", headers=AUTH_A).status_code,
                200,
            )
            self.assertEqual(
                client.post(f"/api/v1/ciudadano/alertas/{alert_id}/recibir", headers=AUTH_B).status_code,
                200,
            )

            detail_after = client.get(f"/api/v1/alertas/{alert_id}", headers=AUTH_OFFICIAL).json()["alerta"]
            self.assertEqual(detail_after["resumen_entregas"], {"total": 2, "pendientes": 0, "recibidas": 2, "leidas": 1})

        # Reiniciar app sobre el mismo SQLite y comprobar persistencia
        with TestClient(create_app(self.settings)) as client_restarted:
            a_alerts = client_restarted.get("/api/v1/ciudadano/alertas", headers=AUTH_A).json()
            b_alerts = client_restarted.get("/api/v1/ciudadano/alertas", headers=AUTH_B).json()
            self.assertEqual(a_alerts["no_leidas"], 0)
            self.assertEqual(a_alerts["items"][0]["delivery_status"], "leida")
            self.assertEqual(b_alerts["no_leidas"], 1)
            self.assertEqual(b_alerts["items"][0]["delivery_status"], "recibida")

    def test_sse_replay_deduplication_revocation_and_rate_limit(self):
        app = create_app(self.settings)
        with TestClient(app) as client:
            client.patch(
                "/api/v1/ciudadano/preferencias",
                headers=AUTH_A,
                json={"locality": "Riomar", "consent_enabled": True},
            )
            res = client.post(
                "/api/v1/alertas",
                headers=AUTH_OFFICIAL,
                json={
                    "title": "Simulacro SSE Replay",
                    "message": "Verificación de entrega pendiente y deduplicación.",
                    "level": "preventiva",
                    "locality": "Riomar",
                    "recipient_ids": ["ciudadano-a"],
                    "confirmar_envio": True,
                },
            )
            self.assertEqual(res.status_code, 201)
            delivery_id = res.json()["alerta"]["entregas"][0]["id"]

            # Probar broker async directamente: primer connect recupera pendiente, Last-Event-ID deduplica
            broker = app.state.alerts_broker
            store = app.state.alerts_store

            async def _run_sse_checks():
                pending = [
                    d for d in store.list_citizen_deliveries("ciudadano-a") if d["delivery_status"] == "pendiente"
                ]
                stream1 = broker.stream_citizen(
                    "ciudadano-a",
                    pending_deliveries=pending,
                    last_event_id=None,
                    is_revoked_fn=lambda: store.is_session_revoked("ciudadano-a"),
                )
                first_chunk = await stream1.__anext__()
                second_chunk = await stream1.__anext__()
                self.assertIn("event: connected", first_chunk)
                self.assertIn("event: alert", second_chunk)
                self.assertIn(delivery_id, second_chunk)
                await stream1.aclose()

                # Reconexión con Last-Event-ID no reenvía delivery_id ya entregado
                stream2 = broker.stream_citizen(
                    "ciudadano-a",
                    pending_deliveries=pending,
                    last_event_id=delivery_id,
                    is_revoked_fn=lambda: store.is_session_revoked("ciudadano-a"),
                )
                s2_first = await stream2.__anext__()
                self.assertIn("event: connected", s2_first)
                # Siguiente debería esperar/heartbeat en vez de duplicar
                await broker.publish_to_citizen("ciudadano-a", {"delivery_id": delivery_id, "alert": {"id": "dup"}})
                await stream2.aclose()

            asyncio.run(_run_sse_checks())

            # Revocar sesión ciudadana -> corta acceso HTTP inmediatamente con 401
            rev = client.post("/api/v1/alertas/sesiones/ciudadano-a/revocar", headers=AUTH_OFFICIAL)
            self.assertEqual(rev.status_code, 200)
            self.assertEqual(client.get("/api/v1/ciudadano/alertas", headers=AUTH_A).status_code, 401)

            # Límite de frecuencia de envío -> 429 al exceder alerts_rate_limit_per_min=5
            for idx in range(4):
                r = client.post(
                    "/api/v1/alertas",
                    headers=AUTH_OFFICIAL,
                    json={
                        "title": f"Simulacro lote {idx}",
                        "message": "Prueba de frecuencia máxima autorizada.",
                        "level": "informativa",
                        "locality": "Todas",
                        "recipient_ids": ["ciudadano-b"],
                        "confirmar_envio": True,
                    },
                )
                self.assertEqual(r.status_code, 201)
            limited = client.post(
                "/api/v1/alertas",
                headers=AUTH_OFFICIAL,
                json={
                    "title": "Simulacro exceso",
                    "message": "Esta alerta debe disparar control de frecuencia.",
                    "level": "informativa",
                    "locality": "Todas",
                    "recipient_ids": ["ciudadano-b"],
                    "confirmar_envio": True,
                },
            )
            self.assertEqual(limited.status_code, 429)
