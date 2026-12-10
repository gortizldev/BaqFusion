from dataclasses import dataclass
from os import environ
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    data: Path
    risk: Path
    plan: Path
    token: str = ""
    origins: tuple[str, ...] = ()

    @classmethod
    def from_env(cls):
        return cls(
            Path(environ.get("BAQ_DATA_PATH", "data/processed")),
            Path(environ.get("BAQ_RISK_PATH", "data/processed/risk-001/current")),
            Path(environ.get("BAQ_PLAN_PATH", "data/processed/plan-001/current")),
            environ.get("BAQ_OFFICIAL_TOKEN", ""),
            tuple(origin.strip() for origin in environ.get("BAQ_CORS_ORIGINS", "").split(",")
                  if origin.strip() and origin.strip() != "*"),
        )
