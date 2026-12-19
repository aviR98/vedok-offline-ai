"""Tests for GET /health."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings


def test_health_returns_ok_with_loaded_signed_catalogs(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "vedok-api"
    assert body["manifest_loaded"] is True
    assert body["packs_loaded"] is True
    default_key_id = Settings().load_keyring().default_key_id
    assert default_key_id is not None
    assert body["manifest_key_id"] == default_key_id
    assert body["packs_key_id"] == default_key_id
    assert body["manifest_expires_at"] is not None
    assert body["packs_expires_at"] is not None
    assert body["manifest_is_expired"] is False
    assert body["packs_is_expired"] is False
    assert body["is_expired"] is False
    assert body["rate_limit_backend_ok"] is True
    assert body["telemetry_backend_ok"] is True
    assert body["telemetry_bucket_utilization"] == 0.0


def test_health_reports_degraded_when_manifest_missing(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> None:
    missing = tmp_path / "does-not-exist.json"
    degraded_client = make_client(manifest_path=missing)

    response = degraded_client.get("/health")

    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["manifest_loaded"] is False
    assert body["manifest_key_id"] is None
    assert degraded_client.get("/health/live").status_code == 200
    assert degraded_client.get("/health/ready").status_code == 503
