"""Tests for POST /v1/telemetry/benchmarks and GET /v1/telemetry/summary."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient


def _valid_submission(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "opt_in": True,
        "model_id": "qwen2.5-1.5b-instruct-q4_k_m",
        "quant": "Q4_K_M",
        "platform": "android",
        "os_major": "15",
        "device_ram_mb": 6144,
        "tokens_per_sec": 14.5,
        "ttft_ms": 620.0,
        "peak_ram_mb": 2150,
        "context_length": 4096,
    }
    base.update(overrides)
    return base


def test_submit_benchmark_accepts_valid_payload_and_integer_float(client: TestClient) -> None:
    response = client.post(
        "/v1/telemetry/benchmarks",
        json=_valid_submission(tokens_per_sec=14, ttft_ms=500, peak_ram_mb=None),
    )

    assert response.status_code == 202
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {"accepted": True}


@pytest.mark.parametrize(
    "bad_field",
    [
        {"device_id": "abc-123"},
        {"user_id": "u-1"},
        {"prompt": "hello"},
        {"ip": "1.2.3.4"},
        {"opt_in": False},
        {"model_id": "unknown-unlisted-model"},
        {"device_ram_mb": 511},
        {"device_ram_mb": 65_537},
        {"tokens_per_sec": 0},
        {"tokens_per_sec": -5},
        {"tokens_per_sec": 500.01},
        {"ttft_ms": 0},
        {"ttft_ms": 60_000.1},
        {"peak_ram_mb": 63},
        {"peak_ram_mb": 65_537},
        {"context_length": 128},
    ],
)
def test_submit_benchmark_rejects_invalid_or_extra_fields(
    client: TestClient,
    bad_field: dict[str, Any],
) -> None:
    payload = _valid_submission(**bad_field)

    response = client.post("/v1/telemetry/benchmarks", json=payload)

    assert response.status_code == 422


def test_submit_benchmark_accepts_exact_boundary_values(client: TestClient) -> None:
    response = client.post(
        "/v1/telemetry/benchmarks",
        json=_valid_submission(
            device_ram_mb=512,
            tokens_per_sec=500,
            ttft_ms=60_000,
            peak_ram_mb=64,
        ),
    )
    assert response.status_code == 202

    response_max = client.post(
        "/v1/telemetry/benchmarks",
        json=_valid_submission(
            device_ram_mb=65_536,
            tokens_per_sec=0.01,
            ttft_ms=0.1,
            peak_ram_mb=65_536,
        ),
    )
    assert response_max.status_code == 202


def test_submit_benchmark_enforces_max_body_size(client: TestClient) -> None:
    oversized = {"pad": "a" * 3000}

    response = client.post("/v1/telemetry/benchmarks", json=oversized)

    assert response.status_code == 413


def test_submit_benchmark_fails_closed_when_manifest_unavailable(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> None:
    test_client = make_client(manifest_path=tmp_path / "missing.json")

    response = test_client.post("/v1/telemetry/benchmarks", json=_valid_submission())

    assert response.status_code == 503


def test_telemetry_summary_enforces_k_anonymity_and_exposes_peak_ram(
    make_client: Callable[..., TestClient],
) -> None:
    test_client = make_client(telemetry_min_bucket_samples=5)

    for idx in range(4):
        resp = test_client.post(
            "/v1/telemetry/benchmarks",
            json=_valid_submission(tokens_per_sec=10 + idx, ttft_ms=500 + idx, peak_ram_mb=2000),
        )
        assert resp.status_code == 202

    hidden = test_client.get("/v1/telemetry/summary").json()
    assert hidden["total_samples"] == 0
    assert hidden["buckets"] == []
    assert hidden["persistence"] == "ephemeral-memory"
    assert hidden["min_bucket_samples"] == 5

    fifth = test_client.post(
        "/v1/telemetry/benchmarks",
        json=_valid_submission(tokens_per_sec=20, ttft_ms=504, peak_ram_mb=2500),
    )
    assert fifth.status_code == 202

    visible = test_client.get(
        "/v1/telemetry/summary",
        params={"platform": "android", "model_id": "qwen2.5-1.5b-instruct-q4_k_m"},
    ).json()
    assert visible["total_samples"] == 5
    assert len(visible["buckets"]) == 1
    bucket = visible["buckets"][0]
    assert bucket["ram_bucket"] == "6-8GB"
    assert bucket["sample_count"] == 5
    assert bucket["median_tokens_per_sec"] == 12.0
    assert bucket["median_peak_ram_mb"] == 2000.0
