"""Tests for GET /health."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from fastapi.testclient import TestClient


def test_health_returns_ok_with_loaded_signed_catalogs(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "vedok-api"
    assert body["manifest_loaded"] is True
    assert body["packs_loaded"] is True
    assert body["manifest_key_id"] == "vedok-ed25519-2026-01"
    assert body["packs_key_id"] == "vedok-ed25519-2026-01"


def test_health_reports_degraded_when_manifest_missing(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> None:
    missing = tmp_path / "does-not-exist.json"
    degraded_client = make_client(manifest_path=missing)

    response = degraded_client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["manifest_loaded"] is False
    assert body["manifest_key_id"] is None
