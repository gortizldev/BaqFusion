import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.main import create_app
from backend.app.core.identity import User, Role, ph
from sqlalchemy import select
from backend.app.api.auth import _attempts

TOKEN = "integration-test-credential-not-for-deployment"
AUTH = {"Authorization": f"Bearer {TOKEN}"}
URL = "/api/v1/laboratorio-ml"
REPORT = Path("data/reports/ML-001.json")
PLOTS = Path("ml/evaluation/ML-001")

def official_client(app):
    _attempts.clear()
    client=TestClient(app,base_url="http://127.0.0.1"); client.__enter__()
    db=client.app.state.db(); email=f"ml-fixture-{id(client)}@example.test"
    role=db.scalar(select(Role).where(Role.name=="official_manager"))
    db.add(User(email=email,password_hash=ph.hash("fixture-password-123"),roles=[role])); db.commit(); db.close()
    with patch.dict(os.environ,{"BAQ_COOKIE_SECURE":"false"}):
        response=client.post('/api/v1/auth/login',json={'email':email,'password':'fixture-password-123'})
    assert response.status_code==200,response.text
    client.fixture_login=(email,'fixture-password-123')
    return client


@unittest.skipUnless(REPORT.is_file(), "Falta el informe ML-001")
class LaboratoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._environment = patch.dict(os.environ, {
            "BAQ_LEGACY_TOKEN_DEV": "true", "BAQ_ENVIRONMENT": "development"
        })
        cls._environment.start()
        cls.report = REPORT
        cls.directory = TemporaryDirectory()
        root = Path(cls.directory.name)
        cls.empty = root / "empty"
        cls.empty.mkdir()

    @classmethod
    def tearDownClass(cls):
        cls._environment.stop()
        cls.directory.cleanup()

    def settings(self, report=None, plots=None):
        return Settings(self.empty, self.empty, self.empty, TOKEN,
                        ml_report=report or self.report, ml_plots=plots or PLOTS)

    def test_requires_official_credential(self):
        with TestClient(create_app(self.settings()),base_url="http://127.0.0.1") as client:
            for headers in ({}, {"X-Role": "funcionario"}):
                response = client.get(URL, headers=headers)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.headers["www-authenticate"], "Bearer")
                self.assertNotIn(str(REPORT.resolve()), response.text)

    def test_report_is_independent_from_snapshot(self):
        with official_client(create_app(self.settings())) as client:
            self.assertEqual(client.get("/ready").status_code, 503)
            response = client.get(URL, headers=AUTH)
            self.assertEqual(response.status_code, 200, response.text[:300])
            payload = response.json()
            self.assertFalse(payload["operational_enabled"])
            self.assertEqual(payload["contrato"], "laboratorio-ml-v1")
            self.assertEqual(payload["variable_objetivo"], "viviendas_afectadas")
            self.assertEqual(set(payload["modelos"]), {"dummy", "poisson", "forest", "mlp"})
            self.assertIsNone(payload["modelos"].get("selected_on_validation"))
            self.assertEqual(len(payload["graficas"]), 8)
            self.assertTrue(all(plot["disponible"] for plot in payload["graficas"]))
            self.assertTrue(payload["procedencia"]["manifest_sha256"].startswith("412a8991"))
            self.assertNotIn(str(Path.cwd().resolve()), response.text)
            self.assertNotIn(str(self.empty), response.text)

    def test_plots_use_allowlist(self):
        with official_client(create_app(self.settings())) as client:
            response = client.get(URL + "/graficas/objetivo", headers=AUTH)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers["content-type"], "image/png")
            self.assertTrue(response.content.startswith(b"\x89PNG\r\n\x1a\n"))
            self.assertEqual(client.get(URL + "/graficas/desconocida", headers=AUTH).status_code, 404)
            self.assertEqual(client.get(URL + "/graficas/..%2FML-001.json", headers=AUTH).status_code, 404)
            client.cookies.clear()
            self.assertEqual(client.get(URL + "/graficas/objetivo").status_code, 401)

    def test_missing_plots_degrade_without_blocking_metrics(self):
        with official_client(create_app(self.settings(plots=self.empty))) as client:
            payload = client.get(URL, headers=AUTH).json()
            self.assertEqual(len(payload["modelos"]), 4)
            self.assertFalse(any(plot["disponible"] for plot in payload["graficas"]))
            self.assertEqual(client.get(URL + "/graficas/objetivo", headers=AUTH).status_code, 404)

    def _write(self, report):
        path = Path(self.directory.name) / "report.json"
        path.write_text(json.dumps(report), encoding="utf-8")
        return path

    def test_missing_corrupt_and_unsupported_report(self):
        missing = self.settings(report=Path(self.directory.name) / "absent.json")
        corrupt = Path(self.directory.name) / "corrupt.json"
        corrupt.write_text("{", encoding="utf-8")
        unsupported = json.loads(self.report.read_text(encoding="utf-8"))
        unsupported["config"]["version"] = "2.0.0"
        for settings in (missing, self.settings(report=corrupt),
                         self.settings(report=self._write(unsupported))):
            with self.subTest(report=str(settings.ml_report)):
                with official_client(create_app(settings)) as client:
                    response = client.get(URL, headers=AUTH)
                    self.assertEqual(response.status_code, 503)
                    self.assertNotIn(self.directory.name, response.text)
                    self.assertEqual(response.json()["codigo"], "datos_no_disponibles")


if __name__ == "__main__":
    unittest.main()
