"""Evaluación de grupos de medidas para sensibilidad y uso futuro de OPT-001."""

from dataclasses import replace

from .effects import PROFILES
from .models import Scenario, ScenarioContext
from .simulator import DigitalTwin


def evaluate_profiles(simulator: DigitalTwin, plans: str | tuple[str, ...], measures: tuple[str, ...],
                      context: ScenarioContext) -> dict[str, Scenario]:
    return {profile: simulator.simular(plans, measures, replace(
        context, perfil=profile, identificador=f"{context.identificador}-{profile}",
    )) for profile in PROFILES}


def benefit(scenarios: dict[str, Scenario]) -> dict:
    """Beneficio conjunto reevaluado, con intervalo condicionado a perfiles."""
    central = scenarios["intermedio"]
    outcomes = {profile: dict(
        reduccion_indice=s.indicators["indice"]["reduccion_absoluta"],
        inmuebles_bajan=s.indicators["inmuebles_bajan"],
        altas_reducidas=s.indicators["reduccion_altas"]["absoluta"],
    ) for profile, s in scenarios.items()}
    bounds = {}
    for metric in outcomes["intermedio"]:
        values = [row[metric] for row in outcomes.values() if row[metric] is not None]
        bounds[metric] = [min(values), max(values)] if values else None
    return dict(
        id_escenario=central.metadata["id_escenario"], estado_validacion=central.metadata["estado_validacion"],
        intervenciones=central.metadata["intervenciones"], costos=central.indicators["costos"],
        cobertura=central.indicators["cobertura_potencial"], restricciones=central.metadata["restricciones"],
        version_efectos=central.metadata["version_efectos"],
        dependencias_hipoteticas=central.metadata["dependencias_hipoteticas"],
        reduccion_indice=outcomes["intermedio"]["reduccion_indice"],
        supuestos_por_perfil={profile: s.metadata["supuestos"] for profile, s in scenarios.items()},
        resultados_por_perfil=outcomes, rangos_condicionados=bounds,
    )
