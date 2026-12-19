"""Bounded, zero-PII anonymous telemetry aggregation stores (memory + Redis)."""

from __future__ import annotations

import json
import statistics
import threading
from collections import deque
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any, Protocol, cast

from app.config import Settings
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


def _summarize_buckets(
    snapshot: Sequence[tuple[BucketKey, list[SampleTuple]]],
    *,
    min_bucket_samples: int,
    persistence_mode: str,
) -> TelemetrySummaryResponse:
    summaries: list[TelemetryBucketSummary] = []
    total_samples = 0
    for (b_model_id, quant, b_platform, ram_bucket), samples in sorted(snapshot):
        count = len(samples)
        if count < min_bucket_samples:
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
        min_bucket_samples=min_bucket_samples,
        persistence=persistence_mode,
        total_samples=total_samples,
        buckets=summaries,
    )


def _encode_bucket_key(key: BucketKey) -> str:
    model_id, quant, platform, ram_bucket = key
    return f"{model_id}|{quant}|{platform}|{ram_bucket}"


def _decode_bucket_key(raw: str) -> BucketKey | None:
    parts = raw.split("|")
    if len(parts) != 4:
        return None
    model_id, quant, platform, ram_bucket = parts
    if platform not in ("ios", "android"):
        return None
    if ram_bucket not in ("<4GB", "4-6GB", "6-8GB", "8-12GB", "12GB+"):
        return None
    return (model_id, quant, cast(Platform, platform), cast(RamBucket, ram_bucket))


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

        return _summarize_buckets(
            snapshot,
            min_bucket_samples=self._min_bucket_samples,
            persistence_mode=self.persistence_mode,
        )


def build_redis_client(
    redis_url: str,
    *,
    socket_timeout: float = 2.0,
    socket_connect_timeout: float = 2.0,
    ssl_cert_reqs: str = "required",
) -> Any:
    """Create a Redis client with explicit timeouts and TLS cert verification."""
    try:
        import redis
    except ImportError as exc:
        raise RuntimeError("The 'redis' package is required for TELEMETRY_BACKEND=redis.") from exc

    kwargs: dict[str, Any] = {
        "decode_responses": True,
        "socket_timeout": socket_timeout,
        "socket_connect_timeout": socket_connect_timeout,
    }
    if redis_url.startswith("rediss://"):
        kwargs["ssl_cert_reqs"] = ssl_cert_reqs
    return redis.Redis.from_url(redis_url, **kwargs)


class RedisTelemetryStore:
    """Durable Redis-backed bounded rolling-window store (no timestamps, IDs, or IPs)."""

    persistence_mode = "redis"

    def __init__(
        self,
        client: Any,
        *,
        key_prefix: str = "vedok",
        min_bucket_samples: int = 5,
        max_buckets: int = 256,
        max_samples_per_bucket: int = 500,
    ) -> None:
        self._client = client
        self._index_key = f"{key_prefix}:telemetry:buckets"
        self._bucket_prefix = f"{key_prefix}:telemetry:bucket:"
        self._min_bucket_samples = min_bucket_samples
        self._max_buckets = max_buckets
        self._max_samples_per_bucket = max_samples_per_bucket

    def _bucket_redis_key(self, encoded_key: str) -> str:
        return f"{self._bucket_prefix}{encoded_key}"

    def record(self, submission: BenchmarkSubmission) -> bool:
        bucket_key: BucketKey = (
            submission.model_id,
            submission.quant,
            submission.platform,
            ram_bucket_for_mb(submission.device_ram_mb),
        )
        encoded = _encode_bucket_key(bucket_key)
        is_member = bool(self._client.sismember(self._index_key, encoded))
        if not is_member and int(self._client.scard(self._index_key)) >= self._max_buckets:
            return False

        sample_json = json.dumps(
            [
                float(submission.tokens_per_sec),
                float(submission.ttft_ms),
                submission.peak_ram_mb,
            ],
            separators=(",", ":"),
        )
        list_key = self._bucket_redis_key(encoded)
        pipe = self._client.pipeline(transaction=True)
        pipe.sadd(self._index_key, encoded)
        pipe.rpush(list_key, sample_json)
        pipe.ltrim(list_key, -self._max_samples_per_bucket, -1)
        pipe.execute()
        return True

    def summary(
        self,
        *,
        platform: Platform | None = None,
        model_id: str | None = None,
    ) -> TelemetrySummaryResponse:
        raw_members = self._client.smembers(self._index_key)
        matched: list[tuple[BucketKey, str]] = []
        for member in raw_members:
            member_str = member.decode("utf-8") if isinstance(member, bytes) else str(member)
            key = _decode_bucket_key(member_str)
            if key is None:
                continue
            if (platform is None or key[2] == platform) and (
                model_id is None or key[0] == model_id
            ):
                matched.append((key, member_str))

        if not matched:
            return _summarize_buckets(
                [],
                min_bucket_samples=self._min_bucket_samples,
                persistence_mode=self.persistence_mode,
            )

        pipe = self._client.pipeline(transaction=False)
        for _, encoded in matched:
            pipe.lrange(self._bucket_redis_key(encoded), 0, -1)
        results = pipe.execute()

        snapshot: list[tuple[BucketKey, list[SampleTuple]]] = []
        for (key, _), raw_items in zip(matched, results, strict=True):
            samples: list[SampleTuple] = []
            for item in raw_items:
                decoded = item.decode("utf-8") if isinstance(item, bytes) else str(item)
                parsed = json.loads(decoded)
                if isinstance(parsed, list) and len(parsed) == 3:
                    peak = int(parsed[2]) if parsed[2] is not None else None
                    samples.append((float(parsed[0]), float(parsed[1]), peak))
            snapshot.append((key, samples))

        return _summarize_buckets(
            snapshot,
            min_bucket_samples=self._min_bucket_samples,
            persistence_mode=self.persistence_mode,
        )


def create_telemetry_store(settings: Settings) -> TelemetryStore:
    """Instantiate configured telemetry backend (memory or Redis)."""
    if settings.telemetry_backend == "redis":
        redis_url = settings.resolved_telemetry_redis_url()
        client = build_redis_client(
            redis_url,
            socket_timeout=settings.redis_socket_timeout_seconds,
            socket_connect_timeout=settings.redis_socket_connect_timeout_seconds,
            ssl_cert_reqs=settings.redis_ssl_cert_reqs,
        )
        return RedisTelemetryStore(
            client,
            key_prefix=settings.redis_key_prefix,
            min_bucket_samples=settings.telemetry_min_bucket_samples,
            max_buckets=settings.telemetry_max_buckets,
            max_samples_per_bucket=settings.telemetry_max_samples_per_bucket,
        )

    return InMemoryTelemetryStore(
        min_bucket_samples=settings.telemetry_min_bucket_samples,
        max_buckets=settings.telemetry_max_buckets,
        max_samples_per_bucket=settings.telemetry_max_samples_per_bucket,
    )
