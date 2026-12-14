"""Runtime configuration for the CivicOS API.

Neon PostgreSQL, Gemini and JWT are configured entirely on the server. The
application still starts without credentials so the deterministic demo and
OR-Tools optimizer remain usable offline; database-backed routes return 503
until DATABASE_URL is configured.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _float_env(name: str, default: float) -> float:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _csv_env(name: str, default: str) -> tuple[str, ...]:
    values = tuple(
        value.strip() for value in os.getenv(name, default).split(",") if value.strip()
    )
    return values


@dataclass(frozen=True)
class Settings:
    app_name: str
    version: str
    gemini_api_key: str
    gemini_model: str
    database_url: str
    jwt_secret_key: str
    jwt_algorithm: str
    access_token_expire_minutes: int
    cors_origins: tuple[str, ...]
    cors_origin_regex: str | None
    optimizer_time_limit_seconds: float
    optimizer_max_issues: int
    max_image_bytes: int

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def database_configured(self) -> bool:
        return bool(self.database_url.strip())

    @property
    def jwt_configured(self) -> bool:
        return bool(self.jwt_secret_key.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    origins = _csv_env(
        "CORS_ORIGINS",
        (
            "http://localhost:5173,http://127.0.0.1:5173,"
            "http://localhost:4173,http://127.0.0.1:4173"
        ),
    )
    return Settings(
        app_name="CivicOS City Intelligence API",
        version="1.1.0",
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        database_url=os.getenv("DATABASE_URL", "").strip(),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", "").strip(),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256").strip() or "HS256",
        access_token_expire_minutes=max(
            5, _int_env("ACCESS_TOKEN_EXPIRE_MINUTES", 24 * 60)
        ),
        cors_origins=origins or ("http://localhost:5173",),
        cors_origin_regex=os.getenv("CORS_ORIGIN_REGEX", "").strip() or None,
        optimizer_time_limit_seconds=max(
            1.0, _float_env("OPTIMIZER_TIME_LIMIT_SECONDS", 8.0)
        ),
        optimizer_max_issues=max(1, _int_env("OPTIMIZER_MAX_ISSUES", 500)),
        max_image_bytes=max(1024, _int_env("MAX_IMAGE_BYTES", 8 * 1024 * 1024)),
    )
