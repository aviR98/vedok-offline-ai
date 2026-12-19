"""CLI to generate Ed25519 keys, validate & sign manifests/packs (RFC 8785), and verify."""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from pydantic import ValidationError

from app.schemas.manifest import ManifestPayload
from app.schemas.packs import PacksPayload
from app.signing import (
    KeyMetadata,
    SignatureVerificationError,
    assert_no_placeholder_hashes,
    generate_keypair,
    load_keyring_data,
    load_signing_key_from_pem,
    load_signing_key_from_seed_b64,
    parse_iso_utc,
    public_key_fingerprint,
    sign_payload,
    validate_key_id,
    verify_envelope,
)


def _write_private_pem(path: Path, pem_bytes: bytes, *, force: bool) -> None:
    flags = os.O_WRONLY | os.O_CREAT | (os.O_TRUNC if force else os.O_EXCL)
    fd = os.open(path, flags, 0o600)
    with os.fdopen(fd, "wb") as handle:
        handle.write(pem_bytes)
    os.chmod(path, 0o600)


def validate_catalog_payload(
    payload: dict[str, Any],
    *,
    kind: str = "auto",
    model_manifest_path: Path | None = None,
    now: datetime | None = None,
) -> str:
    """Validate payload schema, placeholder hashes, expiry window, and model references."""
    resolved_kind = kind
    if resolved_kind == "auto":
        if "models" in payload:
            resolved_kind = "manifest"
        elif "packs" in payload:
            resolved_kind = "packs"
        else:
            raise ValueError("Cannot determine payload kind; expected 'models' or 'packs'.")

    if resolved_kind == "raw":
        return "raw"

    try:
        if resolved_kind == "manifest":
            validated_manifest = ManifestPayload.model_validate(payload)
            issued_at = validated_manifest.issued_at
            expires_at = validated_manifest.expires_at
        elif resolved_kind == "packs":
            validated_packs = PacksPayload.model_validate(payload)
            issued_at = validated_packs.issued_at
            expires_at = validated_packs.expires_at
        else:
            raise ValueError(f"Unsupported payload kind: {resolved_kind!r}")
    except ValidationError as exc:
        raise ValueError(f"Payload schema validation failed: {exc}") from exc

    assert_no_placeholder_hashes(payload)

    issued_dt = parse_iso_utc(issued_at)
    expires_dt = parse_iso_utc(expires_at)
    check_time = now.astimezone(UTC) if now is not None else datetime.now(UTC)
    if expires_dt <= issued_dt:
        raise ValueError("Payload expires_at must be after issued_at.")
    if expires_dt <= check_time:
        raise ValueError("Payload expires_at must be in the future.")

    if resolved_kind == "packs" and model_manifest_path is not None:
        manifest_doc = json.loads(model_manifest_path.read_text(encoding="utf-8"))
        manifest_body = manifest_doc.get("payload", manifest_doc)
        parsed_manifest = ManifestPayload.model_validate(manifest_body)
        known_model_ids = {m.id for m in parsed_manifest.models}
        for pack in validated_packs.packs:
            if pack.recommended_model_id not in known_model_ids:
                raise ValueError(
                    f"Pack {pack.id!r} references unknown recommended_model_id "
                    f"{pack.recommended_model_id!r}."
                )

    return resolved_kind


def _load_extra_signers(raw_specs: list[str]) -> list[tuple[str, Ed25519PrivateKey]]:
    signers: list[tuple[str, Ed25519PrivateKey]] = []
    for spec in raw_specs:
        if ":" not in spec:
            raise ValueError(f"Invalid --extra-signer {spec!r}; expected KEY_ID:PEM_PATH.")
        extra_key_id, pem_path = spec.split(":", 1)
        validate_key_id(extra_key_id)
        signers.append((extra_key_id, load_signing_key_from_pem(Path(pem_path))))
    return signers


def _cmd_keygen(args: argparse.Namespace) -> int:
    validate_key_id(args.key_id)
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    priv_path = out_dir / "signing.pem"
    pub_path = out_dir / "public.b64"

    signing_key, public_b64 = generate_keypair()
    pem_bytes = signing_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    _write_private_pem(priv_path, pem_bytes, force=args.force)
    pub_path.write_text(f"{public_b64}\n", encoding="utf-8")

    print(f"key_id={args.key_id}")
    print(f"public_key_b64={public_b64}")
    print(f"fingerprint_sha256={public_key_fingerprint(public_b64)}")
    print(f"wrote_signing_key={priv_path} (mode 0600 — keep offline, NEVER commit)")
    print(f"wrote_public_key={pub_path}")
    return 0


