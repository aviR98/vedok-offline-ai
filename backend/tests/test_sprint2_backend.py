"""Sprint 2 backend tests covering FDE-B06 through FDE-B14."""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient
from pydantic import ValidationError
from starlette.requests import Request

from app.config import Settings
from app.limiter import extract_client_ip
from app.observability import JsonLogFormatter
from app.schemas.manifest import ModelEntry
from app.schemas.packs import PackEntry
from app.schemas.telemetry import BenchmarkSubmission
from app.services.telemetry_store import RedisTelemetryStore
from app.signing import verify_envelope


def _model(model_id: str, **overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "id": model_id,
        "name": f"Model {model_id}",
        "family": "test",
        "quant": "Q4_K_M",
        "kv_cache_quant": "q8_0",
        "context_length": 4096,
        "size_bytes": 1_000_000,
        "estimated_ram_mb": 1000,
        "sha256": "a" * 64,
        "download_url": f"https://models.vedok.app/{model_id}.gguf",
        "platforms": ["ios", "android"],
        "license": "MIT",
        "min_app_version": "1.0.0",
    }
    base.update(overrides)
    return base


def _pack(pack_id: str, recommended_model_id: str, **overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "id": pack_id,
        "title": f"Pack {pack_id}",
        "summary": "Offline reference pack.",
        "category": "basics",
        "recommended_model_id": recommended_model_id,
        "size_bytes": 1024,
        "sha256": "b" * 64,
        "download_url": f"https://packs.vedok.app/{pack_id}.sqlite",
        "platforms": ["ios", "android"],
        "license": "MIT",
    }
    base.update(overrides)
    return base


def _manifest_payload(models: list[dict[str, Any]], **overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "manifest_version": "2026.12.2",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": models,
    }
    base.update(overrides)
    return base


def _packs_payload(packs: list[dict[str, Any]], **overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "packs_version": "2026.12.2",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "packs": packs,
    }
    base.update(overrides)
    return base


def _telemetry(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "opt_in": True,
        "model_id": "qwen2.5-1.5b-instruct-q4_k_m",
        "quant": "Q4_K_M",
        "platform": "android",
        "device_ram_mb": 6144,
        "tokens_per_sec": 15.0,
        "ttft_ms": 500.0,
        "peak_ram_mb": 2000,
    }
    base.update(overrides)
    return base


def test_b06_lifecycle_fields_filter_revoked_and_prefer_active(
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
    ephemeral_keypair: tuple[Ed25519PrivateKey, str],
) -> None:
    _, pub_b64 = ephemeral_keypair
    manifest = _manifest_payload(
        [
            _model("active-small", estimated_ram_mb=1000, status="active"),
            _model(
                "deprecated-big",
                estimated_ram_mb=1500,
                status="deprecated",
                deprecated_at="2026-12-01T00:00:00Z",
                replaced_by="active-small",
                deprecation_reason="Superseded by newer build.",
            ),
            _model("revoked-huge", estimated_ram_mb=1800, status="revoked"),
            _model("killswitch-model", estimated_ram_mb=1700),
        ],
        revoked_model_ids=["killswitch-model"],
    )
    packs = _packs_payload(
        [
            _pack("ok-pack", "active-small", status="active"),
            _pack("old-pack", "active-small", status="deprecated"),
            _pack("bad-pack", "active-small", status="revoked"),
            _pack("killed-pack", "active-small"),
        ],
        revoked_pack_ids=["killed-pack"],
    )
    paths = make_signed_catalog(manifest, packs)
    client = make_client(**paths)

    m_resp = client.get("/v1/models/manifest", params={"ram_mb": 4096})
    assert m_resp.status_code == 200
    m_body = m_resp.json()
    verify_envelope(m_body, {"test-ed25519-01": pub_b64})
    flt = m_body["filter"]
    assert set(flt["revoked_model_ids"]) == {"revoked-huge", "killswitch-model"}
    assert flt["deprecated_model_ids"] == ["deprecated-big"]
    assert "revoked-huge" not in flt["compatible_model_ids"]
    assert "killswitch-model" not in flt["compatible_model_ids"]
    assert flt["recommended_model_id"] == "active-small"
    # Metadata remains in signed payload for installed-model warnings.
    assert {m["id"] for m in m_body["payload"]["models"]} == {
        "active-small",
        "deprecated-big",
        "revoked-huge",
        "killswitch-model",
    }

    p_resp = client.get("/v1/packs", params={"platform": "ios"})
    assert p_resp.status_code == 200
    p_body = p_resp.json()
    verify_envelope(p_body, {"test-ed25519-01": pub_b64})
    p_flt = p_body["filter"]
    assert set(p_flt["revoked_pack_ids"]) == {"bad-pack", "killed-pack"}
    assert p_flt["deprecated_pack_ids"] == ["old-pack"]
    assert set(p_flt["matching_pack_ids"]) == {"ok-pack", "old-pack"}


