"""GET /health endpoint."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from app.config import Settings
from app.schemas.health import HealthResponse
from app.services.catalog import CatalogState


def _get_settings(request: Request) -> Settings:
    return request.app.state.settings


def _get_catalog(request: Request) -> CatalogState:
    return request.app.state.catalog


SettingsDep = Annotated[Settings, Depends(_get_settings)]
CatalogDep = Annotated[CatalogState, Depends(_get_catalog)]


def build_health_router() -> APIRouter:
    router = APIRouter(tags=["health"])

    @router.get("/health", max_body_size=0)
    def health_check(
        response: Response,
        settings: SettingsDep,
        catalog: CatalogDep,
    ) -> HealthResponse:
        response.headers["Cache-Control"] = "no-store"
        healthy = catalog.manifest_loaded and catalog.packs_loaded
        return HealthResponse(
            status="ok" if healthy else "degraded",
            version=settings.app_version,
            env=settings.env,
            manifest_loaded=catalog.manifest_loaded,
            manifest_key_id=catalog.manifest.key_id if catalog.manifest else None,
            packs_loaded=catalog.packs_loaded,
            packs_key_id=catalog.packs.key_id if catalog.packs else None,
        )

    return router
