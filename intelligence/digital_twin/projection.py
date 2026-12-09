"""DTO ARCH-001 y vista operativa para unir con geometrías autorizadas."""

from . import VERSION
from .models import Scenario

FIELDS = ("id_inmueble", "tipo_amenaza", "puntaje_antes", "puntaje_despues", "nivel_antes", "nivel_despues")


def project(scenario: Scenario, cutoff: str) -> dict:
    metadata = scenario.metadata
    ops = [
        dict({key: row[key] for key in FIELDS}, id_zona=row["id_zona"],
             reduccion_absoluta=row["reduccion_absoluta"], estado_antes=row["estado_antes"],
             estado_despues=row["estado_despues"], intervenciones=row["intervenciones"])
        for row in scenario.comparisons
    ]
    ids = [row["id_intervencion"] for row in metadata["intervenciones"]]
    assumptions = ["Índice hipotético condicionado a los supuestos; datos sintéticos."]
    assumptions.extend(f"{code}: {rule['modo']} {rule['valor']:+g} {rule['unidad']}. {rule['justificacion']}"
                       for code, rule in metadata["supuestos"].items())
    assumptions.extend(f"Dependencia asumida: {dep}." for dep in metadata["dependencias_hipoteticas"])
    assumptions.extend(metadata["restricciones"])
    if metadata["estado_validacion"] == "hipotesis_condicionada":
        assumptions.append("Sujeto a confirmación de campo, revisión profesional y viabilidad.")
    dto = None
    if len(metadata["planes"]) == 1 and ids:
        indicators = scenario.indicators
        dto = dict(
            escenario_hipotetico=True,
            solicitud=dict(id_plan=metadata["planes"][0], ids_intervencion=ids,
                           version_configuracion=metadata["version_efectos"]),
            supuestos=assumptions,
            cambios=[{key: row[key] for key in FIELDS} for row in ops if row["intervenciones"]],
            inmuebles_bajan_nivel=indicators["inmuebles_bajan"],
            personas_bajan_nivel=indicators["personas_bajan"],
            inmuebles_criticos_antes=indicators["antes"]["inmuebles"]["critico"],
            inmuebles_criticos_despues=indicators["despues"]["inmuebles"]["critico"],
            meta=dict(version_contrato="1.0.0", datos_sinteticos=True, fecha_corte=cutoff,
                      fuentes=[dict(conjunto=name, version=version, fecha_corte=cutoff)
                               for name, version in (("DATA-002", metadata["snapshot"]),
                                                     ("RISK-001", metadata["version_motor"]),
                                                     ("PLAN-001", "1.0.0"), ("SIM-001", VERSION))]),
        )
    return dict(
        arch001=dto,
        mapa_operativo=dict(id_escenario=metadata["id_escenario"], version=VERSION,
                           datos_sinteticos=True, zonas_objetivo=metadata["zonas"],
                           intervenciones=ids, pares=ops),
    )
