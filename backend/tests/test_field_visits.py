"""Pruebas de integración backend para BAQ Field (FIELD-001)."""

from hashlib import sha256
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.dependencies import OfficialActor, require_official
from backend.app.main import create_app
from backend.tests.auth_support import create_user, enable_csrf, identity_database, login, use_session

OFFICIAL = "campo@example.test"
PREFIX = "/api/v1/visitas"


@unittest.skipUnless(
    all(os.environ.get(k) for k in ("BAQ_DATA_PATH", "BAQ_RISK_PATH", "BAQ_PLAN_PATH")),
    "Configurar las tres rutas del lote validado",
)
class FieldVisitsBackendTests(unittest.TestCase):
    def setUp(self):
        self.base = Settings.from_env()
        self.tmpdir = TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "field_visits.sqlite3"
        self.settings = Settings(
            self.base.data,
            self.base.risk,
            self.base.plan,
            field_db=self.db_path,
        )
        self.identity = identity_database()
        self.identity.__enter__()
        self.addCleanup(self.identity.__exit__, None, None, None)
        self.addCleanup(self.tmpdir.cleanup)

    def _client(self):
        return TestClient(create_app(self.settings), base_url="http://127.0.0.1")

    def _authenticate(self, client, create=True):
        if create:
            self.actor_id = create_user(client, OFFICIAL, "official_manager")
        token = login(client, OFFICIAL)
        use_session(client, token)
        enable_csrf(client)


    def test_requires_auth_and_permissions(self):
        with self._client() as client:
            self.assertEqual(client.get(f"{PREFIX}/indicadores").status_code, 401)
            self.assertEqual(client.get(f"{PREFIX}/pendientes").status_code, 401)
            self.assertEqual(
                client.post(
                    PREFIX,
                    json={"property_id": "INM-00001", "scheduled_at": "2026-12-15"},
                ).status_code,
                401,
            )

        app = create_app(self.settings)
        # Simular actor con solo field_visits:read
        app.dependency_overrides[require_official] = lambda: OfficialActor(
            actor_id="reader-1",
            permissions=frozenset(("field_visits:read",)),
        )
        with TestClient(app) as client:
            self.assertEqual(client.get(f"{PREFIX}/indicadores").status_code, 200)
            self.assertEqual(
                client.post(
                    PREFIX,
                    json={"property_id": "INM-00001", "scheduled_at": "2026-12-15"},
                ).status_code,
                403,
            )

    def test_indicators_inbox_filters_and_priority_order(self):
        with self._client() as client:
            self._authenticate(client)
            ind = client.get(f"{PREFIX}/indicadores")
            self.assertEqual(ind.status_code, 200, ind.text)
            payload = ind.json()
            self.assertEqual(payload["resumen"]["total_inmuebles"], 910)
            self.assertEqual(
                payload["prioridades"],
                {"urgente": 39, "alta": 181, "media": 623, "baja": 67},
            )
            self.assertGreater(
                payload["calidad_datos"]["urgentes_con_riesgo_bajo_o_no_evaluable"], 0
            )

            inbox = client.get(f"{PREFIX}/pendientes?pagina=1&limite=50")
            self.assertEqual(inbox.status_code, 200)
            items = inbox.json()["items"]
            self.assertEqual(inbox.json()["paginacion"]["total"], 910)
            self.assertTrue(all(item["prioridad_inspeccion"] == "urgente" for item in items[:39]))
            self.assertTrue(all(item["prioridad_inspeccion"] == "alta" for item in items[39:50]))

            urgentes = client.get(f"{PREFIX}/pendientes?prioridad=urgente&limite=100").json()
            self.assertEqual(urgentes["paginacion"]["total"], 39)

    def test_schedule_observations_finalize_review_and_persistence_across_restart(self):
        manifest_before = sha256((self.base.data / "manifiesto.json").read_bytes()).hexdigest()

        with self._client() as client:
            self._authenticate(client)
            first = client.get(f"{PREFIX}/pendientes?prioridad=urgente&limite=1").json()["items"][0]
            pid = first["id_inmueble"]

            # Inmueble inexistente -> 404
            missing = client.post(
                PREFIX,

                json={"property_id": "INM-NO-EXISTE", "scheduled_at": "2026-12-15"},
            )
            self.assertEqual(missing.status_code, 404)

            # Campos personales/privados prohibidos o actor_id spoofed -> 422
            spoofed = client.post(
                PREFIX,

                json={
                    "property_id": pid,
                    "scheduled_at": "2026-12-15",
                    "actor_id": "spoof",
                },
            )
            self.assertEqual(spoofed.status_code, 422)

            private_obs = client.post(
                PREFIX,

                json={"property_id": pid, "scheduled_at": "2026-12-15"},
            )
            self.assertEqual(private_obs.status_code, 201, private_obs.text)
            visit_id = private_obs.json()["visita"]["id"]
            self.assertEqual(private_obs.json()["visita"]["status"], "programada")
            self.assertEqual(private_obs.json()["visita"]["created_by"], self.actor_id)

            # Reprogramar
            rescheduled = client.patch(
                f"{PREFIX}/{visit_id}",

                json={"scheduled_at": "2026-12-18", "reason": "Ajuste logístico"},
            )
            self.assertEqual(rescheduled.status_code, 200)
            self.assertEqual(rescheduled.json()["visita"]["scheduled_at"], "2026-12-18")

            # Agregar observación válida distinguiendo 'desconocido' / 'no_observado'
            obs = client.post(
                f"{PREFIX}/{visit_id}/observaciones",

                json={
                    "observations": [
                        {
                            "field_name": "material_predominante",
                            "observed_value": "Bloque/concreto",
                            "observation": "Fachada consolidada observada en terreno.",
                        },
                        {
                            "field_name": "tiene_muro_contencion",
                            "observed_value": "no_observado",
                            "observation": "Sin acceso visual al lindero posterior.",
                        },
                    ]
                },
            )
            self.assertEqual(obs.status_code, 200)
            self.assertEqual(len(obs.json()["visita"]["observations"]), 2)

            # Finalizar con observaciones -> pasa a pendiente_revision sin sobrescribir snapshot
            fin = client.post(
                f"{PREFIX}/{visit_id}/finalizar",

                json={
                    "visited_at": "2026-12-18",
                    "hazard_signals": ["humedad_o_filtracion"],
                    "technical_notes": "Se verifica obra reciente.",
                    "recommendations": "Mantener seguimiento preventivo.",
                    "needs_specialist_review": True,
                },
            )
            self.assertEqual(fin.status_code, 200)
            self.assertEqual(fin.json()["visita"]["status"], "pendiente_revision")

            # Transición inválida: intentar finalizar otra vez -> 422
            invalid_fin = client.post(
                f"{PREFIX}/{visit_id}/finalizar",

                json={"visited_at": "2026-12-19"},
            )
            self.assertEqual(invalid_fin.status_code, 422)

            # Aprobar revisión técnica -> revisada
            reviewed = client.patch(
                f"{PREFIX}/{visit_id}",

                json={"status": "revisada", "reason": "Validación técnica completada"},
            )
            self.assertEqual(reviewed.status_code, 200)
            self.assertEqual(reviewed.json()["visita"]["status"], "revisada")

        # Reiniciar aplicación apuntando al mismo SQLite y verificar persistencia + snapshot intacto
        with self._client() as client_after_restart:
            self._authenticate(client_after_restart, create=False)
            detail = client_after_restart.get(f"{PREFIX}/{visit_id}")
            self.assertEqual(detail.status_code, 200)
            v = detail.json()["visita"]
            self.assertEqual(v["status"], "revisada")
            self.assertEqual(len(v["observations"]), 2)
            self.assertGreaterEqual(len(v["events"]), 4)
            self.assertEqual(v["hazard_signals"], ["humedad_o_filtracion"])

        manifest_after = sha256((self.base.data / "manifiesto.json").read_bytes()).hexdigest()
        self.assertEqual(manifest_before, manifest_after)