def _cmd_sign(args: argparse.Namespace) -> int:
    validate_key_id(args.key_id)
    if args.key:
        signing_key = load_signing_key_from_pem(Path(args.key))
    else:
        seed_b64 = os.environ.get("VEDOK_MANIFEST_SIGNING_SEED_B64", "").strip()
        if not seed_b64:
            print("Provide --key or VEDOK_MANIFEST_SIGNING_SEED_B64.", file=sys.stderr)
            return 2
        signing_key = load_signing_key_from_seed_b64(seed_b64)

    payload = json.loads(Path(args.input).read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        print("Input payload JSON must be an object.", file=sys.stderr)
        return 2

    model_manifest_path = Path(args.model_manifest) if args.model_manifest else None
    try:
        validate_catalog_payload(
            payload,
            kind=args.kind,
            model_manifest_path=model_manifest_path,
        )
        additional_signers = _load_extra_signers(args.extra_signer or [])
    except ValueError as exc:
        print(f"validation_failed={exc}", file=sys.stderr)
        return 2

    envelope = sign_payload(
        payload,
        signing_key,
        key_id=args.key_id,
        schema_version=args.schema_version,
        additional_signers=additional_signers or None,
    )
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(envelope, indent=2, sort_keys=False) + "\n", encoding="utf-8")
    print(f"signed={output_path} key_id={args.key_id}")
    return 0


def _load_keyring_arg(
    pubkey_arg: str,
    key_id: str | None,
) -> tuple[dict[str, str], frozenset[str], dict[str, KeyMetadata]]:
    candidate = Path(pubkey_arg)
    if candidate.exists():
        content = candidate.read_text(encoding="utf-8").strip()
        if content.startswith("{"):
            data = json.loads(content)
            if not isinstance(data, dict):
                raise ValueError("JSON keyring must be an object.")
            keyring = load_keyring_data(data)
            return keyring.keys, keyring.revoked_key_ids, keyring.key_metadata
        if not key_id:
            raise ValueError("--key-id is required when --pubkey points to a raw Base64 file.")
        return {key_id: content}, frozenset(), {}

    if not key_id:
        raise ValueError("--key-id is required when --pubkey is a raw Base64 string.")
    return {key_id: pubkey_arg.strip()}, frozenset(), {}


def _cmd_verify(args: argparse.Namespace) -> int:
    envelope = json.loads(Path(args.input).read_text(encoding="utf-8"))
    keys, revoked_key_ids, key_metadata = _load_keyring_arg(args.pubkey, args.key_id)
    try:
        verified_key_id = verify_envelope(
            envelope,
            keys,
            revoked_key_ids=revoked_key_ids,
            key_metadata=key_metadata,
        )
    except SignatureVerificationError as exc:
        print(f"verification_failed={exc}", file=sys.stderr)
        return 1
    print(f"verified={args.input} key_id={verified_key_id}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Vedok Ed25519 manifest/packs signer")
    sub = parser.add_subparsers(dest="command", required=True)

    keygen = sub.add_parser("keygen", help="Generate a new Ed25519 keypair")
    keygen.add_argument("--out-dir", required=True, help="Directory outside repo to write keys")
    keygen.add_argument("--key-id", required=True, help="Key identifier (lowercase, digits, -)")
    keygen.add_argument("--force", action="store_true", help="Overwrite existing key files")
    keygen.set_defaults(func=_cmd_keygen)

    sign = sub.add_parser("sign", help="Validate & sign a payload JSON file into an envelope")
    sign.add_argument("--input", required=True, help="Unsigned JSON payload file")
    sign.add_argument("--key", help="Path to Ed25519 PKCS#8 PEM signing key")
    sign.add_argument("--key-id", required=True, help="Key identifier matching pinned keyring")
    sign.add_argument("--output", required=True, help="Output signed envelope JSON path")
    sign.add_argument("--schema-version", default="1", help="Envelope schema_version")
    sign.add_argument(
        "--kind",
        choices=("auto", "manifest", "packs", "raw"),
        default="auto",
        help="Payload schema validation mode (default: auto)",
    )
    sign.add_argument(
        "--model-manifest",
        help="Optional manifest JSON path to verify packs recommended_model_id references",
    )
    sign.add_argument(
        "--extra-signer",
        action="append",
        help="Additional signer for dual-signed signatures[] as KEY_ID:PEM_PATH",
    )
    sign.set_defaults(func=_cmd_sign)

    verify = sub.add_parser("verify", help="Verify a signed Ed25519 envelope JSON file")
    verify.add_argument("--input", required=True, help="Signed envelope JSON path")
    verify.add_argument("--pubkey", required=True, help="Keyring JSON, public.b64 path, or b64")
    verify.add_argument("--key-id", help="Key ID (required for raw public key input)")
    verify.set_defaults(func=_cmd_verify)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
