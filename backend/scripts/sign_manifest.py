"""CLI to generate Ed25519 keys, sign manifests/packs with RFC 8785, and verify envelopes."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from cryptography.hazmat.primitives import serialization

from app.signing import (
    SignatureVerificationError,
    generate_keypair,
    load_signing_key_from_pem,
    load_signing_key_from_seed_b64,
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

    envelope = sign_payload(
        payload,
        signing_key,
        key_id=args.key_id,
        schema_version=args.schema_version,
    )
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(envelope, indent=2, sort_keys=False) + "\n", encoding="utf-8")
    print(f"signed={output_path} key_id={args.key_id}")
    return 0


def _load_keyring_arg(pubkey_arg: str, key_id: str | None) -> dict[str, str]:
    candidate = Path(pubkey_arg)
    if candidate.exists():
        content = candidate.read_text(encoding="utf-8").strip()
        if content.startswith("{"):
            data = json.loads(content)
            keys = data.get("keys")
            if isinstance(keys, dict):
                return {str(k): str(v) for k, v in keys.items()}
            raise ValueError("JSON keyring must contain a 'keys' object.")
        if not key_id:
            raise ValueError("--key-id is required when --pubkey points to a raw Base64 file.")
        return {key_id: content}

    if not key_id:
        raise ValueError("--key-id is required when --pubkey is a raw Base64 string.")
    return {key_id: pubkey_arg.strip()}


def _cmd_verify(args: argparse.Namespace) -> int:
    envelope = json.loads(Path(args.input).read_text(encoding="utf-8"))
    keyring = _load_keyring_arg(args.pubkey, args.key_id)
    try:
        verify_envelope(envelope, keyring)
    except SignatureVerificationError as exc:
        print(f"verification_failed={exc}", file=sys.stderr)
        return 1
    print(f"verified={args.input} key_id={envelope.get('key_id')}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Vedok Ed25519 manifest/packs signer")
    sub = parser.add_subparsers(dest="command", required=True)

    keygen = sub.add_parser("keygen", help="Generate a new Ed25519 keypair")
    keygen.add_argument("--out-dir", required=True, help="Directory outside repo to write keys")
    keygen.add_argument("--key-id", required=True, help="Key identifier (lowercase, digits, -)")
    keygen.add_argument("--force", action="store_true", help="Overwrite existing key files")
    keygen.set_defaults(func=_cmd_keygen)

    sign = sub.add_parser("sign", help="Sign a payload JSON file into an Ed25519 envelope")
    sign.add_argument("--input", required=True, help="Unsigned JSON payload file")
    sign.add_argument("--key", help="Path to Ed25519 PKCS#8 PEM signing key")
    sign.add_argument("--key-id", required=True, help="Key identifier matching pinned keyring")
    sign.add_argument("--output", required=True, help="Output signed envelope JSON path")
    sign.add_argument("--schema-version", default="1", help="Envelope schema_version")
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
