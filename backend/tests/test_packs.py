"""Tests for GET /v1/packs (Ed25519-signed Life Packs)."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.signing import verify_envelope


def test_packs_unfiltered_returns_signed_envelope_with_required_packs(client: TestClient) -> None:
    response = client.get("/v1/packs")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
    assert response.headers["etag"].startswith('"') and response.headers["etag"].endswith('"')
    body = response.json()
    assert body["algorithm"] == "Ed25519"
    assert body["canonicalization"] == "RFC8785"
    assert body["filter"] is None
    verify_envelope(body, Settings().load_public_keys())

    pack_ids = {pack["id"] for pack in body["payload"]["packs"]}
    assert "first-aid-emergency" in pack_ids
    assert "student-formulas" in pack_ids


def test_packs_filter_preserves_signed_payload_integrity(client: TestClient) -> None:
    response = client.get("/v1/packs", params={"platform": "ios", "category": "emergency"})

    assert response.status_code == 200
    body = response.json()
    verify_envelope(body, Settings().load_public_keys())
    assert body["filter"] == {
        "platform": "ios",
        "category": "emergency",
        "app_version": None,
        "matching_pack_ids": ["first-aid-emergency"],
        "revoked_pack_ids": [],
        "deprecated_pack_ids": [],
        "incompatible_app_version_pack_ids": [],
    }


def test_packs_rejects_invalid_query_params(client: TestClient) -> None:
    assert client.get("/v1/packs", params={"platform": "linux"}).status_code == 422
    assert client.get("/v1/packs", params={"category": "bad category!"}).status_code == 422


def test_packs_fails_closed_when_tampered(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> None:
    tampered = json.loads(Settings().packs_path.read_text(encoding="utf-8"))
    tampered["payload"]["packs"][0]["title"] = "Malicious Pack"
    tampered_path = tmp_path / "packs.json"
    tampered_path.write_text(json.dumps(tampered), encoding="utf-8")

    test_client = make_client(packs_path=tampered_path)
    response = test_client.get("/v1/packs")

    assert response.status_code == 503
    assert response.json() == {"detail": "catalog_unavailable"}
