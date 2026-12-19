"""GET /v1/models/manifest endpoint returning unmodified signed payload + optional filter."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response
from slowapi import Limiter

from app.schemas.manifest import Platform, SignedManifestResponse
from app.services.catalog import CatalogState, compute_manifest_filter


def build_models_router(limiter: Limiter) -> APIRouter:
    router = APIRouter(prefix="/v1/models", tags=["models"])

    @router.get("/manifest", max_body_size=0)
    @limiter.limit("60/minute")
    def get_model_manifest(
        request: Request,
        response: Response,
        ram_mb: Annotated[int | None, Query(ge=512, le=65_536)] = None,
        platform: Annotated[Platform | None, Query()] = None,
    ) -> SignedManifestResponse:
        catalog: CatalogState = request.app.state.catalog
        if catalog.manifest is None:
            raise HTTPException(status_code=503, detail="catalog_unavailable")

        response.headers["Cache-Control"] = "public, max-age=300"
        filter_info = compute_manifest_filter(
            catalog.manifest.payload,
            ram_mb=ram_mb,
            platform=platform,
        )
        return catalog.manifest.model_copy(update={"filter": filter_info})

    return router
