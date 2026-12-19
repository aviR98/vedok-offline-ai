"""GET /v1/packs and GET /v1/packs/{pack_id}/preview endpoints."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Path, Query, Request, Response, status
from slowapi import Limiter

from app.schemas.manifest import SEMVER_PATTERN, Platform
from app.schemas.packs import (
    PACK_ID_PATTERN,
    PackPreviewResponse,
    SignedPacksResponse,
)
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
        category: Annotated[str | None, Query(max_length=40, pattern=r"^[a-z0-9-]+$")] = None,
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

    @router.get(
        "/{pack_id}/preview",
        max_body_size=0,
        response_model=PackPreviewResponse,
    )
    @limiter.limit("60/minute")
    def get_life_pack_preview(
        request: Request,
        response: Response,
        pack_id: Annotated[str, Path(min_length=1, max_length=64, pattern=PACK_ID_PATTERN)],
    ) -> Any:
        packs, ttl = _require_fresh_packs(request.app.state.catalog)
        pack = next((item for item in packs.payload.packs if item.id == pack_id), None)
        if pack is None:
            raise HTTPException(status_code=404, detail="pack_not_found")

        etag = compute_etag(packs.signature, variant=f"preview={pack_id}")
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
        return PackPreviewResponse(
            id=pack.id,
            title=pack.title,
            summary=pack.summary,
            category=pack.category,
            license=pack.license,
            size_bytes=pack.size_bytes,
            recommended_model_id=pack.recommended_model_id,
            min_app_version=pack.min_app_version,
            status=pack.status,
            version=pack.version,
            updated_at=pack.updated_at,
            entry_count=pack.entry_count,
            languages=list(pack.languages),
            topics=list(pack.topics),
            source_url=pack.source_url,
            preview_entries=list(pack.preview_entries[:3]),
        )

    return router
