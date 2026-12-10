import json
from dataclasses import dataclass
from datetime import datetime
from hashlib import sha256

from intelligence.digital_twin.batch import prepare
from intelligence.digital_twin.effects import CONFIG
from intelligence.digital_twin.simulator import DigitalTwin
from intelligence.risk_engine.ranking import rank

from ..core.config import Settings


@dataclass(frozen=True)
class Snapshot:
    twin: DigitalTwin
    attempted_at: datetime
    ranking: tuple[dict, ...]
    features: tuple[dict, ...]

    @classmethod
    def load(cls, settings: Settings):
        twin, manifest, _, _, _ = prepare(settings.data, settings.risk, settings.plan, CONFIG)
        # Recheck the GeoJSON bytes used for serving against the activated DATA manifest.
        data_manifest = (settings.data / "manifiesto.json").read_bytes()
        geometry = (settings.data / "zonas_amenaza.geojson").read_bytes()
        if (twin.provider.snapshot != "DATA-002-v1:" + sha256(data_manifest).hexdigest()
                or sha256(geometry).hexdigest() != json.loads(data_manifest)["archivos_sha256"]["zonas_amenaza.geojson"]):
            raise ValueError("El lote territorial cambió durante la carga.")
        return cls(twin, datetime.fromisoformat(manifest["fecha_evaluacion"]),
                   tuple(rank(twin.baseline.values())), tuple(json.loads(geometry)["features"]))

    @property
    def provider(self):
        return self.twin.provider

    @property
    def meta(self):
        cutoff = self.provider.cutoff.isoformat()
        return dict(version_contrato="1.0.0", datos_sinteticos=True, fecha_corte=cutoff,
                    fuentes=[dict(conjunto="DATA-002", version=self.provider.snapshot, fecha_corte=cutoff)])
