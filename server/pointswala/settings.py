"""Everything that differs between a laptop and the live server comes from the environment."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    secret: bytes
    dev: bool
    origins: list[str]


def read() -> Settings:
    dev = os.environ.get("POINTSWALA_ENV") == "dev"
    secret = os.environ.get("POINTSWALA_SECRET", "")
    if not dev and len(secret) < 32:
        raise RuntimeError("POINTSWALA_SECRET must be set to at least 32 random characters")
    # Where the Capacitor apps run their packed screens from.
    origins = "https://localhost,capacitor://localhost" + (",http://localhost:3000" if dev else "")
    return Settings(
        database_url=os.environ["DATABASE_URL"],
        secret=(secret or "only-for-development").encode(),
        dev=dev,
        origins=os.environ.get("POINTSWALA_ORIGINS", origins).split(","),
    )
