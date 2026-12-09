import json
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path

from jsonschema import Draft202012Validator

from intelligence.rainfall_monitor.models import Station, Threshold
from intelligence.rainfall_monitor.projection import map_layers, monitoring_dto, serial
from intelligence.rainfall_monitor.replay import Replay, Selection

START = datetime(2026, 9, 1)


def hour(offset):
    return START + timedelta(hours=offset)


def observation(offset, mm, station="A"):
    return {"id_estacion": station, "fecha_hora": hour(offset), "lluvia_mm": mm}


def fixture(rows, *, end=5, stations=("A",), links=(("A", "Z"),), value=20, width=1,
            threat="inundacion", windows=(1, 3, 6, 12, 24)):
    return Replay([Station(key, key, 10, -74) for key in stations],
                  [Threshold("Z", threat, value, "disponible", "fixture", width)],
                  links, rows, START, hour(end), windows)


class RainfallTests(unittest.TestCase):
    def test_duplicate_hour_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicado"):
            fixture([observation(0, 2), observation(0, 2)])

    def test_unknown_station_and_invalid_hours(self):
        with self.assertRaisesRegex(ValueError, "desconocida"):
            fixture([observation(0, 2, "B")])
        with self.assertRaisesRegex(ValueError, "alineada"):
            fixture([dict(observation(0, 2), fecha_hora="2026-09-01T00:30")])
        with self.assertRaisesRegex(ValueError, "alineada"):
            fixture([dict(observation(0, 2), fecha_hora="2026-09-01T00:00+00:00")])

    def test_zero_gap_invalid_and_unknown_distinct(self):
        replay = fixture([observation(3, None), observation(2, -1), observation(0, 0)])
        self.assertEqual(replay.audit["inversiones_cronologicas"], 2)
        for offset, status, value in [(0, "disponible", 0), (1, "faltante", None),
                                      (2, "inválido", None), (3, "desconocido", None)]:
            obs, = replay.at(hour(offset)).observaciones
            self.assertEqual((obs.calidad, obs.lluvia_mm), (status, value))

    def test_complete_causal_windows_and_exact_bounds(self):
        replay = fixture([observation(0, 100), observation(1, .1), observation(2, .2),
                          observation(3, .3), observation(4, 200)])
        early = replay.at(hour(1)).acumulaciones[1]
        self.assertEqual((early.disponibles, early.lluvia_mm, early.calidad), (2, None, "incompleta"))
        known = replay.at(hour(3)).acumulaciones[1]
        self.assertEqual((known.inicio, known.fin, known.completitud, known.lluvia_mm),
                         (START, hour(3), 1, .6))
        self.assertEqual(replay.at(hour(4)).acumulaciones[1].lluvia_mm, 200.5)

    def test_all_windows(self):
        replay = fixture([observation(index, 1) for index in range(24)], end=23)
        self.assertEqual([entry.lluvia_mm for entry in replay.at(hour(23)).acumulaciones],
                         [1, 3, 6, 12, 24])

    def test_equality_exceedance_incompatible_and_fire(self):
        rows = [observation(0, 20), observation(1, 21)]
        replay = fixture(rows)
        self.assertEqual([replay.at(hour(i)).evaluaciones[0].estado for i in range(3)],
                         ["alcanzado", "alcanzado", "informacion_insuficiente"])
        self.assertEqual(fixture(rows, width=3).at(START).evaluaciones[0].estado, "no_evaluable")
        self.assertEqual(fixture(rows, windows=(3,)).at(START).evaluaciones[0].estado, "no_evaluable")
        self.assertEqual(fixture(rows, threat="incendio_forestal").at(START).evaluaciones[0].estado,
                         "no_evaluable")

    def test_coverage_and_multistation_policy(self):
        replay = fixture([observation(0, 11), observation(0, 12, "B"), observation(1, 20, "B"),
                          observation(2, 3, "B")], stations=("A", "B"),
                         links=(("A", "Z"), ("B", "Z")))
        self.assertEqual(replay.coverage["Z"], ("A", "B"))
        self.assertEqual([replay.at(hour(i)).evaluaciones[0].estado for i in range(3)],
                         ["sin_superacion", "alcanzado", "informacion_insuficiente"])
        self.assertEqual(replay.at(hour(1)).evaluaciones[0].calidad, "incompleta")
        self.assertEqual(fixture([], links=()).at(START).evaluaciones[0].estado, "sin_cobertura")
        with self.assertRaisesRegex(ValueError, "Relación"):
            fixture([], links=(("B", "Z"),))

    def test_alert_lifecycle_and_as_of_history(self):
        replay = fixture([observation(0, 20), observation(1, 20), observation(2, 25),
                          observation(4, 22), observation(5, 0)])
        events = [replay.at(hour(i)).movimientos[0] for i in range(6)]
        self.assertEqual([item.transicion for item in events],
                         ["inicio", "persistencia", "actualizacion", "perdida", "actualizacion", "fin"])
        self.assertEqual(len({e.id_alerta for e in events}), 1)
        self.assertIsNone(replay.history(hour(3))[0].fin)
        self.assertEqual(replay.history(hour(3))[0].estado, "desconocida")
        self.assertEqual(replay.history(hour(5))[0].fin, hour(5))
        self.assertFalse(replay.at(hour(5)).condiciones_abiertas)

    def test_separate_episode_after_closure(self):
        replay = fixture([observation(0, 20), observation(1, 0), observation(2, 20)])
        self.assertEqual(len(replay.history(hour(2))), 2)

    def test_replay_determinism_filters_and_no_temporal_leak(self):
        rows = [observation(1, 23), observation(2, 24), observation(5, 40)]
        full, reverse = fixture(rows), fixture(reversed(rows))
        truncated = fixture(rows[:2], end=2)
        for i in range(3):
            self.assertEqual(full.at(hour(i)), reverse.at(hour(i)))
            self.assertEqual(full.at(hour(i)), truncated.at(hour(i)))
            self.assertEqual(full.history(hour(i)), truncated.history(hour(i)))
        self.assertEqual(len(tuple(full.interval(START, hour(2)))), 3)
        self.assertFalse(full.at(hour(1), Selection(zonas=frozenset({"otra"}))).observaciones)
        self.assertFalse(full.history(hour(2), Selection(amenazas=frozenset({"deslizamiento"}))))
        self.assertTrue(full.history(hour(2), Selection(estaciones=frozenset({"A"}))))
        with self.assertRaises(ValueError):
            full.at(hour(-1))

    def test_arch001_and_projection_privacy(self):
        replay = fixture([dict(observation(0, 0), id_hogar="privado"),
                          observation(1, None), observation(2, -1)])
        frames = replay.interval(START, hour(5))
        dto = monitoring_dto((obs for frame in frames for obs in frame.observaciones),
                             date(2026, 12, 9))
        path = Path(__file__).resolve().parents[2] / "contracts/openapi.yaml"
        schemas = json.loads(path.read_text())["components"]
        Draft202012Validator({"components": schemas,
                              "$ref": "#/components/schemas/Monitoreo"}).validate(dto)
        self.assertEqual(dto["paginacion"]["total"], 3)
        self.assertIsNone(dto["items"][0]["zona_horaria"])
        layers = map_layers(replay, {"features": [{
            "properties": {"id_zona": "Z", "id_hogar": "privado", "nivel_amenaza": "alta"},
            "geometry": {"type": "Polygon", "coordinates": []},
        }]})
        rendered = json.dumps([dto, layers, serial(replay.at(START))])
        for private in ("id_hogar", "privado", "nivel_amenaza", "id_inmueble"):
            self.assertNotIn(private, rendered)
