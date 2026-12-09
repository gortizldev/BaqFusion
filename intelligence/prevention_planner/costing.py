"""Estimaciones en COP sobre cantidades verificadas o unidades individuales."""

from collections import Counter
from collections.abc import Iterable

from .catalog import Reference


def estimate(reference: Reference | None, quantity: int | None, scope: str,
             *, applicable: bool = True) -> dict:
    if quantity is not None and (type(quantity) is not int or quantity < 0 or reference is None):
        raise ValueError("Cantidad inválida para la referencia de costo.")
    total = reference.costo_unitario_cop * quantity if reference and quantity is not None and applicable else None
    return dict(
        moneda="COP", alcance=scope, unidad=reference.unidad if reference else None,
        costo_unitario_cop=reference.costo_unitario_cop if reference else None,
        fuente=reference.fuente if reference else None,
        registro=reference.registro if reference else None, cantidad=quantity if applicable else None,
        costo_estimado_cop=total,
        estado="no_aplicable" if not applicable else "conocido" if total is not None else "pendiente",
    )


def summarize(items: Iterable[dict]) -> dict:
    costs = {}
    for item in items:
        key, cost = item["clave_costo"], item["costo"]
        # Una línea puede aparecer en varias vistas. Se conserva su evidencia más completa.
        if key not in costs or cost["estado"] == "conocido":
            costs[key] = cost
    counts = Counter(cost["estado"] for cost in costs.values())
    known = sum(cost["costo_estimado_cop"] for cost in costs.values() if cost["estado"] == "conocido")
    pending = counts["pendiente"]
    state = ("parcialmente_conocido" if counts["conocido"] else "pendiente") if pending else (
        "conocido" if counts["conocido"] else "no_aplicable"
    )
    return dict(estado=state, subtotal_conocido_cop=known,
                costo_total_cop=known if state == "conocido" else None,
                lineas_conocidas=counts["conocido"], lineas_pendientes=pending,
                lineas_no_aplicables=counts["no_aplicable"])
