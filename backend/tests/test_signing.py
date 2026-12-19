"""Tests for Ed25519 signing, RFC 8785 canonicalization, test vector, and CLI."""

from __future__ import annotations

import base64
import json
import stat
from pathlib import Path

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from app.signing import (
    SignatureVerificationError,
    assert_no_floats,
    canonicalize_json,
    generate_keypair,
    sign_payload,
    verify_envelope,
)
from scripts import sign_manifest

VECTOR_PATH = Path(__file__).resolve().parent / "fixtures" / "ed25519_test_vector.json"


def test_canonicalize_json_is_key_order_independent() -> None:
    a = {"b": 1, "a": {"z": [3, 2, 1], "m": "ok"}}
    b = {"a": {"m": "ok", "z": [3, 2, 1]}, "b": 1}

    assert canonicalize_json(a) == canonicalize_json(b)
    assert canonicalize_json(a) == b'{"a":{"m":"ok","z":[3,2,1]},"b":1}'


def test_assert_no_floats_rejects_float_and_non_ascii_key() -> None:
    with pytest.raises(ValueError, match="Float"):
        assert_no_floats({"ratio": 1.5})

    with pytest.raises(ValueError, match="ASCII"):
        assert_no_floats({"caf\u00e9": 1})


def test_sign_and_verify_roundtrip_and_tamper_rejection(
    ephemeral_keypair: tuple[Ed25519PrivateKey, str],
) -> None:
    signing_key, pub_b64 = ephemeral_keypair
    keyring = {"key-1": pub_b64}
    envelope = sign_payload({"models": [{"id": "m1", "size_bytes": 100}]}, signing_key, "key-1")

    verify_envelope(envelope, keyring)

    tampered = json.loads(json.dumps(envelope))
    tampered["payload"]["models"][0]["size_bytes"] = 101
    with pytest.raises(SignatureVerificationError, match="signature verification failed"):
        verify_envelope(tampered, keyring)

    with pytest.raises(SignatureVerificationError, match="Unknown key_id"):
        verify_envelope(envelope, {"other-key": pub_b64})

    _, other_pub_b64 = generate_keypair()
    with pytest.raises(SignatureVerificationError, match="signature verification failed"):
        verify_envelope(envelope, {"key-1": other_pub_b64})


def test_verify_envelope_rejects_malformed_metadata(
    ephemeral_keypair: tuple[Ed25519PrivateKey, str],
) -> None:
    signing_key, pub_b64 = ephemeral_keypair
    keyring = {"key-1": pub_b64}
    envelope = sign_payload({"ok": True}, signing_key, "key-1")

    with pytest.raises(SignatureVerificationError, match="algorithm"):
        verify_envelope({**envelope, "algorithm": "RSA"}, keyring)

    with pytest.raises(SignatureVerificationError, match="canonicalization"):
        verify_envelope({**envelope, "canonicalization": "naive"}, keyring)

    with pytest.raises(SignatureVerificationError, match="Base64"):
        verify_envelope({**envelope, "signature": "%%%not-b64%%%"}, keyring)

    short_sig = base64.b64encode(b"too-short").decode("ascii")
    with pytest.raises(SignatureVerificationError, match="64 bytes"):
        verify_envelope({**envelope, "signature": short_sig}, keyring)


def test_committed_cross_language_test_vector_verifies() -> None:
    vector = json.loads(VECTOR_PATH.read_text(encoding="utf-8"))
    assert vector["test_only"] is True
    canonical = canonicalize_json(vector["payload"])
    assert canonical.decode("utf-8") == vector["canonical_json"]

    envelope = {
        "schema_version": vector["schema_version"],
        "key_id": vector["key_id"],
        "algorithm": vector["algorithm"],
        "canonicalization": vector["canonicalization"],
        "signature": vector["signature_b64"],
        "payload": vector["payload"],
    }
    verify_envelope(envelope, {vector["key_id"]: vector["public_key_b64"]})


def test_sign_manifest_cli_keygen_sign_verify_roundtrip(tmp_path: Path) -> None:
    key_dir = tmp_path / "keys"
    payload_file = tmp_path / "payload.json"
    signed_file = tmp_path / "signed.json"
    payload_file.write_text(
        json.dumps(
            {
                "manifest_version": "2026.12.1",
                "issued_at": "2026-12-19T00:00:00Z",
                "expires_at": "2027-12-31T00:00:00Z",
                "models": [
                    {
                        "id": "m1",
                        "name": "Test Model",
                        "family": "test",
                        "quant": "Q4_K_M",
                        "kv_cache_quant": "q8_0",
                        "context_length": 4096,
                        "size_bytes": 1024,
                        "estimated_ram_mb": 1024,
                        "sha256": "a" * 64,
                        "download_url": "https://huggingface.co/org/repo/resolve/"
                        + ("b" * 40)
                        + "/m1.gguf",
                        "platforms": ["ios", "android"],
                        "license": "MIT",
                        "min_app_version": "1.0.0",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    assert sign_manifest.main(["keygen", "--out-dir", str(key_dir), "--key-id", "cli-key-1"]) == 0
    pem_mode = stat.S_IMODE((key_dir / "signing.pem").stat().st_mode)
    assert pem_mode == 0o600

    assert (
        sign_manifest.main(
            [
                "sign",
                "--input",
                str(payload_file),
                "--key",
                str(key_dir / "signing.pem"),
                "--key-id",
                "cli-key-1",
                "--output",
                str(signed_file),
            ]
        )
        == 0
    )
    assert (
        sign_manifest.main(
            [
                "verify",
                "--input",
                str(signed_file),
                "--pubkey",
                str(key_dir / "public.b64"),
                "--key-id",
                "cli-key-1",
            ]
        )
        == 0
    )

    tampered = json.loads(signed_file.read_text(encoding="utf-8"))
    tampered["payload"]["models"][0]["size_bytes"] = 999
    signed_file.write_text(json.dumps(tampered), encoding="utf-8")
    assert (
        sign_manifest.main(
            [
                "verify",
                "--input",
                str(signed_file),
                "--pubkey",
                str(key_dir / "public.b64"),
                "--key-id",
                "cli-key-1",
            ]
        )
        == 1
    )
