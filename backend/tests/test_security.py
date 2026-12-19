"""Security hardening, CORS, rate-limit, header, and zero-PII tests."""

from __future__ import annotations

import logging
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.config import Settings
from app.limiter import compute_rate_limit_key, extract_client_ip

pytestmark = pytest.mark.security


def _make_request(host: str, headers: dict[str, str] | None = None) -> Request:
    raw_headers = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": raw_headers,
        "client": (host, 12345),
    }
    return Request(scope)


def test_security_headers_present_and_hsts_only_in_production(
    client: TestClient,
    prod_client: TestClient,
) -> None:
    dev_resp = client.get("/health")
    prod_resp = prod_client.get("/health")

    for resp in (dev_resp, prod_resp):
        assert resp.headers["x-content-type-options"] == "nosniff"
        assert resp.headers["x-frame-options"] == "DENY"
        assert resp.headers["referrer-policy"] == "no-referrer"
        assert "default-src 'none'" in resp.headers["content-security-policy"]
        assert "permissions-policy" in resp.headers
        assert resp.headers["x-permitted-cross-domain-policies"] == "none"
        assert "server" not in resp.headers
        assert "x-powered-by" not in resp.headers

    assert "strict-transport-security" not in dev_resp.headers
    assert "max-age=63072000" in prod_resp.headers["strict-transport-security"]


def test_docs_disabled_in_production_and_enabled_in_dev(
    make_client: Callable[..., TestClient],
    prod_client: TestClient,
) -> None:
    dev_client = make_client(env="development")

    assert dev_client.get("/docs").status_code == 200
    assert dev_client.get("/openapi.json").status_code == 200

    assert prod_client.get("/docs").status_code == 404
    assert prod_client.get("/redoc").status_code == 404
    assert prod_client.get("/openapi.json").status_code == 404


def test_prod_validation_error_strips_raw_input_echo(prod_client: TestClient) -> None:
    sentinel = "secret-user-prompt-value"
    response = prod_client.post(
        "/v1/telemetry/benchmarks",
        json={"opt_in": True, "prompt": sentinel},
    )

    assert response.status_code == 422
    assert sentinel not in response.text
    assert response.headers["x-content-type-options"] == "nosniff"


def test_cors_allowlist_and_wildcard_rejection(prod_client: TestClient) -> None:
    allowed = prod_client.get("/health", headers={"Origin": "https://vedok.app"})
    assert allowed.headers.get("access-control-allow-origin") == "https://vedok.app"
    assert allowed.headers.get("access-control-allow-credentials") is None

    disallowed = prod_client.get("/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in disallowed.headers

    with pytest.raises(ValueError, match="Wildcard"):
        Settings(allowed_origins="*").parsed_allowed_origins()


def test_privacy_rate_limit_key_never_exposes_raw_ip() -> None:
    raw_ip = "203.0.113.42"
    secret = b"s" * 32
    key_day1 = compute_rate_limit_key(raw_ip, secret, utc_day="2026-12-19")
    key_day1_repeat = compute_rate_limit_key(raw_ip, secret, utc_day="2026-12-19")
    key_day2 = compute_rate_limit_key(raw_ip, secret, utc_day="2026-12-20")
    key_other_secret = compute_rate_limit_key(raw_ip, b"t" * 32, utc_day="2026-12-19")

    assert key_day1 == key_day1_repeat
    assert key_day1 != key_day2
    assert key_day1 != key_other_secret
    assert raw_ip not in key_day1
    assert len(key_day1) == 32


def test_extract_client_ip_proxy_header_trust() -> None:
    req = _make_request(
        "10.0.0.1",
        headers={
            "x-forwarded-for": "198.51.100.7, 203.0.113.9",
            "x-vercel-forwarded-for": "198.51.100.99",
        },
    )
    assert extract_client_ip(req, trust_proxy_headers=False) == "10.0.0.1"
    assert extract_client_ip(req, trust_proxy_headers=True) == "198.51.100.99"


def test_telemetry_rate_limit_returns_generic_429(make_client: Callable[..., TestClient]) -> None:
    test_client = make_client()
    payload = {
        "opt_in": True,
        "model_id": "qwen2.5-1.5b-instruct-q4_k_m",
        "quant": "Q4_K_M",
        "platform": "ios",
        "device_ram_mb": 6144,
        "tokens_per_sec": 15.0,
        "ttft_ms": 500.0,
    }
    statuses = [
        test_client.post("/v1/telemetry/benchmarks", json=payload).status_code for _ in range(11)
    ]
    assert statuses[:10] == [202] * 10
    assert statuses[10] == 429

    limited = test_client.post("/v1/telemetry/benchmarks", json=payload)
    assert limited.json() == {"detail": "rate_limit_exceeded"}
    assert "x-content-type-options" in limited.headers


def test_get_route_rejects_non_empty_body(client: TestClient) -> None:
    response = client.request("GET", "/health", content=b"unexpected")
    assert response.status_code == 413


def test_unhandled_exception_returns_generic_500(make_client: Callable[..., TestClient]) -> None:
    test_client = make_client()

    @test_client.app.get("/_boom")  # type: ignore[union-attr]
    def boom() -> None:
        raise RuntimeError("sensitive internal detail")

    response = test_client.get("/_boom")
    assert response.status_code == 500
    assert response.json() == {"detail": "internal_server_error"}
    assert "sensitive" not in response.text
    assert response.headers["x-content-type-options"] == "nosniff"


def test_request_logs_omit_client_ip_and_body(
    client: TestClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    sentinel = "private-body-marker"
    with caplog.at_level(logging.INFO, logger="vedok.api"):
        client.post(
            "/v1/telemetry/benchmarks",
            json={"opt_in": True, "prompt": sentinel},
        )

    combined = " ".join(record.getMessage() for record in caplog.records)
    assert "route=/v1/telemetry/benchmarks" in combined
    assert sentinel not in combined
    assert "testclient" not in combined
