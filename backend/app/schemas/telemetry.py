"""Anonymous opt-in benchmark telemetry schemas."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.manifest import Platform

RamBucket = Literal["<4GB", "4-6GB", "6-8GB", "8-12GB", "12GB+"]


class BenchmarkSubmission(BaseModel):
    """Strictly allowlisted anonymous benchmark report (zero PII fields permitted)."""

    model_config = ConfigDict(extra="forbid", strict=True)

    opt_in: Literal[True]
    model_id: str = Field(min_length=1, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    quant: str = Field(min_length=1, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    platform: Platform
    os_major: str | None = Field(
        default=None, max_length=16, pattern=r"^[0-9]{1,3}(\.[0-9]{1,2})?$"
    )
    device_ram_mb: int = Field(ge=512, le=65_536)
    tokens_per_sec: float = Field(gt=0, le=500, allow_inf_nan=False)
    ttft_ms: float = Field(gt=0, le=60_000, allow_inf_nan=False)
    peak_ram_mb: int | None = Field(default=None, ge=64, le=65_536)
    context_length: int | None = Field(default=None, ge=256, le=32_768)


class BenchmarkAcceptedResponse(BaseModel):
    """Minimal acknowledgement with no echoed payload or tracking identifier."""

    accepted: Literal[True] = True


class TelemetryBucketSummary(BaseModel):
    """Aggregated k-anonymous benchmark statistics for one bucket."""

    model_id: str
    quant: str
    platform: Platform
    ram_bucket: RamBucket
    sample_count: int = Field(ge=1)
    median_tokens_per_sec: float
    p25_tokens_per_sec: float
    p75_tokens_per_sec: float
    median_ttft_ms: float
    median_peak_ram_mb: float | None = None


class TelemetrySummaryResponse(BaseModel):
    """Public aggregated benchmark summary."""

    schema_version: Literal["1"] = "1"
    generated_at: str
    min_bucket_samples: int
    persistence: str
    total_samples: int
    buckets: list[TelemetryBucketSummary]
