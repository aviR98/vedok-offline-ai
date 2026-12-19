"""Anonymous opt-in telemetry benchmark endpoints."""

from __future__ import annotations

import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from slowapi import Limiter

from app.observability import AppMetrics
from app.schemas.manifest import Platform
from app.schemas.telemetry import (
    BenchmarkAcceptedResponse,
    BenchmarkSubmission,
    RamBucket,
    TelemetrySort,
    TelemetrySummaryResponse,
)
from app.services.catalog import CatalogState
from app.services.telemetry_store import TelemetryStore

logger = logging.getLogger("vedok.telemetry")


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
        if catalog.manifest_is_expired():
            raise HTTPException(
                status_code=503,
                detail="catalog_expired",
                headers={"Cache-Control": "no-store", "X-Catalog-Expired": "true"},
            )

        model = catalog.manifest_models_by_id.get(submission.model_id)
        if model is None:
            raise HTTPException(status_code=422, detail="unknown_model_id")
        if submission.quant != model.quant:
            raise HTTPException(status_code=422, detail="invalid_quant_for_model")
        if (
            submission.context_length is not None
            and submission.context_length > model.context_length
        ):
            raise HTTPException(status_code=422, detail="context_length_exceeds_model_max")

        store: TelemetryStore = request.app.state.telemetry_store
        if not store.record(submission):
            metrics: AppMetrics | None = getattr(request.app.state, "metrics", None)
            if metrics is not None:
                metrics.inc_telemetry_dropped()
            logger.warning(
                "telemetry_dropped reason=bucket_capacity_exceeded model_id=%s",
                submission.model_id,
                extra={
                    "event": "telemetry_dropped",
                    "reason": "bucket_capacity_exceeded",
                    "model_id": submission.model_id,
                },
            )
            raise HTTPException(
                status_code=status.HTTP_507_INSUFFICIENT_STORAGE,
                detail="telemetry_capacity_exceeded",
            )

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
        quant: Annotated[
            str | None,
            Query(min_length=1, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$"),
        ] = None,
        ram_bucket: Annotated[RamBucket | None, Query()] = None,
        os_major: Annotated[
            str | None,
            Query(max_length=16, pattern=r"^[0-9]{1,3}(\.[0-9]{1,2})?$"),
        ] = None,
        context_length: Annotated[int | None, Query(ge=256, le=32_768)] = None,
        min_samples: Annotated[int | None, Query(ge=5, le=1_000)] = None,
        sort: Annotated[TelemetrySort, Query()] = "default",
        limit: Annotated[int | None, Query(ge=1, le=256)] = None,
    ) -> TelemetrySummaryResponse:
        store: TelemetryStore = request.app.state.telemetry_store
        response.headers["Cache-Control"] = "public, max-age=60"
        return store.summary(
            platform=platform,
            model_id=model_id,
            quant=quant,
            ram_bucket=ram_bucket,
            os_major=os_major,
            context_length=context_length,
            min_samples=min_samples,
            sort=sort,
            limit=limit,
        )

    return router
