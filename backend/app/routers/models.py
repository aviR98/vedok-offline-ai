"""GET /v1/models/manifest endpoint returning unmodified signed payload + optional filter."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from slowapi import Limiter

from app.schemas.manifest import SEMVER_PATTERN, Platform, SignedManifestResponse
from app.services.catalog import (
    CatalogState,
    compute_etag,
    compute_manifest_filter,
    if_none_match_hit,
)

CATALOG_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=600"


def build_models_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/models", tags=["models"])

    @router.get(
        "/manifest",
        max_body_size=0,
        response_model=SignedManifestResponse,
        response_model_exclude_unset=True,
    )
    @limiter.limit("60/minute")
    def get_model_manifest(
        request: Request,
        response: Response,
        ram_mb: Annotated[int | None, Query(ge=512, le=65_536)] = None,
        platform: Annotated[Platform | None, Query()] = None,
        app_version: Annotated[
            str | None, Query(min_length=5, max_length=24, pattern=SEMVER_PATTERN)
        ] = None,
    ) -> Any:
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

        variant = (
            ""
            if (ram_mb is None and platform is None and app_version is None)
            else f"ram={ram_mb}|platform={platform}|app={app_version}"
        )
        etag = compute_etag(catalog.manifest.signature, variant=variant)
        headers: dict[str, str] = {
            "Cache-Control": CATALOG_CACHE_CONTROL,
            "ETag": etag,
            "X-Catalog-Expires-At": expires_at,
        }
        if ttl is not None:
            headers["X-Catalog-TTL-Seconds"] = str(ttl)

        if if_none_match_hit(request.headers.get("if-none-match"), etag):
            return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)

        for key, value in headers.items():
            response.headers[key] = value
        filter_info = compute_manifest_filter(
            catalog.manifest.payload,
            ram_mb=ram_mb,
            platform=platform,
            app_version=app_version,
        )
        return catalog.manifest.model_copy(update={"filter": filter_info})

    return router
