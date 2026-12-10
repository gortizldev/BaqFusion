from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException

from ...dependencies import OfficialActor, require_official

READ = "reports:read"
GENERATE = "reports:generate"
DATA_PERMISSIONS = {
    "diagnostico": frozenset({"risk:read"}),
    "ranking": frozenset({"risk:read", "properties:read"}),
    "prevencion": frozenset({"plans:read"}),
    "inmueble": frozenset({"properties:read", "risk:read", "plans:read"}),
    "simulacion": frozenset({"simulation:execute", "risk:read", "plans:read", "properties:read"}),
    "evidencia": frozenset({"ml_lab:read"}),
    "optimizacion": frozenset({"optimization:execute", "risk:read", "plans:read"}),
}


@dataclass(frozen=True)
class ReportAccess:
    permissions: frozenset[str]
    zones: frozenset[str] | None = None

    def require_zone(self, zone: str | None) -> None:
        if self.zones is not None and zone not in self.zones:
            raise HTTPException(403)

    def require(self, *permissions: str) -> None:
        if not self.permissions.issuperset(permissions):
            raise HTTPException(403)

    def allows_data(self, kind: str) -> bool:
        return (kind != "evidencia" or self.zones is None) and self.permissions.issuperset(DATA_PERMISSIONS[kind])

    def require_data(self, kind: str) -> None:
        if not self.allows_data(kind):
            raise HTTPException(403)


def current_access(actor: Annotated[OfficialActor, Depends(require_official)]) -> ReportAccess:
    return ReportAccess(frozenset(actor.permissions))
