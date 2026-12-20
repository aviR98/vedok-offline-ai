"""FastAPI application factory and module-level ASGI entrypoint."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded

from app.config import Settings
from app.limiter import create_limiter, rate_limit_exceeded_handler
from app.middleware import (
    SecurityHeadersMiddleware,
    build_http_exception_handler,
    build_unhandled_exception_handler,
    build_validation_error_handler,
)
from app.observability import AppMetrics, configure_logging
from app.routers.health import build_health_router
from app.routers.issues import build_issues_router
from app.routers.models import build_models_router
from app.routers.packs import build_packs_router
from app.routers.telemetry import build_telemetry_router
from app.routers.version import build_version_router
from app.services.catalog import load_catalog_state
from app.services.telemetry_store import create_telemetry_store


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construct a configured FastAPI app instance (isolated per test or worker)."""
    cfg = settings or Settings()
    configure_logging("INFO")
    is_production = cfg.env == "production"
    allowed_origins = cfg.parsed_allowed_origins()
    limiter = create_limiter(cfg)
    metrics = AppMetrics()

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        if getattr(application.state, "catalog", None) is None:
            application.state.catalog = load_catalog_state(cfg, metrics=metrics)
        yield

    app = FastAPI(
        title="Vedok Offline AI API",
        version=cfg.app_version,
        docs_url=None if is_production else "/docs",
        redoc_url=None if is_production else "/redoc",
        openapi_url=None if is_production else "/openapi.json",
        max_body_size=cfg.max_body_bytes,
        lifespan=lifespan,
    )

    app.state.settings = cfg
    app.state.limiter = limiter
    app.state.metrics = metrics
    app.state.catalog = load_catalog_state(cfg, metrics=metrics)
    app.state.telemetry_store = create_telemetry_store(cfg)

    app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
    app.add_exception_handler(
        RequestValidationError,
        build_validation_error_handler(is_production=is_production),
    )
    app.add_exception_handler(
        HTTPException,
        build_http_exception_handler(is_production=is_production),
    )
    app.add_exception_handler(
        Exception,
        build_unhandled_exception_handler(is_production=is_production),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID", "If-None-Match"],
        expose_headers=[
            "X-Request-ID",
            "ETag",
            "X-Catalog-Expires-At",
            "X-Catalog-TTL-Seconds",
        ],
        max_age=600,
    )
    app.add_middleware(SecurityHeadersMiddleware, is_production=is_production)

    app.include_router(build_health_router())
    app.include_router(build_version_router(limiter))
    app.include_router(build_models_router(limiter))
    app.include_router(build_packs_router(limiter))
    app.include_router(build_telemetry_router(limiter, max_body_bytes=cfg.telemetry_max_body_bytes))
    app.include_router(build_issues_router(limiter, max_body_bytes=cfg.issue_report_max_body_bytes))
    return app


app = create_app()
