"""GET /v1/models/manifest endpoint returning unmodified signed payload + optional filter."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response
from slowapi import Limiter

from app.schemas.manifest import SEMVER_PATTERN, Platform, SignedManifestResponse
from app.services.catalog import CatalogState, compute_manifest_filter


def build_models_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/models", tags=["models"])

    @router.get("/manifest", max_body_size=0, response_model_exclude_unset=True)
    @limiter.limit("60/minute")
    def get_model_manifest(
        request: Request,
        response: Response,
        ram_mb: Annotated[int | None, Query(ge=512, le=65_536)] = None,
        platform: Annotated[Platform | None, Query()] = None,
        app_version: Annotated[
            str | None, Query(min_length=5, max_length=24, pattern=SEMVER_PATTERN)
        ] = None,
    ) -> SignedManifestResponse:
        catalog: CatalogState = request.app.state.catalog
        if catalog.manifest is None:
            raise HTTPException(status_code=503, detail="catalog_unavailable")

        ttl = catalog.manifest_ttl_seconds()
        expires_at = catalog.manifest.payload.expires_at
        if ttl is not None and ttl <= 0:
            raise HTTPException(
                status_code=503,
                detail="catalog_expired",
                headers={
                    "Cache-Control": "no-store",
                    "X-Catalog-Expires-At": expires_at,
                    "X-Catalog-TTL-Seconds": str(ttl),
                    "X-Catalog-Expired": "true",
                },
            )

        response.headers["Cache-Control"] = "public, max-age=300"
        response.headers["X-Catalog-Expires-At"] = expires_at
        if ttl is not None:
            response.headers["X-Catalog-TTL-Seconds"] = str(ttl)
        filter_info = compute_manifest_filter(
            catalog.manifest.payload,
            ram_mb=ram_mb,
            platform=platform,
            app_version=app_version,
        )
        return catalog.manifest.model_copy(update={"filter": filter_info})

    return router
