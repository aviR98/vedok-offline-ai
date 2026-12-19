"""GET /health, /health/live, and /health/ready endpoints."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status

from app.config import Settings
from app.limiter import check_rate_limit_backend
from app.schemas.health import HealthResponse, LivenessResponse
from app.services.catalog import CatalogState
from app.services.telemetry_store import TelemetryStore


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_catalog(request: Request) -> CatalogState:
    return request.app.state.catalog


def _get_telemetry_store(request: Request) -> TelemetryStore:
    return request.app.state.telemetry_store


SettingsDep = Annotated[Settings, Depends(_get_settings)]
CatalogDep = Annotated[CatalogState, Depends(_get_catalog)]
TelemetryStoreDep = Annotated[TelemetryStore, Depends(_get_telemetry_store)]


def _evaluate_readiness(
    request: Request,
    response: Response,
    settings: Settings,
    catalog: CatalogState,
    store: TelemetryStore,
) -> HealthResponse:
    now = datetime.now(UTC)
    manifest_ttl = catalog.manifest_ttl_seconds(now=now)
    packs_ttl = catalog.packs_ttl_seconds(now=now)
    manifest_expired = catalog.manifest_is_expired(now=now)
    packs_expired = catalog.packs_is_expired(now=now)
    any_expired = manifest_expired or packs_expired
    rate_limit_ok = check_rate_limit_backend(request.app.state.limiter, settings)
    telemetry_ok = store.health_check()
    bucket_util = store.bucket_utilization()

    healthy = (
        catalog.manifest_loaded
        and catalog.packs_loaded
        and not any_expired
        and rate_limit_ok
        and telemetry_ok
    )
    response.headers["Cache-Control"] = "no-store"
    if not healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if healthy else "degraded",
        version=settings.app_version,
        env=settings.env,
        manifest_loaded=catalog.manifest_loaded,
        manifest_key_id=catalog.manifest.key_id if catalog.manifest else None,
        manifest_expires_at=(
            catalog.manifest.payload.expires_at if catalog.manifest is not None else None
        ),
        manifest_ttl_seconds=manifest_ttl,
        manifest_is_expired=manifest_expired,
        packs_loaded=catalog.packs_loaded,
        packs_key_id=catalog.packs.key_id if catalog.packs else None,
        packs_expires_at=catalog.packs.payload.expires_at if catalog.packs is not None else None,
        packs_ttl_seconds=packs_ttl,
        packs_is_expired=packs_expired,
        is_expired=any_expired,
        rate_limit_backend_ok=rate_limit_ok,
        telemetry_backend_ok=telemetry_ok,
        telemetry_bucket_utilization=bucket_util,
    )


def build_health_router() -> APIRouter:
    router = APIRouter(tags=["health"])

    @router.get("/health", max_body_size=0)
    def health_check(
        request: Request,
        response: Response,
        settings: SettingsDep,
        catalog: CatalogDep,
        store: TelemetryStoreDep,
    ) -> HealthResponse:
        return _evaluate_readiness(request, response, settings, catalog, store)

    @router.get("/health/ready", max_body_size=0)
    def readiness_check(
        request: Request,
        response: Response,
        settings: SettingsDep,
        catalog: CatalogDep,
        store: TelemetryStoreDep,
    ) -> HealthResponse:
        return _evaluate_readiness(request, response, settings, catalog, store)

    @router.get("/health/live", max_body_size=0)
    def liveness_check(response: Response) -> LivenessResponse:
        response.headers["Cache-Control"] = "no-store"
        return LivenessResponse()

    return router
