import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from contextlib import contextmanager

from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate

from backend.app.core.config import Settings
from backend.app.main import create_app
from backend.app.core.identity import User, Role, ph
from sqlalchemy import select
from unittest.mock import patch
from backend.app.api.auth import _attempts

TOKEN = "integration-test-credential-not-for-deployment"
PREFIX = "/api/v1"
CONTRACT = json.loads(Path("contracts/schemas/v1/catalogo.schema.json").read_text())

@contextmanager
def official_client(app):
    _attempts.clear()
    with TemporaryDirectory() as temporary:
        database = f"sqlite:///{temporary}/backend-test.db"
        with patch.dict(os.environ, {"BAQ_DATABASE_URL": database, "BAQ_COOKIE_SECURE":"false",
                                     "BAQ_LEGACY_TOKEN_DEV":"false", "BAQ_ENVIRONMENT":"test"}):
            with TestClient(app, base_url="http://127.0.0.1") as client:
                db = client.app.state.db()
                email = f"fixture-{id(client)}@example.test"
                role = db.scalar(select(Role).where(Role.name == "official_manager"))
                db.add(User(email=email, password_hash=ph.hash("fixture-password-123"), roles=[role]))
                db.commit(); db.close()
                response = client.post("/api/v1/auth/login", json={"email": email, "password": "fixture-password-123"})
                assert response.status_code == 200, response.text
                client.fixture_login=(email,"fixture-password-123")
                post=client.post
                def csrf_post(url,*args,**kwargs):
                    if client.cookies and url not in ('/api/v1/auth/login','/api/v1/auth/register'):
                        token=client.get('/api/v1/auth/csrf').json()['csrf_token']
                        headers=dict(kwargs.pop('headers',{}) or {}); headers['X-CSRF-Token']=token; kwargs['headers']=headers
                    return post(url,*args,**kwargs)
                client.post=csrf_post
                yield client


def validate_dto(name, data):
    Draft202012Validator(dict(CONTRACT, **{"$ref": f"#/$defs/{name}"})).validate(data)


class UnavailableSnapshotTests(unittest.TestCase):
    def test_missing_and_invalid_manifest(self):
        with TemporaryDirectory() as directory:
            path = Path(directory)
            for invalid in (False, True):
                if invalid:
                    (path / "manifiesto.json").write_text("{}")
                with official_client(create_app(Settings(path, path, path, TOKEN))) as client:
                    self.assertEqual(client.get("/health").status_code, 200)
                    response = client.get("/ready")
                    self.assertEqual(response.status_code, 503)
                    self.assertEqual(response.json()["id_solicitud"], response.headers["x-request-id"])
                    self.assertNotIn(directory, response.text)
                    self.assertEqual(client.get(PREFIX + "/riesgos").status_code, 503)


@unittest.skipUnless(all(os.environ.get(k) for k in ("BAQ_DATA_PATH", "BAQ_RISK_PATH", "BAQ_PLAN_PATH")),
                     "Configurar las tres rutas del lote validado")
