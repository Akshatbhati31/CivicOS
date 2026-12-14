"""CivicOS FastAPI application.

Run locally:
    uvicorn app.main:app --reload --port 8000

The API is useful without credentials: analysis falls back to a deterministic
rules engine, the optimizer always runs real OR-Tools CP-SAT, and database
persistence is optional. Neon PostgreSQL, Gemini and JWT are configured entirely
on the server and reported honestly through the health endpoints.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import AsyncIterator

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from .classifier import classify_report
from .config import get_settings
from .db.session import check_database
from .gemini import analyze_with_gemini, explain_plan
from .optimizer import ai_explanation_payload, solve_optimizer
from .routers import auth, complaints, users
from .schemas import (
    AnalyzeResponse,
    HealthResponse,
    IntegrationStatusOut,
    OptimizerRequest,
    OptimizerResponse,
)

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Probe Neon once at startup without blocking the app from serving."""

    if settings.database_configured:
        probe = await run_in_threadpool(check_database, True)
        app.state.database_probe = probe
        if probe.get("status") == "reachable":
            logger.info("Neon PostgreSQL is reachable.")
        else:
            logger.warning(
                "Neon PostgreSQL readiness probe: %s", probe.get("status")
            )
    else:
        app.state.database_probe = check_database(False)
        logger.info(
            "DATABASE_URL is not set; database-backed routes will return 503."
        )
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description=(
        "Deterministic civic report triage, JWT authentication and an OR-Tools "
        "CP-SAT resource optimizer backed by Neon PostgreSQL. Gemini is optional; "
        "the API labels fallback and simulated sources."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(
    request: Request, exc: SQLAlchemyError
) -> JSONResponse:
    """Translate database failures into an honest 503 instead of a stack trace."""

    logger.error(
        "Database error on %s %s: %s",
        request.method,
        request.url.path,
        type(exc).__name__,
    )
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "The Neon PostgreSQL database is unavailable. Check DATABASE_URL "
                "and database status, then retry."
            )
        },
    )


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(complaints.router)


def _auth_status() -> dict[str, object]:
    return {
        "provider": "jwt",
        "configured": settings.jwt_configured,
        "algorithm": settings.jwt_algorithm,
        "access_token_expire_minutes": settings.access_token_expire_minutes,
        "detail": (
            "Set JWT_SECRET_KEY on the backend to enable registration and login."
            if not settings.jwt_configured
            else "JWT bearer authentication is configured."
        ),
    }


@app.get("/", include_in_schema=False)
def root() -> dict[str, object]:
    return {
        "service": settings.app_name,
        "version": settings.version,
        "docs": "/docs",
        "health": "/api/health",
        "endpoints": [
            "/api/analyze",
            "/api/optimize",
            "/api/integrations/status",
            "/api/auth/register",
            "/api/auth/login",
            "/api/auth/me",
            "/api/users",
            "/api/complaints",
        ],
    }


@app.get("/api/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    database = check_database(probe=False)
    probe = getattr(request.app.state, "database_probe", None)
    if isinstance(probe, dict) and probe.get("configured"):
        database = probe
    degraded = settings.database_configured and database.get("status") not in {
        "reachable",
        "configured",
    }
    return HealthResponse(
        status="degraded" if degraded else "ok",
        service=settings.app_name,
        version=settings.version,
        demoMode=True,
        optimizer="ortools-cp-sat",
        ai={
            "provider": "gemini",
            "configured": settings.gemini_configured,
            "model": settings.gemini_model if settings.gemini_configured else None,
            "fallback": "demo-rules",
        },
        database=database,
        auth=_auth_status(),
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@app.get("/api/integrations/status", response_model=IntegrationStatusOut)
async def integrations_status(probe: bool = False) -> IntegrationStatusOut:
    database = (
        await run_in_threadpool(check_database, True)
        if probe
        else check_database(probe=False)
    )
    return IntegrationStatusOut(
        gemini={
            "configured": settings.gemini_configured,
            "provider": "gemini",
            "model": settings.gemini_model if settings.gemini_configured else None,
            "fallback": "demo-rules",
            "source_labels": ["gemini", "demo-rules"],
        },
        database=database,
        auth=_auth_status(),
        optimizer={
            "solver": "ortools-cp-sat",
            "time_limit_seconds": settings.optimizer_time_limit_seconds,
            "max_issues": settings.optimizer_max_issues,
        },
    )


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(
    description: str = Form(..., max_length=4000),
    category: str = Form("other"),
    address: str = Form(""),
    area: str = Form(""),
    severity_hint: str = Form("auto"),
    image: UploadFile | None = File(None),
) -> AnalyzeResponse:
    clean_description = description.strip()
    if len(clean_description) < 10:
        raise HTTPException(
            status_code=422,
            detail="Add at least 10 characters of description so the classifier has context.",
        )

    image_bytes: bytes | None = None
    image_mime: str | None = None
    if image is not None:
        if image.content_type not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
            raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, WebP or GIF image.")
        image_bytes = await image.read()
        if len(image_bytes) > settings.max_image_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Image exceeds the {settings.max_image_bytes // (1024 * 1024)} MB limit.",
            )
        image_mime = image.content_type

    if settings.gemini_configured:
        assessment = await analyze_with_gemini(
            description=clean_description,
            category=category,
            address=address.strip(),
            area=area.strip(),
            image_bytes=image_bytes,
            image_mime=image_mime,
        )
        if assessment:
            return AnalyzeResponse.model_validate(assessment)
        logger.info("Gemini analysis unavailable; returning deterministic demo classification.")

    fallback = classify_report(
        description=clean_description,
        category=category,
        address=address.strip(),
        area=area.strip(),
        has_image=image_bytes is not None,
    )
    return AnalyzeResponse.model_validate(fallback)


@app.post("/api/optimize", response_model=OptimizerResponse)
async def optimize(request: OptimizerRequest) -> OptimizerResponse:
    if len(request.issues) > settings.optimizer_max_issues:
        raise HTTPException(
            status_code=413,
            detail=(
                f"The request contains {len(request.issues)} work orders; "
                f"the configured maximum is {settings.optimizer_max_issues}."
            ),
        )

    try:
        result = await run_in_threadpool(
            solve_optimizer,
            request.issues,
            request.config,
            request.availableTeams,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except RuntimeError as error:
        logger.exception("CP-SAT failed to produce a plan")
        raise HTTPException(status_code=503, detail=str(error)) from error

    candidates = [issue for issue in request.issues if issue.status != "Resolved"]
    ai_explanation = None
    ai_status = "not_configured"
    if settings.gemini_configured:
        if request.explainWithGemini and result.selected:
            ai_explanation = await explain_plan(ai_explanation_payload(result, candidates))
            ai_status = "ok" if ai_explanation else "failed"
        else:
            ai_status = "skipped"

    return result.model_copy(
        update={"aiExplanation": ai_explanation, "aiStatus": ai_status}
    )
