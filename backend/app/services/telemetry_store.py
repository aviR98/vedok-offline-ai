"""Bounded, zero-PII anonymous telemetry aggregation store."""

from __future__ import annotations

import statistics
import threading
from collections import deque
from datetime import UTC, datetime
from typing import Protocol

from app.schemas.manifest import Platform
from app.schemas.telemetry import (
    BenchmarkSubmission,
    RamBucket,
    TelemetryBucketSummary,
    TelemetrySummaryResponse,
)

BucketKey = tuple[str, str, Platform, RamBucket]
SampleTuple = tuple[float, float, int | None]


def ram_bucket_for_mb(ram_mb: int) -> RamBucket:
    """Coarsen device RAM into coarse buckets to prevent device fingerprinting."""
    if ram_mb < 4_096:
        return "<4GB"
    if ram_mb < 6_144:
        return "4-6GB"
    if ram_mb < 8_192:
        return "6-8GB"
    if ram_mb < 12_288:
        return "8-12GB"
    return "12GB+"


def _quartiles(values: list[float]) -> tuple[float, float, float]:
    if len(values) == 1:
        val = round(values[0], 2)
        return val, val, val
    q1, q2, q3 = statistics.quantiles(values, n=4, method="inclusive")
    return round(q1, 2), round(q2, 2), round(q3, 2)


class TelemetryStore(Protocol):
    """Storage protocol so durable Redis/Postgres implementations can swap in cleanly."""

    persistence_mode: str

    def record(self, submission: BenchmarkSubmission) -> bool: ...

    def summary(
        self,
        *,
        platform: Platform | None = None,
        model_id: str | None = None,
    ) -> TelemetrySummaryResponse: ...


class InMemoryTelemetryStore:
    """Thread-safe bounded rolling-window aggregate store (no timestamps, IDs, or IPs)."""

    persistence_mode = "ephemeral-memory"

    def __init__(
        self,
        *,
        min_bucket_samples: int = 5,
        max_buckets: int = 256,
        max_samples_per_bucket: int = 500,
    ) -> None:
        self._min_bucket_samples = min_bucket_samples
        self._max_buckets = max_buckets
        self._max_samples_per_bucket = max_samples_per_bucket
        self._lock = threading.Lock()
        self._buckets: dict[BucketKey, deque[SampleTuple]] = {}

    def record(self, submission: BenchmarkSubmission) -> bool:
        key: BucketKey = (
            submission.model_id,
            submission.quant,
            submission.platform,
            ram_bucket_for_mb(submission.device_ram_mb),
        )
        sample: SampleTuple = (
            float(submission.tokens_per_sec),
            float(submission.ttft_ms),
            submission.peak_ram_mb,
        )
        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                if len(self._buckets) >= self._max_buckets:
                    return False
                bucket = deque(maxlen=self._max_samples_per_bucket)
                self._buckets[key] = bucket
            bucket.append(sample)
        return True

    def summary(
        self,
        *,
        platform: Platform | None = None,
        model_id: str | None = None,
    ) -> TelemetrySummaryResponse:
        with self._lock:
            snapshot = [
                (key, list(samples))
                for key, samples in self._buckets.items()
                if (platform is None or key[2] == platform)
                and (model_id is None or key[0] == model_id)
            ]

        summaries: list[TelemetryBucketSummary] = []
        total_samples = 0
        for (b_model_id, quant, b_platform, ram_bucket), samples in sorted(snapshot):
            count = len(samples)
            if count < self._min_bucket_samples:
                continue
            tps_values = [s[0] for s in samples]
            ttft_values = [s[1] for s in samples]
            peak_ram_values = [float(s[2]) for s in samples if s[2] is not None]
            p25_tps, med_tps, p75_tps = _quartiles(tps_values)
            med_ttft = round(statistics.median(ttft_values), 2)
            med_peak_ram = round(statistics.median(peak_ram_values), 1) if peak_ram_values else None
            total_samples += count
            summaries.append(
                TelemetryBucketSummary(
                    model_id=b_model_id,
                    quant=quant,
                    platform=b_platform,
                    ram_bucket=ram_bucket,
                    sample_count=count,
                    median_tokens_per_sec=med_tps,
                    p25_tokens_per_sec=p25_tps,
                    p75_tokens_per_sec=p75_tps,
                    median_ttft_ms=med_ttft,
                    median_peak_ram_mb=med_peak_ram,
                )
            )

        return TelemetrySummaryResponse(
            generated_at=datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            min_bucket_samples=self._min_bucket_samples,
            persistence=self.persistence_mode,
            total_samples=total_samples,
            buckets=summaries,
        )
