"""Ed25519 detached signing and RFC 8785 (JCS) canonical JSON helpers."""

from __future__ import annotations

import base64
import binascii
import hashlib
import re
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import rfc8785
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

ALGORITHM = "Ed25519"
CANONICALIZATION = "RFC8785"
RAW_KEY_BYTES = 32
SIGNATURE_BYTES = 64
KEY_ID_PATTERN = re.compile(r"^[a-z0-9-]+$")
_REQUIRED_ENVELOPE_KEYS = frozenset(
    {"schema_version", "key_id", "algorithm", "canonicalization", "signature", "payload"}
)


class SignatureVerificationError(ValueError):
    """Raised when an envelope or Ed25519 signature fails verification."""


def validate_key_id(key_id: str) -> None:
    """Validate key_id matches lowercase alphanumeric + hyphen format."""
    if not KEY_ID_PATTERN.fullmatch(key_id):
        raise ValueError(f"Invalid key_id format: {key_id!r}")


def assert_no_floats(value: Any, path: str = "$") -> None:
    """Ensure signed catalog payloads avoid floats and non-ASCII keys for cross-lang parity."""
    if isinstance(value, bool):
        return
    if isinstance(value, float):
        raise ValueError(f"Float values are disallowed in signed payloads (at {path}).")
    if isinstance(value, list):
        for idx, item in enumerate(value):
            assert_no_floats(item, f"{path}[{idx}]")
        return
    if isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str) or not key.isascii():
                raise ValueError(f"Signed payload keys must be ASCII strings (at {path}).")
            assert_no_floats(item, f"{path}.{key}")


def canonicalize_json(payload: Mapping[str, Any]) -> bytes:
    """Serialize payload using RFC 8785 (JSON Canonicalization Scheme) to UTF-8 bytes."""
    if not isinstance(payload, Mapping):
        raise TypeError("Signed payload must be a JSON object.")
    return bytes(rfc8785.dumps(dict(payload)))


def generate_keypair() -> tuple[Ed25519PrivateKey, str]:
    """Generate a fresh Ed25519 keypair and return (signing_key, public_key_b64)."""
    signing_key = Ed25519PrivateKey.generate()
    return signing_key, public_key_to_b64(signing_key.public_key())


def public_key_to_b64(public_key: Ed25519PublicKey) -> str:
    """Encode raw 32-byte Ed25519 public key as standard Base64 (RFC 4648)."""
    raw = public_key.public_bytes(
        encoding=serialization.Encoding.Raw,
        format=serialization.PublicFormat.Raw,
    )
    return base64.b64encode(raw).decode("ascii")


def public_key_from_b64(public_key_b64: str) -> Ed25519PublicKey:
    """Decode strict standard Base64 into a raw 32-byte Ed25519 public key."""
    try:
        raw = base64.b64decode(public_key_b64.encode("ascii"), validate=True)
    except (ValueError, binascii.Error) as exc:
        raise SignatureVerificationError("Public key is not valid Base64.") from exc
    if len(raw) != RAW_KEY_BYTES:
        raise SignatureVerificationError(
            f"Ed25519 public key must be {RAW_KEY_BYTES} bytes, got {len(raw)}."
        )
    return Ed25519PublicKey.from_public_bytes(raw)


def public_key_fingerprint(public_key_b64: str) -> str:
    """Return SHA-256 hex fingerprint of raw public key bytes."""
    raw = base64.b64decode(public_key_b64.encode("ascii"), validate=True)
    return hashlib.sha256(raw).hexdigest()


def load_signing_key_from_pem(path: Path) -> Ed25519PrivateKey:
    """Load an unencrypted Ed25519 PKCS#8 PEM signing key from disk."""
    key = serialization.load_pem_private_key(path.read_bytes(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise ValueError("Provided PEM file is not an Ed25519 signing key.")
    return key


def load_signing_key_from_seed_b64(seed_b64: str) -> Ed25519PrivateKey:
    """Load an Ed25519 signing key from a raw 32-byte Base64 seed."""
    raw = base64.b64decode(seed_b64.strip().encode("ascii"), validate=True)
    if len(raw) != RAW_KEY_BYTES:
        raise ValueError(f"Ed25519 seed must be {RAW_KEY_BYTES} bytes, got {len(raw)}.")
    return Ed25519PrivateKey.from_private_bytes(raw)


def sign_payload(
    payload: Mapping[str, Any],
    signing_key: Ed25519PrivateKey,
    key_id: str,
    schema_version: str = "1",
) -> dict[str, Any]:
    """Produce a signed Ed25519 envelope over RFC 8785 canonical payload bytes."""
    validate_key_id(key_id)
    assert_no_floats(payload)
    canonical = canonicalize_json(payload)
    signature = signing_key.sign(canonical)
    signature_b64 = base64.b64encode(signature).decode("ascii")
    return {
        "schema_version": schema_version,
        "key_id": key_id,
        "algorithm": ALGORITHM,
        "canonicalization": CANONICALIZATION,
        "signature": signature_b64,
        "payload": dict(payload),
    }


def verify_envelope(envelope: Mapping[str, Any], public_keys: Mapping[str, str]) -> None:
    """Verify envelope metadata and detached Ed25519 signature against pinned keyring."""
    if not isinstance(envelope, Mapping):
        raise SignatureVerificationError("Envelope must be a JSON object.")

    missing = _REQUIRED_ENVELOPE_KEYS - set(envelope.keys())
    if missing:
        raise SignatureVerificationError(f"Envelope missing fields: {sorted(missing)}")

    if envelope.get("algorithm") != ALGORITHM:
        raise SignatureVerificationError("Unsupported signature algorithm.")
    if envelope.get("canonicalization") != CANONICALIZATION:
        raise SignatureVerificationError("Unsupported canonicalization scheme.")

    key_id = envelope.get("key_id")
    if not isinstance(key_id, str) or not KEY_ID_PATTERN.fullmatch(key_id):
        raise SignatureVerificationError("Invalid key_id in envelope.")

    public_key_b64 = public_keys.get(key_id)
    if not public_key_b64:
        raise SignatureVerificationError(f"Unknown key_id: {key_id}")

    sig_b64 = envelope.get("signature")
    if not isinstance(sig_b64, str):
        raise SignatureVerificationError("Signature must be a Base64 string.")

    try:
        sig_bytes = base64.b64decode(sig_b64.encode("ascii"), validate=True)
    except (ValueError, binascii.Error) as exc:
        raise SignatureVerificationError("Signature is not valid Base64.") from exc

    if len(sig_bytes) != SIGNATURE_BYTES:
        raise SignatureVerificationError(
            f"Signature must be {SIGNATURE_BYTES} bytes, got {len(sig_bytes)}."
        )

    payload = envelope.get("payload")
    if not isinstance(payload, Mapping):
        raise SignatureVerificationError("Envelope payload must be a JSON object.")

    try:
        canonical = canonicalize_json(payload)
    except (TypeError, ValueError) as exc:
        raise SignatureVerificationError("Payload canonicalization failed.") from exc

    public_key = public_key_from_b64(public_key_b64)
    try:
        public_key.verify(sig_bytes, canonical)
    except InvalidSignature as exc:
        raise SignatureVerificationError("Ed25519 signature verification failed.") from exc