class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        settings = Settings.from_env()
        cls.client = cls.enterClassContext(official_client(create_app(
            Settings(settings.data, settings.risk, settings.plan, TOKEN))))
        assert cls.client.get("/ready").status_code == 200

    def get(self, path, **kwargs):
        response = self.client.get(PREFIX + path, **kwargs)
        self.assertEqual(response.status_code, 200, response.text[:300])
        return response.json()

    def test_contract_and_privacy(self):
        for path, schema in (
            ("/zonas", "ZonasOperativas"), ("/public/zonas", "ZonasPublicas"),
            ("/indicadores", "IndicadoresOperativos"), ("/public/indicadores", "IndicadoresPublicos"),
            ("/inmuebles", "Inmuebles"), ("/riesgos", "Ranking"), ("/plan", "Planes"),
        ):
            with self.subTest(path=path):
                validate_dto(schema, self.get(path))
        for path in ("/inmuebles", "/inmuebles/any", "/simular/catalogo", "/plan"):
            self.client.cookies.clear()
            self.assertEqual(self.client.get(PREFIX + path, headers={"X-Role": "funcionario"}).status_code, 401)
            with patch.dict(os.environ,{"BAQ_COOKIE_SECURE":"false"}):
                self.client.post("/api/v1/auth/login",json={"email":self.client.fixture_login[0],"password":self.client.fixture_login[1]})
        public = self.client.get(PREFIX + "/public/indicadores").json()
        self.assertTrue(all(row["estado"] == "suprimido" and row["personas"] is None
                            for row in public["items"]))
        extended = self.get("/indicadores", params={"incluir_resumen": True})
        validate_dto("IndicadoresOperativos", extended)
        expected = len(self.client.app.state.snapshot.twin.baseline)
        self.assertEqual(extended["resumen"]["evaluaciones"], expected)
        self.assertLess(extended["resumen"]["inmuebles_unicos"], expected)
        validate_dto("Inmuebles", self.get("/inmuebles", params={"incluir_evaluaciones": True}))
        validate_dto("Planes", self.get("/plan", params={"incluir_detalle": True}))
        validate(self.client.get("/openapi.json").json())

    def test_ordering_pagination_and_multithreat_detail(self):
        params = {"amenaza": "inundacion", "limite": 3}
        first = self.get("/riesgos", params=params)
        second = self.get("/riesgos", params=dict(params, pagina=2))
        self.assertEqual([row["posicion"] for row in second["items"]], [4, 5, 6])
        self.assertGreaterEqual(first["items"][-1]["evaluacion"]["puntaje"],
                                second["items"][0]["evaluacion"]["puntaje"])
        snapshot = self.client.app.state.snapshot
        identifier = next(key for key, threats in snapshot.twin.threats_by_property.items() if len(threats) > 1)
        detail = self.get(f"/inmuebles/{identifier}")
        validate_dto("FichaInmueble", detail)
        self.assertGreater(len(detail["evaluaciones"]), 1)
        unknown = self.get("/riesgos", params={"estado_evaluacion": "no_evaluable"})["items"]
        self.assertTrue(unknown and all(row["evaluacion"]["puntaje"] is None for row in unknown))

    def test_monitor_frames_and_history_reference(self):
        path = PREFIX + "/monitoreo"
        self.client.cookies.clear()
        unauthorized = self.client.get(path, params={"incluir_fotogramas": True})
        self.assertEqual(unauthorized.status_code, 401)
        with patch.dict(os.environ,{"BAQ_COOKIE_SECURE":"false"}):
            self.client.post("/api/v1/auth/login",json={"email":self.client.fixture_login[0],"password":self.client.fixture_login[1]})
        payload = self.get("/monitoreo", params={"incluir_fotogramas": True, "limite": 1})
        self.assertEqual(len(payload["items"]), 1)
        replay = payload["fotogramas"]
        observations = [row for frame in replay["items"] for row in frame["observaciones"]]
        self.assertEqual(len(replay["items"]), 720)
        self.assertEqual(len(replay["estaciones"]), 4)
        self.assertEqual(len(replay["zonas_cubiertas"]), 14)
        self.assertIsNone(replay["zona_horaria"])
        self.assertEqual(len(observations), 2880)
        self.assertEqual(sum(row["lluvia_mm"] == 0 for row in observations), 2663)
        self.assertEqual(replay["indicadores"]["umbrales_originales"], 12)
        self.assertEqual(sum(replay["indicadores"]["horas_condicion_por_zona"].values()), 24)
        self.assertEqual(len(replay["episodios"]), 23)
        self.assertEqual(replay["indicadores"]["alertas_finalizadas"], 23)
        hours = {frame["referencia"]: frame for frame in replay["items"]}
        for episode in replay["episodios"]:
            self.assertIn(episode["id_alerta"], hours[episode["inicio"]]["episodios_abiertos"])
            self.assertNotIn(episode["id_alerta"], hours[episode["fin"]]["episodios_abiertos"])
            self.assertGreaterEqual(episode["apertura"]["lluvia_mm"], episode["apertura"]["umbral"]["valor"])
        self.assertTrue(any(row["calidad"] == "incompleta" and row["lluvia_mm"] is None
                            for row in replay["items"][0]["acumulaciones"]))
        historical = [event for page in (1, 2) for event in
                      self.get("/historico", params={"pagina": page, "limite": 100})["items"]]
        self.assertEqual(len(historical), 139)
        self.assertEqual((historical[0]["fecha"], historical[-1]["fecha"]), ("2015-05-03", "2026-09-30"))
        self.assertEqual({threat: sum(event["tipo_amenaza"] == threat for event in historical)
                          for threat in ("inundacion", "deslizamiento", "incendio_forestal")},
                         {"inundacion": 67, "deslizamiento": 54, "incendio_forestal": 18})

    def test_history_monitor_and_optimizer(self):
        history = self.get("/historico", params={"hasta": "2024-01-01", "limite": 5})
        validate_dto("Historico", history)
        self.assertTrue(history["items"])
        self.assertTrue(all(row["fecha"] <= "2024-01-01" for row in history["items"]))
        monitor = self.get("/monitoreo", params={
            "id_zona": "ZI-01", "desde": "2026-09-01", "hasta": "2026-09-01", "incluir_replay": True,
        })
        validate_dto("Monitoreo", monitor)
        self.assertEqual(monitor["paginacion"]["total"], 24)
        self.assertIsNone(monitor["replay"]["zona_horaria"])
        self.assertEqual(monitor["replay"]["ventanas_horas"], [1, 3, 6, 12, 24])
        plan = self.get("/plan", params={"id_zona": "ZI-05"})["items"][0]["id_plan"]
        result = self.client.post(PREFIX + "/optimizar",
                                  params={"incluir_detalle": True}, json=dict(
            id_plan=plan, presupuesto_cop=0, version_configuracion="1.0.0",
            objetivo="maximizar_inmuebles_bajan_nivel",
        ))
        self.assertEqual(result.status_code, 200, result.text[:300])
        data = result.json()
        validate_dto("Optimizacion", data)
        self.assertEqual(data["costo_total_cop"], 0)
        self.assertIn("estado_solver", data["detalle_solver"]["milp"]["indicadores"])
        self.assertEqual(data["detalle_solver"]["milp"]["cartera"], [])
        self.assertEqual(data["detalle_solver"]["milp"]["evaluaciones_mejoran"], 0)
        funded = self.client.post(PREFIX + "/optimizar", params={"incluir_detalle": True}, json=dict(
            id_plan=plan, presupuesto_cop=1_000_000_000, version_configuracion="1.0.0",
            objetivo="maximizar_inmuebles_bajan_nivel",
        ))
        self.assertEqual(funded.status_code, 200, funded.text[:300])
        self.assertTrue(funded.json()["ids_intervencion"])
        self.assertLessEqual(funded.json()["costo_total_cop"], 1_000_000_000)
        result = funded.json()
        details = result["detalle_solver"]["milp"]
        self.assertEqual({row["id_intervencion"] for row in details["cartera"]},
                         set(result["ids_intervencion"]))
        by_cost = {row["clave_costo"]: row["costo"]["costo_estimado_cop"] for row in details["cartera"]}
        self.assertEqual(sum(by_cost.values()), result["costo_total_cop"])
        self.assertTrue(details["cambios"])
        for row in details["cambios"]:
            self.assertTrue(set(row["intervenciones"]).issubset(result["ids_intervencion"]))
            self.assertNotIn("hogares", row)

    def test_strategy_preview_confirmation_deduplication_and_conflicts(self):
        catalog = self.get("/simular/catalogo")
        validate_dto("TwinCatalogResult", catalog)
        strategies = [row for row in catalog["estrategias"] if row["id_zona"] == "ZI-01"]
        self.assertEqual(len(strategies), 5)
        self.assertGreater(sum(row["candidatas"] for row in strategies), len(strategies))
        request = dict(snapshot=catalog["snapshot"], id_zona="ZI-01", amenazas=["inundacion"],
                       ids_intervencion=[], ids_estrategia=["inundacion:mitigar:compartida"])

        def post(route, body):
            return self.client.post(PREFIX + route, json=body)

        preview = post("/simular/previsualizar", request).json()
        validate_dto("StrategyResolution", preview)
        self.assertTrue(preview["bloqueos"])
        self.assertEqual(len(preview["medidas"]), 1)
        self.assertEqual(post("/simular", request).status_code, 422)
        identifier = preview["medidas"][0]["id_intervencion"]
        accepted = dict(request, ids_intervencion=[identifier], aceptar_validacion_condicionada=True)
        response = post("/simular", accepted)
        self.assertEqual(response.status_code, 200, response.text[:250])
        result = response.json()
        self.assertFalse(result["resolucion"]["bloqueos"])
        self.assertEqual([row["id_intervencion"] for row in result["metadata"]["intervenciones"]], [identifier])
        self.assertEqual(result["indicators"]["costos"], preview["costos"])
        self.assertEqual(result["indicators"]["cobertura_potencial"], preview["cobertura"])
        incompatible = dict(request, id_zona="ZD-01", amenazas=["deslizamiento"],
                            ids_estrategia=["deslizamiento:mitigar:individual", "deslizamiento:reubicar:individual"],
                            aceptar_validacion_condicionada=True)
        conflict = post("/simular/previsualizar", incompatible).json()
        self.assertIn("mutuamente excluyentes", conflict["bloqueos"][0])
        self.assertEqual(post("/simular", incompatible).status_code, 422)
        oversized = dict(request, ids_intervencion=[f"medida-{i}" for i in range(32)])
        self.assertIn("supera 32", post("/simular/previsualizar", oversized).json()["mensaje"])
        self.assertEqual(post("/simular/previsualizar", dict(request, id_zona=None)).status_code, 422)

    def test_dynamic_profiles_empty_invalid_and_legacy(self):
        catalog = self.get("/simular/catalogo")
        measure = next(row for row in catalog["candidates"]
                       if row["id_zona"] == "ZI-01" and row["id_medida"] == "control_inundacion")
        request = dict(snapshot=catalog["snapshot"], id_zona=measure["id_zona"],
                       amenazas=[measure["tipo_amenaza"]], ids_intervencion=[measure["id_intervencion"]])

        def simulate(**body):
            return self.client.post(PREFIX + "/simular", json=body)

        initial = simulate(**dict(request, ids_intervencion=[])).json()
        conservative = simulate(**dict(request, perfil="conservador")).json()
        optimistic = simulate(**dict(request, perfil="optimista")).json()
        validate_dto("DynamicResult", optimistic)
        self.assertIsNone(initial["indicators"]["reduccion_criticas"]["relativa_pct"])
        self.assertEqual(initial["indicators"]["indice"]["reduccion_absoluta"], 0)
        self.assertLess(conservative["indicators"]["indice"]["reduccion_absoluta"],
                        optimistic["indicators"]["indice"]["reduccion_absoluta"])
        self.assertEqual(self.get("/simular/catalogo"), catalog)
        for overrides in (dict(id_zona="ZD-02"), dict(snapshot="otro"), dict(efectos={"amenaza": 0})):
            response = simulate(**dict(request, **overrides))
            self.assertEqual(response.status_code, 422)
            validate_dto("Error", response.json())
        legacy = simulate(id_plan=measure["id_plan"], ids_intervencion=[measure["id_intervencion"]],
                          version_configuracion="1.0.0")
        self.assertEqual(legacy.status_code, 200)
        validate_dto("Simulacion", legacy.json())
