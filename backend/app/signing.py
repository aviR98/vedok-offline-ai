"""Ed25519 detached signing and RFC 8785 (JCS) canonical JSON helpers."""

from __future__ import annotations

import base64
import binascii
import hashlib
import re
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

import rfc8785
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

SCHEMA_VERSION = "1"
ALGORITHM = "Ed25519"
CANONICALIZATION = "RFC8785"
RAW_KEY_BYTES = 32
SIGNATURE_BYTES = 64
KEY_ID_PATTERN = re.compile(r"^[a-z0-9-]+$")
PLACEHOLDER_HASH_PATTERN = re.compile(r"^(?:0{16,}|10{16,})")
VALID_KEY_STATUSES = frozenset({"active", "retiring", "revoked", "dev"})
_REQUIRED_ENVELOPE_KEYS = frozenset(
    {"schema_version", "key_id", "algorithm", "canonicalization", "signature", "payload"}
)
_REQUIRED_SIG_ENTRY_KEYS = frozenset({"key_id", "algorithm", "signature"})

KeyStatus = Literal["active", "retiring", "revoked", "dev"]


class SignatureVerificationError(ValueError):
    """Raised when an envelope or Ed25519 signature fails verification."""


@dataclass(frozen=True)
class KeyMetadata:
    """Lifecycle metadata for a pinned Ed25519 verification key."""

    status: KeyStatus = "active"
    not_before: str | None = None
    not_after: str | None = None


@dataclass(frozen=True)
class Keyring:
    """Pinned Ed25519 keyring with revocation list and lifecycle metadata."""

    keys: dict[str, str]
    default_key_id: str | None = None
    revoked_key_ids: frozenset[str] = frozenset()
    key_metadata: dict[str, KeyMetadata] = field(default_factory=dict)

    def active_dev_key_ids(self) -> list[str]:
        """Return non-revoked key IDs flagged as dev-only."""
        return sorted(
            key_id
            for key_id in self.keys
            if key_id not in self.revoked_key_ids
            and (meta := self.key_metadata.get(key_id)) is not None
            and meta.status == "dev"
        )


def parse_iso_utc(value: str) -> datetime:
    """Parse an ISO-8601 UTC timestamp string (ending in Z or explicit offset)."""
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError(f"Timestamp must include UTC timezone: {value!r}")
    return parsed.astimezone(UTC)


def load_keyring_data(raw: Mapping[str, Any]) -> Keyring:
    """Parse and validate a public_keys.json object into a typed Keyring."""
    keys = raw.get("keys")
    if not isinstance(keys, dict) or not keys:
        raise ValueError("public_keys.json must contain a non-empty 'keys' object.")
    if not all(isinstance(k, str) and isinstance(v, str) for k, v in keys.items()):
        raise ValueError("public_keys.json entries must map string key_id to Base64 string.")
    for key_id in keys:
        validate_key_id(key_id)

    raw_revoked = raw.get("revoked_key_ids", [])
    if not isinstance(raw_revoked, list) or not all(isinstance(k, str) for k in raw_revoked):
        raise ValueError("public_keys.json 'revoked_key_ids' must be a list of strings.")
    for key_id in raw_revoked:
        validate_key_id(key_id)

    raw_meta = raw.get("key_metadata", {})
    if not isinstance(raw_meta, dict):
        raise ValueError("public_keys.json 'key_metadata' must be an object.")
    parsed_meta: dict[str, KeyMetadata] = {}
    for key_id, entry in raw_meta.items():
        if not isinstance(key_id, str) or not isinstance(entry, dict):
            raise ValueError("public_keys.json 'key_metadata' entries must be objects.")
        validate_key_id(key_id)
        status = entry.get("status", "active")
        if status not in VALID_KEY_STATUSES:
            raise ValueError(f"Invalid key status for {key_id!r}: {status!r}")
        not_before = entry.get("not_before")
        not_after = entry.get("not_after")
        if not_before is not None:
            if not isinstance(not_before, str):
                raise ValueError(f"Invalid not_before for {key_id!r}.")
            parse_iso_utc(not_before)
        if not_after is not None:
            if not isinstance(not_after, str):
                raise ValueError(f"Invalid not_after for {key_id!r}.")
            parse_iso_utc(not_after)
        parsed_meta[key_id] = KeyMetadata(
            status=status,
            not_before=not_before,
            not_after=not_after,
        )

    default_key_id = raw.get("default_key_id")
    if default_key_id is not None:
        if not isinstance(default_key_id, str):
            raise ValueError("public_keys.json 'default_key_id' must be a string.")
        validate_key_id(default_key_id)

    return Keyring(
        keys=dict(keys),
        default_key_id=default_key_id,
        revoked_key_ids=frozenset(raw_revoked),
        key_metadata=parsed_meta,
    )


