"""Shared pytest fixtures for isolated API and cryptography tests."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.signing import generate_keypair, sign_payload


@pytest.fixture
def ephemeral_keypair() -> tuple[Ed25519PrivateKey, str]:
    """Return a disposable Ed25519 (signing_key, public_key_b64) pair per test."""
    return generate_keypair()


@pytest.fixture
def make_signed_catalog(
    tmp_path: Path,
    ephemeral_keypair: tuple[Ed25519PrivateKey, str],
) -> Callable[..., dict[str, Path]]:
    """Write freshly signed manifest/packs/keyring files into tmp_path."""
    signing_key, public_b64 = ephemeral_keypair
    key_id = "test-ed25519-01"

    def _build(
        manifest_payload: dict[str, Any],
        packs_payload: dict[str, Any],
    ) -> dict[str, Path]:
        manifest_path = tmp_path / "manifest.json"
        packs_path = tmp_path / "packs.json"
        keyring_path = tmp_path / "public_keys.json"

        manifest_path.write_text(
            json.dumps(sign_payload(manifest_payload, signing_key, key_id=key_id)),
            encoding="utf-8",
        )
        packs_path.write_text(
            json.dumps(sign_payload(packs_payload, signing_key, key_id=key_id)),
            encoding="utf-8",
        )
        keyring_path.write_text(
            json.dumps({"keys": {key_id: public_b64}}),
            encoding="utf-8",
        )
        return {
            "manifest_path": manifest_path,
            "packs_path": packs_path,
            "public_keys_path": keyring_path,
        }

    return _build


@pytest.fixture
def make_client() -> Callable[..., TestClient]:
    """Factory producing isolated FastAPI TestClient instances with custom Settings."""

    def _build(**overrides: Any) -> TestClient:
        defaults: dict[str, Any] = {
            "env": "test",
            "allowed_origins": "http://localhost:3000",
            "telemetry_min_bucket_samples": 5,
        }
        defaults.update(overrides)
        app = create_app(Settings(**defaults))
        return TestClient(app, raise_server_exceptions=False)

    return _build


@pytest.fixture
def client(make_client: Callable[..., TestClient]) -> TestClient:
    """Default test client backed by bundled signed catalogs."""
    return make_client()


@pytest.fixture
def prod_client(
    make_client: Callable[..., TestClient],
    tmp_path: Path,
) -> TestClient:
    """Production-mode test client backed by a non-dev ephemeral keyring."""
    signing_key, public_b64 = generate_keypair()
    key_id = "prod-test-ed25519-01"
    defaults = Settings()
    manifest_payload = json.loads(
        (defaults.manifest_path.parent / "manifest.payload.json").read_text(encoding="utf-8")
    )
    packs_payload = json.loads(
        (defaults.packs_path.parent / "packs.payload.json").read_text(encoding="utf-8")
    )
    prod_dir = tmp_path / "prod_catalog"
    prod_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = prod_dir / "manifest.json"
    packs_path = prod_dir / "packs.json"
    keyring_path = prod_dir / "public_keys.json"
    manifest_path.write_text(
        json.dumps(sign_payload(manifest_payload, signing_key, key_id=key_id)),
        encoding="utf-8",
    )
    packs_path.write_text(
        json.dumps(sign_payload(packs_payload, signing_key, key_id=key_id)),
        encoding="utf-8",
    )
    keyring_path.write_text(
        json.dumps(
            {
                "default_key_id": key_id,
                "revoked_key_ids": [],
                "keys": {key_id: public_b64},
                "key_metadata": {
                    key_id: {
                        "status": "active",
                        "not_before": "2026-01-01T00:00:00Z",
                        "not_after": "2027-12-31T23:59:59Z",
                    }
                },
            }
        ),
        encoding="utf-8",
    )
    return make_client(
        env="production",
        allowed_origins="https://vedok.app,https://www.vedok.app",
        rate_limit_secret="x" * 40,
        manifest_path=manifest_path,
        packs_path=packs_path,
        public_keys_path=keyring_path,
    )