def test_b07_semver_validation_and_boundary_filtering(
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    for bad_ver in ("1.0", "v1.0.0", "01.0.0", "latest"):
        with pytest.raises(ValidationError):
            ModelEntry.model_validate(_model("m1", min_app_version=bad_ver))
        with pytest.raises(ValidationError):
            PackEntry.model_validate(_pack("p1", "m1", min_app_version=bad_ver))

    manifest = _manifest_payload(
        [
            _model("m-v19", min_app_version="1.9.0", estimated_ram_mb=900),
            _model("m-v110", min_app_version="1.10.0", estimated_ram_mb=1200),
        ]
    )
    packs = _packs_payload(
        [
            _pack("p-v19", "m-v19", min_app_version="1.9.0"),
            _pack("p-v110", "m-v110", min_app_version="1.10.0"),
        ]
    )
    client = make_client(**make_signed_catalog(manifest, packs))

    older = client.get("/v1/models/manifest", params={"app_version": "1.9.0"}).json()["filter"]
    assert older["compatible_model_ids"] == ["m-v19"]
    assert older["incompatible_app_version_model_ids"] == ["m-v110"]
    assert older["recommended_model_id"] == "m-v19"

    newer = client.get("/v1/models/manifest", params={"app_version": "1.10.0"}).json()["filter"]
    assert set(newer["compatible_model_ids"]) == {"m-v19", "m-v110"}
    assert newer["incompatible_app_version_model_ids"] == []
    assert newer["recommended_model_id"] == "m-v110"

    p_older = client.get("/v1/packs", params={"app_version": "1.9.0"}).json()["filter"]
    assert p_older["matching_pack_ids"] == ["p-v19"]
    assert p_older["incompatible_app_version_pack_ids"] == ["p-v110"]

    assert client.get("/v1/models/manifest", params={"app_version": "v1.9.0"}).status_code == 422
    assert client.get("/v1/packs", params={"app_version": "1.9"}).status_code == 422


def test_b08_integrity_checks_and_expired_catalog_fail_closed(
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    # Inverted expiry window -> fail closed (503).
    inverted = _manifest_payload(
        [_model("m1")],
        issued_at="2027-01-01T00:00:00Z",
        expires_at="2026-12-31T00:00:00Z",
    )
    packs_ok = _packs_payload([_pack("p1", "m1")])
    c_inv = make_client(**make_signed_catalog(inverted, packs_ok))
    assert c_inv.get("/v1/models/manifest").status_code == 503
    assert c_inv.get("/health").status_code == 503

    # Duplicate model ID -> fail closed (503).
    dup_models = _manifest_payload([_model("m1"), _model("m1")])
    c_dup = make_client(**make_signed_catalog(dup_models, packs_ok))
    assert c_dup.get("/v1/models/manifest").status_code == 503

    # Duplicate pack ID -> fail closed (503).
    dup_packs = _packs_payload([_pack("p1", "m1"), _pack("p1", "m1")])
    c_dup_p = make_client(**make_signed_catalog(_manifest_payload([_model("m1")]), dup_packs))
    assert c_dup_p.get("/v1/packs").status_code == 503

    # Dangling pack recommended_model_id -> fail closed (503).
    dangling = _packs_payload([_pack("p1", "nonexistent-model")])
    c_dang = make_client(**make_signed_catalog(_manifest_payload([_model("m1")]), dangling))
    assert c_dang.get("/v1/models/manifest").status_code == 200
    assert c_dang.get("/v1/packs").status_code == 503
    assert c_dang.get("/health").status_code == 503

    # Expired catalog (valid window in the past) -> 503 with expiry warning headers.
    expired_m = _manifest_payload(
        [_model("m1")],
        issued_at="2020-01-01T00:00:00Z",
        expires_at="2021-01-01T00:00:00Z",
    )
    c_exp = make_client(**make_signed_catalog(expired_m, packs_ok))
    exp_resp = c_exp.get("/v1/models/manifest")
    assert exp_resp.status_code == 503
    assert exp_resp.json() == {"detail": "catalog_expired"}
    assert exp_resp.headers["x-catalog-expired"] == "true"

    health = c_exp.get("/health")
    assert health.status_code == 503
    h_body = health.json()
    assert h_body["manifest_is_expired"] is True
    assert h_body["is_expired"] is True
    assert h_body["manifest_expires_at"] == "2021-01-01T00:00:00Z"
    assert h_body["manifest_ttl_seconds"] < 0
    assert c_exp.post("/v1/telemetry/benchmarks", json=_telemetry(model_id="m1")).status_code == 503

    # Valid catalog exposes expiry + positive TTL headers.
    c_ok = make_client(**make_signed_catalog(_manifest_payload([_model("m1")]), packs_ok))
    ok_resp = c_ok.get("/v1/models/manifest")
    assert ok_resp.status_code == 200
    assert ok_resp.headers["x-catalog-expires-at"] == "2027-12-31T00:00:00Z"
    assert int(ok_resp.headers["x-catalog-ttl-seconds"]) > 0


def test_b09_health_returns_503_when_backend_unhealthy(
    make_client: Callable[..., TestClient],
) -> None:
    class _BrokenStore:
        persistence_mode = "redis"

        def health_check(self) -> bool:
            return False

        def bucket_utilization(self) -> float:
            return 0.0

    test_client = make_client()
    test_client.app.state.telemetry_store = _BrokenStore()  # type: ignore[union-attr]

    ready = test_client.get("/health/ready")
    assert ready.status_code == 503
    body = ready.json()
    assert body["status"] == "degraded"
    assert body["telemetry_backend_ok"] is False
    assert test_client.get("/health/live").status_code == 200


def test_b10_outcomes_percentiles_and_legacy_redis_decode(
    make_client: Callable[..., TestClient],
) -> None:
    with pytest.raises(ValidationError):
        BenchmarkSubmission.model_validate(_telemetry(tokens_per_sec=None))
    with pytest.raises(ValidationError):
        BenchmarkSubmission.model_validate(_telemetry(outcome="oom", error_code="john_doe_pii"))
    with pytest.raises(ValidationError):
        BenchmarkSubmission.model_validate(_telemetry(app_version="v1.0.0"))

    client = make_client(telemetry_min_bucket_samples=5)
    submissions = [
        _telemetry(
            outcome="ok", tokens_per_sec=10.0, ttft_ms=100.0, peak_ram_mb=2000, app_version="1.2.0"
        ),
        _telemetry(outcome="ok", tokens_per_sec=20.0, ttft_ms=200.0, peak_ram_mb=2200),
        _telemetry(outcome="ok", tokens_per_sec=30.0, ttft_ms=500.0, peak_ram_mb=2400),
        _telemetry(
            outcome="oom",
            tokens_per_sec=None,
            ttft_ms=None,
            peak_ram_mb=4000,
            error_code="out_of_memory",
        ),
        _telemetry(
            outcome="load_failed",
            tokens_per_sec=None,
            ttft_ms=None,
            peak_ram_mb=None,
            error_code="model_load_failed",
        ),
    ]
    for payload in submissions:
        assert client.post("/v1/telemetry/benchmarks", json=payload).status_code == 202

    summary = client.get("/v1/telemetry/summary").json()
    assert summary["total_samples"] == 5
    bucket = summary["buckets"][0]
    assert bucket["oom_rate"] == 0.2
    assert bucket["failure_rate"] == 0.4
    assert bucket["median_tokens_per_sec"] == 20.0
    assert bucket["p75_ttft_ms"] == 350.0
    assert bucket["median_peak_ram_mb"] == 2300.0
    assert bucket["p95_peak_ram_mb"] > 3700.0

    # All-OOM bucket reports null perf medians instead of crashing.
    oom_client = make_client(telemetry_min_bucket_samples=2)
    for _ in range(2):
        resp = oom_client.post(
            "/v1/telemetry/benchmarks",
            json=_telemetry(
                outcome="oom",
                tokens_per_sec=None,
                ttft_ms=None,
                peak_ram_mb=3900,
                error_code="out_of_memory",
            ),
        )
        assert resp.status_code == 202
    oom_bucket = oom_client.get("/v1/telemetry/summary").json()["buckets"][0]
    assert oom_bucket["median_tokens_per_sec"] is None
    assert oom_bucket["p75_ttft_ms"] is None
    assert oom_bucket["oom_rate"] == 1.0
    assert oom_bucket["failure_rate"] == 1.0

    # Legacy 3-tuple Redis entry decodes as outcome='ok'.
    class _LegacyRedis:
        def smembers(self, key: str) -> set[str]:
            return {"qwen2.5-1.5b-instruct-q4_k_m|Q4_K_M|android|6-8GB"}

        def pipeline(self, *, transaction: bool = False) -> Any:
            return self

        def lrange(self, key: str, start: int, end: int) -> Any:
            return self

        def execute(self) -> list[list[str]]:
            return [
                [
                    json.dumps([15.0, 400.0, 2000]),
                    json.dumps([None, None, 3800, "oom"]),
                ]
            ]

    legacy_store = RedisTelemetryStore(_LegacyRedis(), min_bucket_samples=2)
    legacy_summary = legacy_store.summary()
    assert legacy_summary.buckets[0].oom_rate == 0.5
    assert legacy_summary.buckets[0].failure_rate == 0.5


def test_b11_quant_context_validation_and_bucket_capacity_507(
    make_client: Callable[..., TestClient],
    caplog: pytest.LogCaptureFixture,
) -> None:
    client = make_client(telemetry_max_buckets=1)

    bad_quant = client.post("/v1/telemetry/benchmarks", json=_telemetry(quant="Q8_0_FAKE"))
    assert bad_quant.status_code == 422
    assert bad_quant.json() == {"detail": "invalid_quant_for_model"}

    bad_ctx = client.post("/v1/telemetry/benchmarks", json=_telemetry(context_length=8192))
    assert bad_ctx.status_code == 422
    assert bad_ctx.json() == {"detail": "context_length_exceeds_model_max"}

    assert (
        client.post("/v1/telemetry/benchmarks", json=_telemetry(platform="android")).status_code
        == 202
    )
    with caplog.at_level(logging.WARNING, logger="vedok.telemetry"):
        capped = client.post("/v1/telemetry/benchmarks", json=_telemetry(platform="ios"))
    assert capped.status_code == 507
    assert capped.json() == {"detail": "telemetry_capacity_exceeded"}
    assert client.app.state.metrics.snapshot()["telemetry_dropped"] == 1  # type: ignore[union-attr]
    assert any("telemetry_dropped" in r.getMessage() for r in caplog.records)


def test_b12_json_logs_request_id_and_counters(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Tampered manifest increments sig_verify_fail.
    tampered = json.loads(Settings().manifest_path.read_text(encoding="utf-8"))
    tampered["payload"]["manifest_version"] = "tampered"
    bad_path = tmp_path / "manifest.json"
    bad_path.write_text(json.dumps(tampered), encoding="utf-8")
    tampered_client = make_client(manifest_path=bad_path)
    assert tampered_client.app.state.metrics.snapshot()["sig_verify_fail"] == 1  # type: ignore[union-attr]

    client = make_client()
    with caplog.at_level(logging.INFO, logger="vedok.api"):
        r1 = client.get("/health", headers={"X-Request-ID": "req-abc-12345"})
        r2 = client.get("/health", headers={"X-Request-ID": "bad id!!\n"})
    assert r1.headers["x-request-id"] == "req-abc-12345"
    assert r2.headers["x-request-id"] != "bad id!!\n"
    assert len(r2.headers["x-request-id"]) == 32

    formatter = JsonLogFormatter()
    parsed = [
        json.loads(formatter.format(rec)) for rec in caplog.records if rec.name == "vedok.api"
    ]
    assert parsed
    assert parsed[0]["event"] == "http_request"
    assert parsed[0]["request_id"] == "req-abc-12345"
    assert parsed[0]["status_class"] == "2xx"
    assert "testclient" not in json.dumps(parsed[0])

    # Metrics count 429 too.
    for _ in range(11):
        client.post("/v1/telemetry/benchmarks", json=_telemetry())
    snap = client.app.state.metrics.snapshot()  # type: ignore[union-attr]
    assert snap["rate_limited_429"] == 1
    assert snap["status_classes"]["2xx"] >= 12
    assert snap["status_classes"]["4xx"] >= 1


def test_b13_prod_cors_guards_proxy_hops_and_vercel_headers() -> None:
    for bad_origin in (
        "http://localhost:3000",
        "http://vedok.app",
        "https://localhost",
        "https://127.0.0.1",
        "https://app.localhost",
        "",
    ):
        with pytest.raises(ValueError):
            Settings(
                env="production",
                rate_limit_secret="s" * 40,
                allowed_origins=bad_origin,
            ).parsed_allowed_origins()

    req = Request(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [(b"x-forwarded-for", b"198.51.100.1, 203.0.113.5, ")],
            "client": ("10.0.0.1", 1234),
        }
    )
    assert extract_client_ip(req, trust_proxy_headers=True) == "10.0.0.1"

    req_multi = Request(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [(b"x-forwarded-for", b"198.51.100.1, 203.0.113.5")],
            "client": ("10.0.0.1", 1234),
        }
    )
    assert extract_client_ip(req_multi, trust_proxy_headers=True) == "203.0.113.5"

    vercel_cfg = json.loads(
        (Path(__file__).resolve().parents[1] / "vercel.json").read_text(encoding="utf-8")
    )
    headers = {item["key"]: item["value"] for item in vercel_cfg["headers"][0]["headers"]}
    assert "max-age=63072000" in headers["Strict-Transport-Security"]
    assert "default-src 'none'" in headers["Content-Security-Policy"]
    assert (
        headers["Permissions-Policy"]
        == "camera=(), microphone=(), geolocation=(), browsing-topics=()"
    )


def test_b14_app_version_endpoint_defaults_and_manifest_override(
    client: TestClient,
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    resp = client.get("/v1/app/version")
    assert resp.status_code == 200
    assert resp.headers["cache-control"] == "public, max-age=300"
    body = resp.json()
    assert body["schema_version"] == "1"
    assert body["min_supported_app_version"] == "1.0.0"
    assert body["latest_app_version"] == "1.0.0"
    assert body["force_update_url"] is None
    assert body["manifest_version"] == "2026.12.1"
    assert body["packs_version"] == "2026.12.1"
    assert body["key_ids"] == ["vedok-ed25519-prod-2026-01"]

    manifest = _manifest_payload(
        [_model("m1")],
        min_supported_app_version="1.2.0",
        latest_app_version="1.4.0",
        force_update_url="https://vedok.app/download",
    )
    custom = make_client(**make_signed_catalog(manifest, _packs_payload([_pack("p1", "m1")])))
    c_body = custom.get("/v1/app/version").json()
    assert c_body["min_supported_app_version"] == "1.2.0"
    assert c_body["latest_app_version"] == "1.4.0"
    assert c_body["force_update_url"] == "https://vedok.app/download"
    assert c_body["key_ids"] == ["test-ed25519-01"]
