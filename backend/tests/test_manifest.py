"""Tests for GET /v1/models/manifest."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.signing import verify_envelope


def test_manifest_unfiltered_returns_valid_signed_envelope(client: TestClient) -> None:
    response = client.get("/v1/models/manifest")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
    assert response.headers["etag"].startswith('"') and response.headers["etag"].endswith('"')
    body = response.json()
    assert body["algorithm"] == "Ed25519"
    assert body["canonicalization"] == "RFC8785"
    assert body["filter"] is None
    verify_envelope(body, Settings().load_public_keys())


def test_manifest_filter_preserves_signed_payload_integrity(client: TestClient) -> None:
    response = client.get("/v1/models/manifest", params={"ram_mb": 4096, "platform": "android"})

    assert response.status_code == 200
    body = response.json()
    verify_envelope(body, Settings().load_public_keys())
    flt = body["filter"]
    assert flt is not None
    assert flt["ram_mb"] == 4096
    assert flt["platform"] == "android"
    assert "qwen2.5-1.5b-instruct-q4_k_m" in flt["compatible_model_ids"]
    assert "qwen2.5-3b-instruct-q4_k_m" in flt["blocked_model_ids"]
    assert flt["recommended_model_id"] == "qwen2.5-1.5b-instruct-q4_k_m"


def test_manifest_ram_thresholds_50_warn_60_block(
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    base_model = {
        "name": "Test Model",
        "family": "test",
        "quant": "Q4_K_M",
        "kv_cache_quant": "q8_0",
        "context_length": 4096,
        "size_bytes": 1000,
        "sha256": "a" * 64,
        "download_url": "https://models.vedok.app/test.gguf",
        "platforms": ["ios", "android"],
        "license": "MIT",
        "min_app_version": "1.0.0",
    }
    manifest_payload = {
        "manifest_version": "1.0.0",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": [
            {**base_model, "id": "ok-model", "estimated_ram_mb": 499},
            {**base_model, "id": "warn-model", "estimated_ram_mb": 500},
            {**base_model, "id": "block-model", "estimated_ram_mb": 600},
        ],
    }
    packs_payload = {
        "packs_version": "1.0.0",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "packs": [
            {
                "id": "sample-pack",
                "title": "Sample",
                "summary": "Sample pack.",
                "category": "basics",
                "recommended_model_id": "ok-model",
                "size_bytes": 1024,
                "sha256": "b" * 64,
                "download_url": "https://packs.vedok.app/sample.sqlite",
                "platforms": ["ios", "android"],
                "license": "MIT",
            }
        ],
    }
    paths = make_signed_catalog(manifest_payload, packs_payload)
    test_client = make_client(**paths)

    response = test_client.get("/v1/models/manifest", params={"ram_mb": 1000})

    assert response.status_code == 200
    flt = response.json()["filter"]
    assert flt["compatible_model_ids"] == ["ok-model"]
    assert flt["warn_model_ids"] == ["warn-model"]
    assert flt["blocked_model_ids"] == ["block-model"]
    assert flt["recommended_model_id"] == "ok-model"


def test_manifest_rejects_invalid_query_params(client: TestClient) -> None:
    assert client.get("/v1/models/manifest", params={"ram_mb": 128}).status_code == 422
    assert client.get("/v1/models/manifest", params={"ram_mb": 100_000}).status_code == 422
    assert client.get("/v1/models/manifest", params={"platform": "windows"}).status_code == 422


def test_manifest_fails_closed_when_signature_tampered(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> None:
    tampered = json.loads(Settings().manifest_path.read_text(encoding="utf-8"))
    tampered["payload"]["manifest_version"] = "9.9.9-tampered"
    tampered_path = tmp_path / "manifest.json"
    tampered_path.write_text(json.dumps(tampered), encoding="utf-8")

    test_client = make_client(manifest_path=tampered_path)
    response = test_client.get("/v1/models/manifest")

    assert response.status_code == 503
    assert response.json() == {"detail": "catalog_unavailable"}