def validate_key_id(key_id: str) -> None:
    """Validate key_id matches lowercase alphanumeric + hyphen format."""
    if not KEY_ID_PATTERN.fullmatch(key_id):
        raise ValueError(f"Invalid key_id format: {key_id!r}")


def assert_no_placeholder_hashes(payload: Mapping[str, Any]) -> None:
    """Reject placeholder artifact SHA-256 digests matching ^0{16,} or ^10{16,}."""
    for collection_key in ("models", "packs"):
        items = payload.get(collection_key)
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, Mapping):
                continue
            digest = item.get("sha256")
            if isinstance(digest, str) and PLACEHOLDER_HASH_PATTERN.match(digest):
                item_id = item.get("id", "<unknown>")
                raise ValueError(
                    f"Placeholder sha256 detected for {collection_key}[{item_id!r}]: {digest}"
                )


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


def _decode_signature_b64(sig_b64: Any) -> bytes:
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
    return sig_bytes


def sign_payload(
    payload: Mapping[str, Any],
    signing_key: Ed25519PrivateKey,
    key_id: str,
    schema_version: str = SCHEMA_VERSION,
    additional_signers: Sequence[tuple[str, Ed25519PrivateKey]] | None = None,
) -> dict[str, Any]:
    """Produce a signed Ed25519 envelope (optionally dual-signed via signatures[])."""
    if schema_version != SCHEMA_VERSION:
        raise ValueError(f"Unsupported schema_version: {schema_version!r}")
    validate_key_id(key_id)
    assert_no_floats(payload)
    canonical = canonicalize_json(payload)
    signature_b64 = base64.b64encode(signing_key.sign(canonical)).decode("ascii")

    envelope: dict[str, Any] = {
        "schema_version": schema_version,
        "key_id": key_id,
        "algorithm": ALGORITHM,
        "canonicalization": CANONICALIZATION,
        "signature": signature_b64,
        "payload": dict(payload),
    }

    if additional_signers:
        seen_ids = {key_id}
        entries: list[dict[str, str]] = [
            {"key_id": key_id, "algorithm": ALGORITHM, "signature": signature_b64}
        ]
        for extra_key_id, extra_key in additional_signers:
            validate_key_id(extra_key_id)
            if extra_key_id in seen_ids:
                raise ValueError(f"Duplicate key_id in signatures: {extra_key_id!r}")
            seen_ids.add(extra_key_id)
            extra_sig_b64 = base64.b64encode(extra_key.sign(canonical)).decode("ascii")
            entries.append(
                {
                    "key_id": extra_key_id,
                    "algorithm": ALGORITHM,
                    "signature": extra_sig_b64,
                }
            )
        envelope["signatures"] = entries

    return envelope


def _check_key_lifecycle(
    key_id: str,
    *,
    revoked_set: frozenset[str],
    key_metadata: Mapping[str, KeyMetadata],
    check_time: datetime,
) -> None:
    meta = key_metadata.get(key_id)
    if key_id in revoked_set or (meta is not None and meta.status == "revoked"):
        raise SignatureVerificationError(f"Key is revoked: {key_id}")
    if meta is not None:
        if meta.not_before is not None and check_time < parse_iso_utc(meta.not_before):
            raise SignatureVerificationError(f"Key is not yet valid: {key_id}")
        if meta.not_after is not None and check_time > parse_iso_utc(meta.not_after):
            raise SignatureVerificationError(f"Key has expired: {key_id}")


def _verify_candidate(
    key_id: str,
    sig_bytes: bytes,
    canonical: bytes,
    *,
    public_keys: Mapping[str, str],
    revoked_set: frozenset[str],
    key_metadata: Mapping[str, KeyMetadata],
    check_time: datetime,
) -> None:
    _check_key_lifecycle(
        key_id,
        revoked_set=revoked_set,
        key_metadata=key_metadata,
        check_time=check_time,
    )
    public_key_b64 = public_keys.get(key_id)
    if not public_key_b64:
        raise SignatureVerificationError(f"Unknown key_id: {key_id}")
    public_key = public_key_from_b64(public_key_b64)
    try:
        public_key.verify(sig_bytes, canonical)
    except InvalidSignature as exc:
        raise SignatureVerificationError("Ed25519 signature verification failed.") from exc


