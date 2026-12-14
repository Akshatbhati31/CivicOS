"""SQLAlchemy engine, declarative base and request-scoped sessions.

Neon connection strings are accepted in their normal ``postgresql://`` form and
normalised to the psycopg v3 SQLAlchemy dialect. SQLite is supported for local
tests only; production is Neon PostgreSQL.
"""

from __future__ import annotations

import logging
from collections.abc import Generator
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Single declarative base shared by every database model."""


def normalize_database_url(url: str) -> str:
    """Return a psycopg-compatible SQLAlchemy URL without logging credentials."""

    cleaned = url.strip()
    if not cleaned:
        return ""
    if cleaned.startswith("postgres://"):
        cleaned = "postgresql+psycopg://" + cleaned[len("postgres://") :]
    elif cleaned.startswith("postgresql://"):
        cleaned = "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    elif cleaned.startswith("postgresql+asyncpg://"):
        raise ValueError(
            "This backend uses SQLAlchemy's synchronous psycopg driver. "
            "Replace postgresql+asyncpg:// with postgresql:// in DATABASE_URL."
        )

    if "neon.tech" in cleaned and "sslmode=" not in cleaned:
        separator = "&" if "?" in cleaned else "?"
        cleaned = f"{cleaned}{separator}sslmode=require"
    return cleaned


def _create_engine(url: str) -> Engine:
    normalized = normalize_database_url(url)
    if normalized.startswith("sqlite"):
        return create_engine(
            normalized,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )
    return create_engine(
        normalized,
        pool_pre_ping=True,
        pool_recycle=1800,
        pool_size=5,
        max_overflow=10,
    )


_settings = get_settings()
DATABASE_URL = normalize_database_url(_settings.database_url)
engine: Engine | None = _create_engine(DATABASE_URL) if DATABASE_URL else None
SessionLocal = (
    sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    """Yield one session per request and always roll back on failure."""

    if SessionLocal is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Database persistence is not configured. Set DATABASE_URL to a "
                "Neon PostgreSQL connection string on the backend."
            ),
        )
    session = SessionLocal()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database(probe: bool = True) -> dict[str, Any]:
    """Return safe database readiness details; never include the connection URL."""

    settings = get_settings()
    if not settings.database_configured or engine is None:
        return {
            "provider": "neon-postgresql",
            "configured": False,
            "status": "not_configured",
            "detail": "Set DATABASE_URL on the backend to enable persistence.",
        }

    if not probe:
        return {
            "provider": "neon-postgresql",
            "configured": True,
            "status": "configured",
            "detail": "Pass ?probe=true to test connectivity.",
        }

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {
            "provider": "neon-postgresql",
            "configured": True,
            "status": "reachable",
            "detail": "Neon PostgreSQL accepted the server-side connection.",
        }
    except SQLAlchemyError as error:
        logger.warning("Database readiness probe failed: %s", type(error).__name__)
        return {
            "provider": "neon-postgresql",
            "configured": True,
            "status": "unreachable",
            "detail": f"Neon PostgreSQL could not be reached ({type(error).__name__}).",
        }
