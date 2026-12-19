"""GET /v1/packs endpoint returning unmodified signed Life Packs payload + optional filter."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from slowapi import Limiter

from app.schemas.manifest import SEMVER_PATTERN, Platform
from app.schemas.packs import SignedPacksResponse
from app.services.catalog import (
    CatalogState,
    compute_etag,
    compute_packs_filter,
    if_none_match_hit,
)

PACKS_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=600"


def _require_fresh_packs(catalog: CatalogState) -> tuple[SignedPacksResponse, int | None]:
    if catalog.packs is None:
        raise HTTPException(status_code=503, detail="catalog_unavailable")
    ttl = catalog.packs_ttl_seconds()
    expires_at = catalog.packs.payload.expires_at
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
    return catalog.packs, ttl


def build_packs_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/packs", tags=["packs"])

    @router.get(
        "",
        max_body_size=0,
        response_model=SignedPacksResponse,
        response_model_exclude_unset=True,
    )
    @limiter.limit("60/minute")
    def get_life_packs(
        request: Request,
        response: Response,
        platform: Annotated[Platform | None, Query()] = None,
        category: Annotated[
            str | None, Query(min_length=1, max_length=40, pattern=r"^[a-z0-9-]+$")
        ] = None,
        app_version: Annotated[
            str | None, Query(min_length=5, max_length=24, pattern=SEMVER_PATTERN)
        ] = None,
    ) -> Any:
        packs, ttl = _require_fresh_packs(request.app.state.catalog)
        variant = (
            ""
            if (platform is None and category is None and app_version is None)
            else f"platform={platform}|category={category}|app={app_version}"
        )
        etag = compute_etag(packs.signature, variant=variant)
        headers: dict[str, str] = {
            "Cache-Control": PACKS_CACHE_CONTROL,
            "ETag": etag,
            "X-Catalog-Expires-At": packs.payload.expires_at,
        }
        if ttl is not None:
            headers["X-Catalog-TTL-Seconds"] = str(ttl)

        if if_none_match_hit(request.headers.get("if-none-match"), etag):
            return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)

        for key, value in headers.items():
            response.headers[key] = value
        filter_info = compute_packs_filter(
            packs.payload,
            platform=platform,
            category=category,
            app_version=app_version,
        )
        return packs.model_copy(update={"filter": filter_info})

    return router
