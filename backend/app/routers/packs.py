"""GET /v1/packs endpoint returning unmodified signed Life Packs payload + optional filter."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response
from slowapi import Limiter

from app.schemas.manifest import SEMVER_PATTERN, Platform
from app.schemas.packs import SignedPacksResponse
from app.services.catalog import CatalogState, compute_packs_filter


def build_packs_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/packs", tags=["packs"])

    @router.get("", max_body_size=0, response_model_exclude_unset=True)
    @limiter.limit("60/minute")
    def get_life_packs(
        request: Request,
        response: Response,
        platform: Annotated[Platform | None, Query()] = None,
        category: Annotated[str | None, Query(max_length=40, pattern=r"^[a-z0-9-]+$")] = None,
        app_version: Annotated[
            str | None, Query(min_length=5, max_length=24, pattern=SEMVER_PATTERN)
        ] = None,
    ) -> SignedPacksResponse:
        catalog: CatalogState = request.app.state.catalog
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

        response.headers["Cache-Control"] = "public, max-age=300"
        response.headers["X-Catalog-Expires-At"] = expires_at
        if ttl is not None:
            response.headers["X-Catalog-TTL-Seconds"] = str(ttl)
        filter_info = compute_packs_filter(
            catalog.packs.payload,
            platform=platform,
            category=category,
            app_version=app_version,
        )
        return catalog.packs.model_copy(update={"filter": filter_info})

    return router
