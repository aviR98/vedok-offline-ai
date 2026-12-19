"""GET /v1/app/version endpoint for lightweight mobile update and catalog checks."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from slowapi import Limiter

from app.config import Settings
from app.schemas.version import AppVersionResponse
from app.services.catalog import CatalogState


def build_version_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/app", tags=["version"])

    @router.get("/version", max_body_size=0)
    @limiter.limit("60/minute")
    def get_app_version(request: Request, response: Response) -> AppVersionResponse:
        settings: Settings = request.app.state.settings
        catalog: CatalogState = request.app.state.catalog
        manifest_payload = catalog.manifest.payload if catalog.manifest is not None else None
        packs_payload = catalog.packs.payload if catalog.packs is not None else None

        response.headers["Cache-Control"] = "public, max-age=300"
        return AppVersionResponse(
            min_supported_app_version=(
                manifest_payload.min_supported_app_version
                if manifest_payload and manifest_payload.min_supported_app_version
                else settings.min_supported_app_version
            ),
            latest_app_version=(
                manifest_payload.latest_app_version
                if manifest_payload and manifest_payload.latest_app_version
                else settings.latest_app_version
            ),
            force_update_url=(manifest_payload.force_update_url if manifest_payload else None),
            manifest_version=(manifest_payload.manifest_version if manifest_payload else None),
            manifest_expires_at=(manifest_payload.expires_at if manifest_payload else None),
            packs_version=(packs_payload.packs_version if packs_payload else None),
            packs_expires_at=(packs_payload.expires_at if packs_payload else None),
            key_ids=list(catalog.active_key_ids),
        )

    return router
