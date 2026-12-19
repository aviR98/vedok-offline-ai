"""Anonymous opt-in telemetry benchmark endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from slowapi import Limiter

from app.schemas.manifest import Platform
from app.schemas.telemetry import (
    BenchmarkAcceptedResponse,
    BenchmarkSubmission,
    TelemetrySummaryResponse,
)
from app.services.catalog import CatalogState
from app.services.telemetry_store import TelemetryStore


def build_telemetry_router(limiter: Limiter, *, max_body_bytes: int) -> APIRouter:
    router = APIRouter(prefix="/v1/telemetry", tags=["telemetry"])

    @router.post(
        "/benchmarks",
        status_code=status.HTTP_202_ACCEPTED,
        max_body_size=max_body_bytes,
    )
    @limiter.limit("10/minute")
    def submit_benchmark(
        request: Request,
        response: Response,
        submission: BenchmarkSubmission,
    ) -> BenchmarkAcceptedResponse:
        catalog: CatalogState = request.app.state.catalog
        if not catalog.manifest_loaded:
            raise HTTPException(status_code=503, detail="catalog_unavailable")

        if submission.model_id not in catalog.manifest_model_ids:
            raise HTTPException(status_code=422, detail="unknown_model_id")

        store: TelemetryStore = request.app.state.telemetry_store
        store.record(submission)
        response.headers["Cache-Control"] = "no-store"
        return BenchmarkAcceptedResponse()

    @router.get("/summary", max_body_size=0)
    @limiter.limit("60/minute")
    def get_telemetry_summary(
        request: Request,
        response: Response,
        platform: Annotated[Platform | None, Query()] = None,
        model_id: Annotated[
            str | None,
            Query(max_length=64, pattern=r"^[a-zA-Z0-9._-]+$"),
        ] = None,
    ) -> TelemetrySummaryResponse:
        store: TelemetryStore = request.app.state.telemetry_store
        response.headers["Cache-Control"] = "public, max-age=60"
        return store.summary(platform=platform, model_id=model_id)

    return router
