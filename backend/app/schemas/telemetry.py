"""Anonymous opt-in benchmark telemetry schemas."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.manifest import SEMVER_PATTERN, Platform

RamBucket = Literal["<4GB", "4-6GB", "6-8GB", "8-12GB", "12GB+"]
TelemetrySort = Literal[
    "default",
    "sample_count_desc",
    "median_tps_desc",
    "robust_tps_desc",
    "median_ttft_asc",
    "failure_rate_asc",
    "oom_rate_asc",
]
TelemetryOutcome = Literal[
    "ok",
    "oom",
    "load_failed",
    "corrupt_file",
    "thermal_throttle",
    "truncated",
]
TelemetryErrorCode = Literal[
    "out_of_memory",
    "model_load_failed",
    "checksum_mismatch",
    "corrupt_gguf",
    "download_failed",
    "context_init_failed",
    "thermal_throttled",
    "generation_truncated",
    "unknown_runtime_error",
]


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
    app_version: str | None = Field(
        default=None, min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    device_ram_mb: int = Field(ge=512, le=65_536)
    outcome: TelemetryOutcome = "ok"
    error_code: TelemetryErrorCode | None = None
    tokens_per_sec: float | None = Field(default=None, gt=0, le=500, allow_inf_nan=False)
    ttft_ms: float | None = Field(default=None, gt=0, le=60_000, allow_inf_nan=False)
    peak_ram_mb: int | None = Field(default=None, ge=64, le=65_536)
    context_length: int | None = Field(default=None, ge=256, le=32_768)

    @model_validator(mode="after")
    def _require_perf_metrics_when_ok(self) -> BenchmarkSubmission:
        if self.outcome == "ok" and (self.tokens_per_sec is None or self.ttft_ms is None):
            raise ValueError("tokens_per_sec and ttft_ms are required when outcome is 'ok'.")
        return self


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
    median_tokens_per_sec: float | None = None
    p25_tokens_per_sec: float | None = None
    p75_tokens_per_sec: float | None = None
    trimmed_mean_tokens_per_sec: float | None = None
    mad_filtered_median_tokens_per_sec: float | None = None
    median_ttft_ms: float | None = None
    p75_ttft_ms: float | None = None
    trimmed_mean_ttft_ms: float | None = None
    mad_filtered_median_ttft_ms: float | None = None
    median_peak_ram_mb: float | None = None
    p95_peak_ram_mb: float | None = None
    outlier_count: int = Field(default=0, ge=0)
    oom_rate: float = Field(ge=0.0, le=1.0)
    failure_rate: float = Field(ge=0.0, le=1.0)


class TelemetrySummaryResponse(BaseModel):
    """Public aggregated benchmark summary."""

    schema_version: Literal["1"] = "1"
    generated_at: str
    min_bucket_samples: int
    persistence: str
    total_samples: int
    buckets: list[TelemetryBucketSummary]
