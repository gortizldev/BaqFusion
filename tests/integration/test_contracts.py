"""Validación del contrato v1 y cotejo de proyecciones con DATA-002."""

from copy import deepcopy
from datetime import datetime
import json
from os import environ
from pathlib import Path
import unittest

from jsonschema import Draft202012Validator, FormatChecker
from openapi_spec_validator import OpenAPIV31SpecValidator, validate


ROOT = Path(__file__).resolve().parents[2]
CONTRACTS = ROOT / "contracts"
EXAMPLES = CONTRACTS / "examples/v1"
PROCESSED = Path(environ.get("BAQ_DATA_PATH", ROOT / "data/processed"))


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def component_refs(value):
    if isinstance(value, dict):
        return {
            key: child.replace("#/$defs/", "#/components/schemas/")
            if key == "$ref" else component_refs(child)
            for key, child in value.items()
        }
    if isinstance(value, list):
        return [component_refs(child) for child in value]
    return value


def fields(row, keys):
    return {key: row[key] for key in keys}


class ContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.openapi = read(CONTRACTS / "openapi.yaml")
        cls.catalog = read(CONTRACTS / "schemas/v1/catalogo.schema.json")
        cls.definitions = cls.catalog["$defs"]
        cls.validators = {
            name: Draft202012Validator(
                dict(cls.catalog, **{"$ref": f"#/$defs/{name}"}),
                format_checker=FormatChecker(),
            )
            for name in cls.definitions
        }

    def example(self, name):
        extension = "geojson" if name in {"ZonasPublicas", "ZonasOperativas"} else "json"
        return read(EXAMPLES / f"{name}.{extension}")

    def test_openapi_31_and_catalog_match(self):
        validate(self.openapi, cls=OpenAPIV31SpecValidator)
        Draft202012Validator.check_schema(self.catalog)
        self.assertEqual(self.openapi["components"]["schemas"], component_refs(self.definitions))

    def test_examples_cover_every_request_success_and_error(self):
        expected = set()
        for path, methods in self.openapi["paths"].items():
            for operation in methods.values():
                content_objects = [response["content"] for response in operation["responses"].values()]
                if "requestBody" in operation:
                    content_objects.append(operation["requestBody"]["content"])
                for content in content_objects:
                    for media_type, media in content.items():
                        if media_type in {"application/pdf", "text/csv"}:
                            self.assertEqual(media["schema"], {"type": "string", "format": "binary"})
                            continue
                        schema = media["schema"]
                        for alternative in schema.get("anyOf", [schema]):
                            expected.add(alternative["$ref"].split("/")[-1])
        # The live catalogue, preview and result are validated against the schema in backend/tests/test_api.py.
        expected.difference_update({"DynamicResult", "StrategyResolution", "TwinCatalogResult"})
        self.assertEqual(expected, {path.stem for path in EXAMPLES.iterdir()})
        for name in sorted(expected):
            with self.subTest(schema=name):
                example = self.example(name)
                self.validators[name].validate(example)
                if "meta" in example:
                    self.assertIs(example["meta"]["datos_sinteticos"], True)

    def test_only_two_operations_are_public(self):
        public = {
            "/api/v1/public/indicadores": "IndicadoresPublicos",
            "/api/v1/public/zonas": "ZonasPublicas",
        }
        for path, methods in self.openapi["paths"].items():
            for method, operation in methods.items():
                if path in public:
                    self.assertEqual(method, "get")
                    self.assertEqual(operation["security"], [])
                    media, = operation["responses"]["200"]["content"].values()
                    self.assertTrue(media["schema"]["$ref"].endswith("/" + public[path]))
                else:
                    self.assertEqual(operation["security"], [{"sesionFuncionario": []}])
                    self.assertTrue({"401", "403"} <= operation["responses"].keys())
        self.assertEqual(self.definitions["Amenaza"]["enum"],
                         ["inundacion", "deslizamiento", "incendio_forestal"])

    def test_public_dtos_reject_private_fields_at_each_object(self):
        def objects(value):
            if isinstance(value, dict):
                yield value
                for child in value.values():
                    yield from objects(child)
            if isinstance(value, list):
                for child in value:
                    yield from objects(child)

        private_fields = (
            "id_inmueble", "id_hogar", "telefono", "nombre_persona", "ubicacion",
            "codigo_predial", "latitud", "longitud", "hogares",
        )
        for name in ("IndicadoresPublicos", "ZonasPublicas"):
            data = self.example(name)
            nodes = list(objects(data))
            for node in nodes:
                for field in private_fields:
                    with self.subTest(schema=name, field=field, location=list(node)):
                        node[field] = "SINT-PRIVADO"
                        self.assertFalse(self.validators[name].is_valid(data))
                        del node[field]

        zones = self.example("ZonasPublicas")
        zones["features"][0]["geometry"] = {"type": "Point", "coordinates": [-74.8, 11]}
        self.assertFalse(self.validators["ZonasPublicas"].is_valid(zones))
        indicators = self.example("IndicadoresPublicos")
        indicators["items"][0]["inmuebles_por_estado"]["critico"] = 1
        self.assertFalse(self.validators["IndicadoresPublicos"].is_valid(indicators))

    def test_risk_states_and_score_bounds(self):
        evaluated, pending = self.example("Ranking")["items"]
        validator = self.validators["EntradaRanking"]
        for score in (0, 100):
            row = deepcopy(evaluated)
            row["evaluacion"]["puntaje"] = score
            validator.validate(row)
        for score in (None, -0.01, 100.01):
            row = deepcopy(evaluated)
            row["evaluacion"]["puntaje"] = score
            self.assertFalse(validator.is_valid(row))
        for field, value in (("nivel", "bajo"), ("puntaje", 0),
                             ("fecha_evaluacion", "2026-12-09T12:00:00Z")):
            row = deepcopy(pending)
            row["evaluacion"][field] = value
            self.assertFalse(validator.is_valid(row))
        unavailable = deepcopy(pending)
        unavailable["evaluacion"].update(
            estado_evaluacion="no_evaluable", fecha_evaluacion="2026-12-09T12:00:00Z"
        )
        validator.validate(unavailable)
        unavailable["posicion"] = 1
        self.assertFalse(validator.is_valid(unavailable))

    def test_unknown_and_zero_are_distinct(self):
        dry, unknown = self.example("Monitoreo")["items"]
        validator = self.validators["ObservacionLluvia"]
        validator.validate(dry)
        validator.validate(unknown)
        for override in (
            {"zona_horaria": "America/Bogota"},
            {"fecha_hora": dry["fecha_hora"] + "Z"},
            {"lluvia_mm": None},
            {"estado_lluvia": "desconocido"},
        ):
            self.assertFalse(validator.is_valid(dict(dry, **override)))
        house = self.example("FichaInmueble")["inmueble"]
        self.assertIsNone(house["poblacion"]["num_personas"])
        self.assertIs(house["tiene_alcantarillado"], False)

    @unittest.skipUnless((PROCESSED / "manifiesto.json").exists(), "Falta el lote DATA-002")
    def test_processed_data_projections(self):
        def rows(stem):
            return read(PROCESSED / f"{stem}.json")

        def index(stem, key):
            return {row[key]: row for row in rows(stem)}

        manifest = rows("manifiesto")
        confidence = index("calidad_información", "id_inmueble")
        integrated = index("integración_territorial", "id_inmueble")
        properties = rows("inmuebles")
        self.assertEqual(len(properties), 910)
        for row in properties:
            key = row["id_inmueble"]
            territory = integrated[key]
            quality = confidence[key]
            cross = territory["cruce"]
            people = territory["población"]
            projection = fields(row, (
                "id_inmueble", "tipo_amenaza", "localidad", "barrio", "nivel_amenaza",
                "uso", "material_predominante", "estado_estructural", "num_pisos",
                "area_construida_m2", "anio_construccion_aprox", "fecha_ultima_visita",
                "tiene_alcantarillado", "tiene_muro_contencion", "pendiente_terreno_pct",
                "distancia_cauce_m", "distancia_vegetacion_m",
            ))
            position = [row["longitud"], row["latitud"]]
            point = None if None in position else {"type": "Point", "coordinates": position}
            self.assertEqual(row["id_zona"], territory["id_zona_declarada"])
            self.validators["Inmueble"].validate(dict(
                projection, id_zona_declarada=row["id_zona"], ubicacion=point,
                poblacion=dict(fields(people, (
                    "num_hogares", "num_personas", "menores_5", "adultos_mayores",
                    "personas_discapacidad",
                )), estado_poblacion=people["estado_población"]),
                cruce=dict(fields(cross, (
                    "estado_cruce", "nivel_declarado_coincide", "distancia_cauce_calculada_m",
                    "estado_distancia_cauce_calculada",
                )), poligonos_coincidentes=cross["polígonos_coincidentes"],
                    multiples_poligonos=cross["múltiples_polígonos"],
                    multiples_zonas=cross["múltiples_zonas"]),
                calidad=dict(fields(quality, (
                    "estado_coordenadas", "estado_estructural_datos", "estado_social",
                    "estado_temporal", "estado_geoespacial", "motivos",
                )), estado_inspeccion=quality["estado_inspección"],
                    construccion_reciente=quality["construcción_reciente"],
                    reciente_pendiente_inspeccion=quality["reciente_pendiente_inspección"],
                    prioridad_inspeccion=None),
            ))

        zones = index("zonas", "id_zona")
        geometry = read(PROCESSED / "zonas_amenaza.geojson")
        self.assertEqual(len(zones), 14)
        self.assertEqual(len(geometry["features"]), 35)
        for feature in geometry["features"]:
            attrs = feature["properties"]
            zone = zones[attrs["id_zona"]]
            attrs.update(fields(zone, ("barrios", "estado_umbral_lluvia")))
            self.validators["ZonaOperativa"].validate(feature)
            if attrs["elemento"] == "zona":
                self.validators["ZonaPublica"].validate(dict(
                    feature, properties=fields(attrs, (
                        "id_zona", "tipo_amenaza", "nombre_zona", "localidad",
                        "elemento", "nivel_amenaza",
                    ))
                ))
                for ring in feature["geometry"]["coordinates"]:
                    self.assertEqual(ring[0], ring[-1])

        events = rows("eventos_historicos")
        self.assertEqual(len(events), 139)
        for row in events:
            self.assertLessEqual(row["fecha"], manifest["fecha_corte"])
            self.validators["EventoHistorico"].validate(dict(fields(row, (
                "id_evento", "id_zona", "tipo_evento", "fecha", "barrio", "lluvia_mm_24h",
                "viviendas_afectadas", "viviendas_destruidas", "personas_afectadas",
                "personas_heridas",
            )), tipo_amenaza=zones[row["id_zona"]]["tipo_amenaza"]))

        rainfall = rows("precipitaciones")
        stations = index("estaciones_lluvia", "id_estacion")
        self.assertEqual(len(rainfall), 2880)
        self.assertEqual(len({(r["id_estacion"], r["fecha_hora"]) for r in rainfall}), len(rainfall))
        for row in rainfall:
            self.assertIn(row["id_estacion"], stations)
            self.assertIsNone(datetime.fromisoformat(row["fecha_hora"]).tzinfo)
            self.validators["ObservacionLluvia"].validate(dict(
                row, zona_horaria=None, duracion_minutos=60, estado_lluvia="disponible",
            ))
