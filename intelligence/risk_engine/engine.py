"""Evaluación determinista por par inmueble–amenaza."""

from dataclasses import dataclass
from typing import Callable, Mapping

from .components import aggregate, exposure, exposure_component, physical, social
from .configuration import Configuration, LEVELS
from .inspection import quality_dto
from .models import Context, Factor, FeatureProvider, Features
from .strategies.base import HazardStrategy


VERSION = "1.0.0"
PRIORITIES = dict(zip(LEVELS, ("baja", "media", "alta", "urgente")))


@dataclass(frozen=True)
class Evaluation:
    dto: dict
    factors: tuple[Factor, ...]
    explanation: str
    issues: tuple[str, ...]
    vulnerability_weights: tuple[float, float]


class RiskEvaluator:
    def __init__(self, provider: FeatureProvider, strategies: Mapping[str, HazardStrategy],
                 configurations: Mapping[str, Configuration]):
        if strategies.keys() != configurations.keys():
            raise ValueError("Cada estrategia requiere una configuración.")
        for code, strategy in strategies.items():
            config = configurations[code]
            hazard = {"nivel_amenaza", strategy.modifier}
            expected = {"amenaza", "vulnerabilidad_fisica", "vulnerabilidad_social"}
            if (code != strategy.code or code != config.threat
                    or set(config.weights) != expected
                    or set(config.weights["amenaza"]) != hazard
                    or set(config.weights["vulnerabilidad_social"]) != {"composicion_hogares"}
                    or set(config.categories) != {"nivel_amenaza", *config.weights["vulnerabilidad_fisica"]}
                    or set(config.categories["nivel_amenaza"]) != {"baja", "media", "alta"}
                    or set(config.scales) != {strategy.modifier, "num_personas", "area_construida_m2"}
                    or not {"nivel_amenaza", "material_predominante", "estado_estructural"}
                    <= config.required <= hazard.union(config.weights["vulnerabilidad_fisica"])):
                raise ValueError(f"Variables de configuración incompatibles para {code}.")
        self.provider = provider
        self.strategies = dict(strategies)
        self.configurations = dict(configurations)

    def evaluar(self, id_inmueble: str, amenaza: str, contexto: Context) -> Evaluation:
        features = self.provider.obtener(id_inmueble, amenaza, contexto.snapshot)
        return self.evaluate_features(features, amenaza, contexto)

    def evaluate_features(
        self, features: Features, threat: str, context: Context, *,
        hypothetical: Callable[[Mapping[str, float]], Mapping[str, float]] | None = None,
    ) -> Evaluation:
        config = self.configurations[threat]
        if features.property["tipo_amenaza"] != threat and not features.spatial_levels:
            raise ValueError("El par inmueble–amenaza carece de evidencia de aplicabilidad.")
        hazard, hf, hm = aggregate(self.strategies[threat].componentes(features, config), config)
        physical_score, pf, pm = aggregate(physical(features, config), config)
        social_factors = social(features)
        wf, ws = config.vulnerability
        if (
            social_factors[0].state == "no_aplica"
            and features.property.get("uso") == "Comercial"
            and all(value == 0 for value in social_factors[0].observed.values())
            and features.population.get("num_hogares") == 0
        ):
            social_score, sf, sm = 0.0, social_factors, []
            wf, ws = 1.0, 0.0
        else:
            social_score, sf, sm = aggregate(social_factors, config)
        exposure_score, ef, em = exposure_component(features, config, exposure(features, config))
        missing = tuple(hm + pm + sm + em)
        if hypothetical is not None and not missing:
            observed = dict(amenaza=hazard, vulnerabilidad_fisica=physical_score,
                            vulnerabilidad_social=social_score, exposicion=exposure_score)
            adjusted = hypothetical(dict(observed))
            if adjusted.keys() != observed.keys() or any(
                type(value) not in (int, float) or not 0 <= value <= 1
                for value in adjusted.values()
            ):
                raise ValueError("Componentes hipotéticos fuera de la escala normalizada.")
            hazard = adjusted["amenaza"]
            physical_score = adjusted["vulnerabilidad_fisica"]
            social_score = adjusted["vulnerabilidad_social"]
            exposure_score = adjusted["exposicion"]
        vulnerability = (None if physical_score is None or social_score is None else
                         min(1, wf * physical_score + ws * social_score))
        score = None if missing else min(100, 100 * hazard * vulnerability * exposure_score)
        level = None if score is None else config.classify(score)
        factors = tuple(hf + pf + sf + ef)
        quality = quality_dto(features.quality)
        comparison = f"cortes {', '.join(map(str, config.thresholds))}"
        reason = ("Evidencia insuficiente: " + ", ".join(missing) + "." if missing else
                  f"Índice {score}, nivel {level}, según {comparison}.")
        explanation = (
            f"Amenaza {threat}. Configuración {config.version}. {reason} "
            f"Pesos efectivos físico y social: {wf:g} y {ws:g}. "
            "Los factores describen contribuciones matemáticas al índice de priorización."
        )
        if hypothetical is not None and not missing:
            explanation += " Los factores observados preceden al ajuste hipotético de componentes."
        dto = dict(
            id_inmueble=features.property["id_inmueble"], tipo_amenaza=threat,
            puntaje=score, nivel=level, estado_evaluacion="evaluable" if level else "no_evaluable",
            componentes=dict(amenaza=hazard, vulnerabilidad_fisica=physical_score,
                             vulnerabilidad_social=social_score, vulnerabilidad=vulnerability,
                             exposicion=exposure_score),
            factores=[f.dto(context) for f in factors], prioridad_intervencion=PRIORITIES.get(level),
            motivo_evaluacion=reason if missing else None, calidad=quality,
            version_modelo=VERSION, version_configuracion=config.version,
            fecha_evaluacion=context.attempted_at.isoformat(),
            procedencia=[context.source(source) for source in sorted(
                {"calidad_información", "integración_territorial", "zonas", *(f.source for f in factors)}
            )],
        )
        return Evaluation(dto, factors, explanation, missing, (wf, ws))

    def pendiente(self, id_inmueble: str, amenaza: str, contexto: Context) -> dict:
        features = self.provider.obtener(id_inmueble, amenaza, contexto.snapshot)
        return dict(
            id_inmueble=id_inmueble, tipo_amenaza=amenaza, puntaje=None, nivel=None,
            estado_evaluacion="pendiente", componentes=dict.fromkeys((
                "amenaza", "vulnerabilidad_fisica", "vulnerabilidad_social", "vulnerabilidad", "exposicion"
            )), factores=[], prioridad_intervencion=None, motivo_evaluacion="Cálculo aún sin ejecutar.",
            calidad=quality_dto(features.quality), version_modelo=VERSION,
            version_configuracion=self.configurations[amenaza].version, fecha_evaluacion=None,
            procedencia=[contexto.source("integración_territorial"), contexto.source("calidad_información")],
        )
