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
    TelemetryOutcome,
    TelemetrySort,
    TelemetrySummaryResponse,
)

BucketKey = tuple[str, str, Platform, RamBucket]
SampleTuple = tuple[
    float | None,
    float | None,
    int | None,
    TelemetryOutcome,
    str | None,
    int | None,
]

_VALID_OUTCOMES = frozenset(
    {"ok", "oom", "load_failed", "corrupt_file", "thermal_throttle", "truncated"}
)
_FAILURE_OUTCOMES = frozenset({"oom", "load_failed", "corrupt_file"})
_MAD_SCALE = 1.4826
_MAD_Z_THRESHOLD = 3.5
_MIN_PUBLIC_BUCKET_SAMPLES = 5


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


def _percentile(values: list[float], pct: float, *, digits: int = 2) -> float:
    ordered = sorted(values)
    if len(ordered) == 1:
        return round(ordered[0], digits)
    pos = (len(ordered) - 1) * pct
    lo = int(pos)
    hi = min(lo + 1, len(ordered) - 1)
    frac = pos - lo
    return round(ordered[lo] + (ordered[hi] - ordered[lo]) * frac, digits)


def _quartiles(values: list[float]) -> tuple[float, float, float]:
    if len(values) == 1:
        val = round(values[0], 2)
        return val, val, val
    q1, q2, q3 = statistics.quantiles(values, n=4, method="inclusive")
    return round(q1, 2), round(q2, 2), round(q3, 2)


def _trimmed_mean(values: list[float], *, proportion: float = 0.2) -> float:
    ordered = sorted(values)
    trim = int(len(ordered) * proportion)
    if trim > 0 and len(ordered) - 2 * trim >= 1:
        ordered = ordered[trim:-trim]
    return round(statistics.fmean(ordered), 2)


def _mad_bounds(values: list[float]) -> tuple[float, float] | None:
    if len(values) < 3:
        return None
    median = statistics.median(values)
    mad = statistics.median([abs(v - median) for v in values])
    if mad == 0:
        return None
    cutoff = _MAD_Z_THRESHOLD * _MAD_SCALE * mad
    return (median - cutoff, median + cutoff)


def _mad_filtered_median(values: list[float], bounds: tuple[float, float] | None) -> float:
    if bounds is None:
        return round(statistics.median(values), 2)
    lo, hi = bounds
    inliers = [v for v in values if lo <= v <= hi]
    return round(statistics.median(inliers or values), 2)


def _sort_buckets(
    buckets: list[TelemetryBucketSummary],
    sort: TelemetrySort,
) -> list[TelemetryBucketSummary]:
    if sort == "sample_count_desc":
        return sorted(
            buckets,
            key=lambda b: (-b.sample_count, b.model_id, b.quant, b.platform, b.ram_bucket),
        )
    if sort == "median_tps_desc":
        return sorted(
            buckets,
            key=lambda b: (
                b.median_tokens_per_sec is None,
                -(b.median_tokens_per_sec or 0.0),
                b.model_id,
                b.quant,
                b.platform,
                b.ram_bucket,
            ),
        )
    if sort == "robust_tps_desc":
        return sorted(
            buckets,
            key=lambda b: (
                b.mad_filtered_median_tokens_per_sec is None,
                -(b.mad_filtered_median_tokens_per_sec or 0.0),
                b.model_id,
                b.quant,
                b.platform,
                b.ram_bucket,
            ),
        )
    if sort == "median_ttft_asc":
        return sorted(
            buckets,
            key=lambda b: (
                b.median_ttft_ms is None,
                b.median_ttft_ms or 0.0,
                b.model_id,
                b.quant,
                b.platform,
                b.ram_bucket,
            ),
        )
    if sort == "failure_rate_asc":
        return sorted(
            buckets,
            key=lambda b: (b.failure_rate, b.model_id, b.quant, b.platform, b.ram_bucket),
        )
    if sort == "oom_rate_asc":
        return sorted(
            buckets,
            key=lambda b: (b.oom_rate, b.model_id, b.quant, b.platform, b.ram_bucket),
        )
    return buckets


