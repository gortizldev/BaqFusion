from dataclasses import replace

from .models import Alert, Evaluation


def advance(previous: Alert | None, evidence: Evaluation) -> Alert | None:
    when = evidence.referencia
    if evidence.estado == "alcanzado":
        if previous is None:
            threshold = evidence.umbral
            key = f"{threshold.amenaza}/{threshold.id_zona}/{when.isoformat(timespec='minutes')}"
            return Alert(key, when, when, None, "activa", "inicio", evidence)
        old = previous.evaluacion
        signature = lambda item: tuple((a.id_estacion, a.lluvia_mm, a.disponibles)
                                      for a in item.evidencia)
        changed = previous.estado != "activa" or signature(old) != signature(evidence)
        return replace(previous, actualizacion=when, estado="activa", evaluacion=evidence,
                       transicion="actualizacion" if changed else "persistencia")
    if previous is None:
        return None
    if evidence.estado == "sin_superacion":
        return replace(previous, actualizacion=when, fin=when, estado="finalizada",
                       transicion="fin", evaluacion=evidence)
    return replace(previous, actualizacion=when, estado="desconocida", evaluacion=evidence,
                   transicion="persistencia" if previous.estado == "desconocida" else "perdida")