def verify_envelope(
    envelope: Mapping[str, Any],
    public_keys: Mapping[str, str],
    *,
    revoked_key_ids: Collection[str] = (),
    key_metadata: Mapping[str, KeyMetadata] | None = None,
    now: datetime | None = None,
) -> str:
    """Verify envelope metadata and detached Ed25519 signature(s); return verified key_id."""
    if not isinstance(envelope, Mapping):
        raise SignatureVerificationError("Envelope must be a JSON object.")

    missing = _REQUIRED_ENVELOPE_KEYS - set(envelope.keys())
    if missing:
        raise SignatureVerificationError(f"Envelope missing fields: {sorted(missing)}")

    if envelope.get("schema_version") != SCHEMA_VERSION:
        raise SignatureVerificationError("Unsupported schema_version.")
    if envelope.get("algorithm") != ALGORITHM:
        raise SignatureVerificationError("Unsupported signature algorithm.")
    if envelope.get("canonicalization") != CANONICALIZATION:
        raise SignatureVerificationError("Unsupported canonicalization scheme.")

    key_id = envelope.get("key_id")
    if not isinstance(key_id, str) or not KEY_ID_PATTERN.fullmatch(key_id):
        raise SignatureVerificationError("Invalid key_id in envelope.")
    top_sig_bytes = _decode_signature_b64(envelope.get("signature"))

    payload = envelope.get("payload")
    if not isinstance(payload, Mapping):
        raise SignatureVerificationError("Envelope payload must be a JSON object.")

    try:
        canonical = canonicalize_json(payload)
    except (TypeError, ValueError) as exc:
        raise SignatureVerificationError("Payload canonicalization failed.") from exc

    revoked_set = frozenset(revoked_key_ids)
    meta_map = key_metadata or {}
    check_time = now.astimezone(UTC) if now is not None else datetime.now(UTC)

    signatures = envelope.get("signatures")
    if signatures is None:
        _verify_candidate(
            key_id,
            top_sig_bytes,
            canonical,
            public_keys=public_keys,
            revoked_set=revoked_set,
            key_metadata=meta_map,
            check_time=check_time,
        )
        return key_id

    if not isinstance(signatures, list) or not signatures:
        raise SignatureVerificationError("Envelope 'signatures' must be a non-empty list.")

    verified_key_id: str | None = None
    candidate_errors: list[str] = []
    for entry in signatures:
        if not isinstance(entry, Mapping):
            raise SignatureVerificationError("Signature entry must be a JSON object.")
        if not _REQUIRED_SIG_ENTRY_KEYS.issubset(entry.keys()):
            raise SignatureVerificationError("Signature entry missing required fields.")
        if entry.get("algorithm") != ALGORITHM:
            raise SignatureVerificationError("Unsupported signature algorithm.")
        entry_key_id = entry.get("key_id")
        if not isinstance(entry_key_id, str) or not KEY_ID_PATTERN.fullmatch(entry_key_id):
            raise SignatureVerificationError("Invalid key_id in signature entry.")
        entry_sig_bytes = _decode_signature_b64(entry.get("signature"))

        try:
            _check_key_lifecycle(
                entry_key_id,
                revoked_set=revoked_set,
                key_metadata=meta_map,
                check_time=check_time,
            )
        except SignatureVerificationError as exc:
            candidate_errors.append(str(exc))
            continue

        public_key_b64 = public_keys.get(entry_key_id)
        if not public_key_b64:
            candidate_errors.append(f"Unknown key_id: {entry_key_id}")
            continue

        public_key = public_key_from_b64(public_key_b64)
        try:
            public_key.verify(entry_sig_bytes, canonical)
        except InvalidSignature as exc:
            raise SignatureVerificationError("Ed25519 signature verification failed.") from exc

        if verified_key_id is None:
            verified_key_id = entry_key_id

    if verified_key_id is None:
        detail = "; ".join(candidate_errors) if candidate_errors else "No valid signature found."
        raise SignatureVerificationError(detail)
    return verified_key_id
