import csv
import os
import unittest
from io import BytesIO, StringIO
from pathlib import Path

from fastapi.testclient import TestClient
from pypdf import PdfReader

from backend.app.core.config import Settings
from backend.app.main import create_app
from backend.app.services.reports.access import GENERATE, READ, ReportAccess, current_access
from backend.app.services.reports.generator import csv_bytes
from backend.app.services.reports.models import NOTICE
from backend.app.services.reports.sections import cop
from backend.tests.auth_support import create_user, enable_csrf, identity_database, login, use_session

PREFIX = "/api/v1/reports"
OFFICIAL = "reports-official@example.test"


class ReportBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.identity = identity_database()
        self.identity.__enter__()
        self.addCleanup(self.identity.__exit__, None, None, None)

    def test_csv_formula_sanitization_and_excel_encoding(self):
        raw = csv_bytes(("texto", "número"), [
            (" =SUM(1;2)", -3), ("@suma", 0), ("\ttexto", None), ("Normal, ágil", 1),
        ], "lote", "2026-12-09")
        self.assertTrue(raw.startswith(b"\xef\xbb\xbf"))
        contents = list(csv.reader(StringIO(raw.decode("utf-8-sig")), delimiter=";"))
        self.assertEqual([row[:2] for row in contents[1:]], [
            ["' =SUM(1;2)", "-3"], ["'@suma", "0"], ["'\ttexto", ""], ["Normal, ágil", "1"],
        ])

    def test_invalid_body_pdf_media_and_unavailable_snapshot(self):
        missing = Path("/tmp/baq-integration-unavailable")
        with TestClient(create_app(Settings(missing, missing, missing)), base_url="http://127.0.0.1") as client:
            response = client.get(PREFIX + "/catalogo")
            self.assertEqual(response.status_code, 401)
            enable_csrf(client)
            create_user(client, OFFICIAL, "official_manager")
            use_session(client, login(client, OFFICIAL))
            self.assertEqual(client.get(PREFIX + "/catalogo").status_code, 503)
            large = client.post(PREFIX + "/generar", content=b" " * 17_000)
            self.assertEqual(large.status_code, 413)
            paths = client.get("/openapi.json").json()["paths"]
            for route, mime in (("generar", "application/pdf"), ("exportar", "text/csv")):
                operation = paths[PREFIX + "/" + route]["post"]
                self.assertEqual(operation["responses"]["200"]["content"][mime]["schema"]["format"], "binary")
                self.assertIn("401", operation["responses"])
                self.assertIn("403", operation["responses"])


@unittest.skipUnless(all(os.environ.get(key) for key in ("BAQ_DATA_PATH", "BAQ_RISK_PATH", "BAQ_PLAN_PATH")),
                     "Configurar las tres rutas del lote validado")
class SnapshotReportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        local = Settings.from_env()
        cls.identity = cls.enterClassContext(identity_database())
        cls.app = create_app(Settings(local.data, local.risk, local.plan, ("http://127.0.0.1:5173",)))
        cls.client = cls.enterClassContext(TestClient(cls.app, base_url="http://127.0.0.1"))
        enable_csrf(cls.client)
        create_user(cls.client, OFFICIAL, "official_manager")
        use_session(cls.client, login(cls.client, OFFICIAL))
        cls.snapshot = cls.app.state.snapshot
        assert cls.snapshot
        cls.catalog = cls.client.get(PREFIX + "/catalogo").json()
        cls.scope = {"snapshot": cls.catalog["snapshot"], "id_zona": "ZI-01", "amenaza": "inundacion"}

    def generate(self, body, filename):
        response = self.client.post(PREFIX + "/generar", json=body)
        self.assertEqual(response.status_code, 200, response.text[:500])
        self.assertEqual(response.headers["content-type"], "application/pdf")
        self.assertIn("no-store", response.headers["cache-control"])
        self.assertIn(f"-{body['tipo']}.pdf", response.headers["content-disposition"])
        self.assertTrue(response.content.startswith(b"%PDF-"))
        self.assertTrue(response.content.rstrip().endswith(b"%%EOF"))
        pdf = PdfReader(BytesIO(response.content))
        self.assertGreaterEqual(len(pdf.pages), 2)
        self.assertAlmostEqual(float(pdf.pages[0].mediabox.width), 595.28, places=1)
        self.assertAlmostEqual(float(pdf.pages[0].mediabox.height), 841.89, places=1)
        texts = [page.extract_text() for page in pdf.pages]
        for index, text in enumerate(texts, 1):
            self.assertIn(NOTICE, text)
            self.assertIn(f"Página {index}", text)
        self.assertIn(self.catalog["fecha_corte"], texts[0])
        if directory := os.environ.get("BAQ_REPORT_EXAMPLES_DIR"):
            (Path(directory) / f"{filename}.pdf").write_bytes(response.content)
        return "\n".join(texts)

    def export(self, body):
        response = self.client.post(PREFIX + "/exportar", json=body,
                                    headers={"Origin": "http://127.0.0.1:5173"})
        self.assertEqual(response.status_code, 200, response.text[:500])
        self.assertIn("Content-Disposition", response.headers["access-control-expose-headers"])
        self.assertIn(f"-{body['tipo']}.csv", response.headers["content-disposition"])
        self.assertTrue(response.content.startswith(b"\xef\xbb\xbf"))
        return list(csv.DictReader(StringIO(response.content.decode("utf-8-sig")), delimiter=";"))

    def test_diagnosis_and_ranking_match_filtered_risk_service(self):
        standard = self.client.get("/api/v1/indicadores", params={
            "id_zona": "ZI-01", "amenaza": "inundacion", "incluir_resumen": True,
        }).json()["resumen"]
        report = self.generate(dict(self.scope, tipo="diagnostico"), "diagnostico")
        self.assertIn("Diagnóstico territorial", report)
        self.assertRegex(report, rf"Inmuebles en el alcance\s+{standard['inmuebles_unicos']}\b")
        self.assertRegex(report, rf"Evaluaciones no evaluables · pares\s+{standard['evaluaciones_no_evaluables']}\b")
        expected = self.client.get("/api/v1/riesgos", params={
            "id_zona": "ZI-01", "amenaza": "inundacion", "limite": 100,
        }).json()["items"]
        actual = self.export(dict(self.scope, tipo="ranking"))
        self.assertEqual(len(actual), len(expected))
        for row, source in zip(actual, expected):
            self.assertEqual(row["id_inmueble"], source["evaluacion"]["id_inmueble"])
            self.assertEqual(row["posicion"], str(source["posicion"] or ""))
            self.assertEqual(row["snapshot"], self.catalog["snapshot"])
        high = self.export(dict(self.scope, tipo="ranking", nivel="alto"))
        self.assertTrue(all(row["nivel"] == "alto" for row in high))
        self.assertEqual(self.export(dict(self.scope, tipo="ranking", barrio="sin coincidencias")), [])

    def test_prevention_and_operational_property_pdf(self):
        plan = self.client.get("/api/v1/plan",
                               params={"id_zona": "ZI-01", "amenaza": "inundacion"}).json()["items"][0]
        report = self.generate(dict(self.scope, tipo="prevencion"), "prevencion")
        self.assertIn(plan["id_plan"], report)
        self.assertIn("Líneas con costo pendiente", report)
        self.assertIn("Indicadores de seguimiento", report)
        rows = self.export(dict(self.scope, tipo="prevencion"))
        self.assertEqual({row["id_intervencion"] for row in rows},
                         {row["id_intervencion"] for row in plan["intervenciones"]})
        self.assertEqual([int(row["orden"]) for row in rows], sorted(int(row["orden"]) for row in rows))
        evaluation = next(row for row in self.snapshot.twin.baseline.values() if row["puntaje"] is None)
        identifier = evaluation["id_inmueble"]
        sheet = self.generate({"tipo": "inmueble", "snapshot": self.catalog["snapshot"],
                               "id_inmueble": identifier}, "inmueble")
        self.assertIn(identifier, sheet)
        self.assertIn("No evaluable", sheet)
        self.assertIn("BAQ Explain", sheet)
        self.assertIn("Prioridad de inspección", sheet)
        for private_field in ("id_hogar", "codigo_predial", "teléfono", "personas_discapacidad", "menores_5"):
            self.assertNotIn(private_field, sheet.lower())

    def test_scenario_and_optimization_use_server_results(self):
        catalog = self.client.get("/api/v1/simular/catalogo").json()
        strategy = next(row for row in catalog["estrategias"]
                        if row["id_zona"] == "ZI-01" and row["tipo_amenaza"] == "inundacion")
        scenario = {"snapshot": self.catalog["snapshot"], "id_zona": "ZI-01", "amenazas": ["inundacion"],
                    "ids_intervencion": [], "ids_estrategia": [strategy["id_estrategia"]],
                    "aceptar_validacion_condicionada": True}
        report = self.generate({"tipo": "simulacion", "escenario": scenario}, "simulacion")
        rows = self.export({"tipo": "simulacion", "escenario": scenario})
        self.assertIn("Escenario hipotético", report)
        self.assertTrue(any(row["ids_intervencion"] for row in rows))
        self.assertTrue(all(row["id_zona"] == "ZI-01" and row["tipo_amenaza"] == "inundacion" for row in rows))
        request = {"id_plan": "plan-v1:ZI-05", "presupuesto_cop": 1_000_000_000,
                   "objetivo": "maximizar_inmuebles_bajan_nivel", "version_configuracion": "1.0.0"}
        body = {"tipo": "optimizacion", "snapshot": self.catalog["snapshot"], "parametros": request}
        report = self.generate(body, "optimizacion")
        self.assertIn("baseline voraz", report)
        self.assertIn(cop(request["presupuesto_cop"]), report)
        rows = self.export(body)
        self.assertTrue(rows)
        costs = {row["clave_costo"]: int(row["costo_referencia_cop"]) for row in rows}
        self.assertLessEqual(sum(costs.values()), request["presupuesto_cop"])

    def test_evidence_uses_ml_metrics_for_the_active_snapshot(self):
        body = {"tipo": "evidencia", "snapshot": self.catalog["snapshot"]}
        report = self.generate(body, "evidencia")
        self.assertIn("Mediana histórica (baseline)", report)
        self.assertIn("MAE validación", report)
        self.assertIn("Validación temporal", report)
        self.assertIn("La mediana histórica obtuvo mejor MAE", report)

    def test_validation_and_source_permissions(self):
        cases = [
            (dict(self.scope, tipo="diagnostico", snapshot="otro"), 422),
            (dict(self.scope, tipo="diagnostico", formato="html"), 422),
            (dict(self.scope, tipo="desconocido"), 422),
            (dict(self.scope, tipo="diagnostico", id_zona="desconocida"), 404),
            (dict(self.scope, tipo="prevencion", amenaza="inventada"), 422),
            ({"tipo": "simulacion", "escenario": {"snapshot": self.catalog["snapshot"], "amenazas": ["inundacion"],
                                                  "ids_intervencion": [], "reduccion": 99}}, 422),
        ]
        for body, status in cases:
            with self.subTest(body=body):
                self.assertEqual(self.client.post(PREFIX + "/generar", json=body).status_code, status)
        body = {"tipo": "inmueble", "snapshot": self.catalog["snapshot"],
                "id_inmueble": next(iter(self.snapshot.provider.properties))}
        saved_cookies = dict(self.client.cookies)
        self.client.cookies.clear()
        self.assertEqual(self.client.post(PREFIX + "/generar", json=body).status_code, 401)
        self.assertEqual(self.client.post("/api/v1/public/reports/generar", json=body).status_code, 404)
        self.client.cookies.update(saved_cookies)
        self.app.dependency_overrides[current_access] = lambda: ReportAccess(frozenset({READ, GENERATE, "risk:read"}))
        try:
            self.assertEqual(self.client.post(PREFIX + "/generar", json=body).status_code, 403)
            catalog = self.client.get(PREFIX + "/catalogo").json()
            self.assertEqual([entry["tipo"] for entry in catalog["informes"]], ["diagnostico"])
            self.assertIsNone(catalog["informes"][0]["exportacion"])
            self.assertEqual(self.client.post(PREFIX + "/exportar",
                                             json=dict(self.scope, tipo="ranking")).status_code, 403)
        finally:
            self.app.dependency_overrides.pop(current_access)

    def test_zone_scoped_access_does_not_expand_the_dataset(self):
        grants = frozenset({READ, GENERATE, "risk:read", "properties:read", "plans:read", "ml:read"})
        self.app.dependency_overrides[current_access] = lambda: ReportAccess(grants, frozenset({"ZI-01"}))
        try:
            catalog = self.client.get(PREFIX + "/catalogo").json()
            self.assertEqual([zone["id_zona"] for zone in catalog["zonas"]], ["ZI-01"])
            self.assertNotIn("evidencia", [entry["tipo"] for entry in catalog["informes"]])
            self.assertTrue(self.export(dict(self.scope, tipo="ranking")))
            for zone in ("ZD-02", None):
                result = self.client.post(PREFIX + "/exportar",
                                          json=dict(self.scope, tipo="ranking", id_zona=zone))
                self.assertEqual(result.status_code, 403)
            identifier = next(key for key, row in self.snapshot.provider.properties.items() if row["id_zona"] != "ZI-01")
            result = self.client.post(PREFIX + "/generar", json={
                "tipo": "inmueble", "snapshot": self.catalog["snapshot"], "id_inmueble": identifier,
            })
            self.assertEqual(result.status_code, 404)
        finally:
            self.app.dependency_overrides.pop(current_access)