def _summarize_buckets(
    snapshot: Sequence[tuple[BucketKey, list[SampleTuple]]],
    *,
    min_bucket_samples: int,
    persistence_mode: str,
    os_major: str | None = None,
    context_length: int | None = None,
    sort: TelemetrySort = "default",
    limit: int | None = None,
) -> TelemetrySummaryResponse:
    summaries: list[TelemetryBucketSummary] = []
    for (b_model_id, quant, b_platform, ram_bucket), raw_samples in sorted(snapshot):
        samples = [
            s
            for s in raw_samples
            if (os_major is None or s[4] == os_major)
            and (context_length is None or s[5] == context_length)
        ]
        count = len(samples)
        if count < min_bucket_samples:
            continue
        tps_values = [s[0] for s in samples if s[0] is not None]
        ttft_values = [s[1] for s in samples if s[1] is not None]
        peak_ram_values = [float(s[2]) for s in samples if s[2] is not None]

        tps_bounds = _mad_bounds(tps_values)
        ttft_bounds = _mad_bounds(ttft_values)
        outlier_count = sum(
            1
            for s in samples
            if (
                tps_bounds is not None
                and s[0] is not None
                and not (tps_bounds[0] <= s[0] <= tps_bounds[1])
            )
            or (
                ttft_bounds is not None
                and s[1] is not None
                and not (ttft_bounds[0] <= s[1] <= ttft_bounds[1])
            )
        )

        if tps_values:
            p25_tps, med_tps, p75_tps = _quartiles(tps_values)
            trimmed_tps: float | None = _trimmed_mean(tps_values)
            mad_med_tps: float | None = _mad_filtered_median(tps_values, tps_bounds)
        else:
            p25_tps = med_tps = p75_tps = trimmed_tps = mad_med_tps = None

        if ttft_values:
            med_ttft: float | None = round(statistics.median(ttft_values), 2)
            p75_ttft: float | None = _percentile(ttft_values, 0.75, digits=2)
            trimmed_ttft: float | None = _trimmed_mean(ttft_values)
            mad_med_ttft: float | None = _mad_filtered_median(ttft_values, ttft_bounds)
        else:
            med_ttft = p75_ttft = trimmed_ttft = mad_med_ttft = None

        if peak_ram_values:
            med_peak_ram: float | None = round(statistics.median(peak_ram_values), 1)
            p95_peak_ram: float | None = _percentile(peak_ram_values, 0.95, digits=1)
        else:
            med_peak_ram = p95_peak_ram = None

        oom_count = sum(1 for s in samples if s[3] == "oom")
        fail_count = sum(1 for s in samples if s[3] in _FAILURE_OUTCOMES)
        oom_rate = round(oom_count / count, 4)
        failure_rate = round(fail_count / count, 4)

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
                trimmed_mean_tokens_per_sec=trimmed_tps,
                mad_filtered_median_tokens_per_sec=mad_med_tps,
                median_ttft_ms=med_ttft,
                p75_ttft_ms=p75_ttft,
                trimmed_mean_ttft_ms=trimmed_ttft,
                mad_filtered_median_ttft_ms=mad_med_ttft,
                median_peak_ram_mb=med_peak_ram,
                p95_peak_ram_mb=p95_peak_ram,
                outlier_count=outlier_count,
                oom_rate=oom_rate,
                failure_rate=failure_rate,
            )
        )

    ordered = _sort_buckets(summaries, sort)
    if limit is not None:
        ordered = ordered[:limit]
    total_samples = sum(bucket.sample_count for bucket in ordered)

    return TelemetrySummaryResponse(
        generated_at=datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        min_bucket_samples=min_bucket_samples,
        persistence=persistence_mode,
        total_samples=total_samples,
        buckets=ordered,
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
        quant: str | None = None,
        ram_bucket: RamBucket | None = None,
        os_major: str | None = None,
        context_length: int | None = None,
        min_samples: int | None = None,
        sort: TelemetrySort = "default",
        limit: int | None = None,
    ) -> TelemetrySummaryResponse: ...

    def health_check(self) -> bool: ...

    def bucket_utilization(self) -> float: ...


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
            float(submission.tokens_per_sec) if submission.tokens_per_sec is not None else None,
            float(submission.ttft_ms) if submission.ttft_ms is not None else None,
            submission.peak_ram_mb,
            submission.outcome,
            submission.os_major,
            submission.context_length,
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
        quant: str | None = None,
        ram_bucket: RamBucket | None = None,
        os_major: str | None = None,
        context_length: int | None = None,
        min_samples: int | None = None,
        sort: TelemetrySort = "default",
        limit: int | None = None,
    ) -> TelemetrySummaryResponse:
        effective_min = (
            max(self._min_bucket_samples, min_samples, _MIN_PUBLIC_BUCKET_SAMPLES)
            if min_samples is not None
            else self._min_bucket_samples
        )
        with self._lock:
            snapshot = [
                (key, list(samples))
                for key, samples in self._buckets.items()
                if (platform is None or key[2] == platform)
                and (model_id is None or key[0] == model_id)
                and (quant is None or key[1] == quant)
                and (ram_bucket is None or key[3] == ram_bucket)
            ]

        return _summarize_buckets(
            snapshot,
            min_bucket_samples=effective_min,
            persistence_mode=self.persistence_mode,
            os_major=os_major,
            context_length=context_length,
            sort=sort,
            limit=limit,
        )

    def health_check(self) -> bool:
        return True

    def bucket_utilization(self) -> float:
        with self._lock:
            return round(len(self._buckets) / self._max_buckets, 4)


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
                float(submission.tokens_per_sec) if submission.tokens_per_sec is not None else None,
                float(submission.ttft_ms) if submission.ttft_ms is not None else None,
                submission.peak_ram_mb,
                submission.outcome,
                submission.os_major,
                submission.context_length,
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
        quant: str | None = None,
        ram_bucket: RamBucket | None = None,
        os_major: str | None = None,
        context_length: int | None = None,
        min_samples: int | None = None,
        sort: TelemetrySort = "default",
        limit: int | None = None,
    ) -> TelemetrySummaryResponse:
        effective_min = (
            max(self._min_bucket_samples, min_samples, _MIN_PUBLIC_BUCKET_SAMPLES)
            if min_samples is not None
            else self._min_bucket_samples
        )
        raw_members = self._client.smembers(self._index_key)
        matched: list[tuple[BucketKey, str]] = []
        for member in raw_members:
            member_str = member.decode("utf-8") if isinstance(member, bytes) else str(member)
            key = _decode_bucket_key(member_str)
            if key is None:
                continue
            if (
                (platform is None or key[2] == platform)
                and (model_id is None or key[0] == model_id)
                and (quant is None or key[1] == quant)
                and (ram_bucket is None or key[3] == ram_bucket)
            ):
                matched.append((key, member_str))

        if not matched:
            return _summarize_buckets(
                [],
                min_bucket_samples=effective_min,
                persistence_mode=self.persistence_mode,
                os_major=os_major,
                context_length=context_length,
                sort=sort,
                limit=limit,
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
                if isinstance(parsed, list) and len(parsed) in (3, 4, 5, 6):
                    tps = float(parsed[0]) if parsed[0] is not None else None
                    ttft = float(parsed[1]) if parsed[1] is not None else None
                    peak = int(parsed[2]) if parsed[2] is not None else None
                    raw_outcome = parsed[3] if len(parsed) >= 4 else "ok"
                    outcome = (
                        cast(TelemetryOutcome, raw_outcome)
                        if raw_outcome in _VALID_OUTCOMES
                        else "ok"
                    )
                    item_os_major = (
                        str(parsed[4]) if len(parsed) >= 5 and parsed[4] is not None else None
                    )
                    item_ctx = (
                        int(parsed[5]) if len(parsed) >= 6 and parsed[5] is not None else None
                    )
                    samples.append((tps, ttft, peak, outcome, item_os_major, item_ctx))
            snapshot.append((key, samples))

        return _summarize_buckets(
            snapshot,
            min_bucket_samples=effective_min,
            persistence_mode=self.persistence_mode,
            os_major=os_major,
            context_length=context_length,
            sort=sort,
            limit=limit,
        )

    def health_check(self) -> bool:
        try:
            return bool(self._client.ping())
        except Exception:
            return False

    def bucket_utilization(self) -> float:
        try:
            count = int(self._client.scard(self._index_key))
            return round(count / self._max_buckets, 4)
        except Exception:
            return 0.0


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
