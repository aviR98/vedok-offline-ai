"""Sync model manifest SHA-256, byte sizes, and commit-pinned URLs from Hugging Face Hub."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.config import DATA_DIR
from app.schemas.manifest import ManifestPayload
from app.signing import (
    assert_no_floats,
    assert_no_placeholder_hashes,
    load_signing_key_from_pem,
    load_signing_key_from_seed_b64,
    sign_payload,
    validate_key_id,
)

HF_API_BASE = "https://huggingface.co/api/models"
HF_RESOLVE_BASE = "https://huggingface.co"
COMMIT_SHA_RE = re.compile(r"^[0-9a-f]{40}$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


@dataclass(frozen=True)
class HfModelSource:
    """Official non-gated Hugging Face Hub GGUF artifact coordinates."""

    repo_id: str
    filename: str


DEFAULT_HF_SOURCES: dict[str, HfModelSource] = {
    "llama-3.2-1b-instruct-q4_k_m": HfModelSource(
        repo_id="bartowski/Llama-3.2-1B-Instruct-GGUF",
        filename="Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    ),
    "gemma-3-1b-it-q4_k_m": HfModelSource(
        # Verified ungated on HF API (chosen over bartowski/google_gemma-3-1b-it-GGUF).
        repo_id="ggml-org/gemma-3-1b-it-GGUF",
        filename="gemma-3-1b-it-Q4_K_M.gguf",
    ),
    "qwen2.5-1.5b-instruct-q4_k_m": HfModelSource(
        repo_id="Qwen/Qwen2.5-1.5B-Instruct-GGUF",
        filename="qwen2.5-1.5b-instruct-q4_k_m.gguf",
    ),
    "qwen2.5-3b-instruct-q4_k_m": HfModelSource(
        repo_id="Qwen/Qwen2.5-3B-Instruct-GGUF",
        filename="qwen2.5-3b-instruct-q4_k_m.gguf",
    ),
    "phi-3.5-mini-instruct-q4_k_m": HfModelSource(
        repo_id="bartowski/Phi-3.5-mini-instruct-GGUF",
        filename="Phi-3.5-mini-instruct-Q4_K_M.gguf",
    ),
}


@dataclass(frozen=True)
class HfArtifactMetadata:
    """Exact immutable Hugging Face LFS metadata for one GGUF file."""

    repo_id: str
    filename: str
    commit_sha: str
    sha256: str
    size_bytes: int
    download_url: str


def _fetch_json(url: str, *, timeout: float = 15.0) -> Any:
    if not url.startswith("https://huggingface.co/"):
        raise ValueError(f"Refusing non-HuggingFace URL: {url!r}")
    req = urllib.request.Request(  # noqa: S310
        url,
        headers={"User-Agent": "vedok-sync-hf-manifest/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        return json.loads(resp.read().decode("utf-8"))


def fetch_hf_artifact(source: HfModelSource, *, timeout: float = 15.0) -> HfArtifactMetadata:
    """Query HF Hub API for commit SHA, LFS sha256, and exact byte length."""
    model_url = f"{HF_API_BASE}/{source.repo_id}"
    info = _fetch_json(model_url, timeout=timeout)
    if not isinstance(info, dict):
        raise ValueError(f"Unexpected HF model info response for {source.repo_id}.")
    if info.get("gated"):
        raise ValueError(f"HF repo {source.repo_id!r} is gated and cannot be downloaded directly.")

    commit_sha = info.get("sha")
    if not isinstance(commit_sha, str) or not COMMIT_SHA_RE.fullmatch(commit_sha):
        raise ValueError(f"Invalid commit SHA for {source.repo_id!r}: {commit_sha!r}")

    tree_url = f"{HF_API_BASE}/{source.repo_id}/tree/{commit_sha}"
    entries = _fetch_json(tree_url, timeout=timeout)
    if not isinstance(entries, list):
        raise ValueError(f"Unexpected HF tree response for {source.repo_id}.")

    matched = next(
        (
            entry
            for entry in entries
            if isinstance(entry, dict) and entry.get("path") == source.filename
        ),
        None,
    )
    if matched is None:
        raise ValueError(f"File {source.filename!r} not found in {source.repo_id}@{commit_sha}.")

    lfs = matched.get("lfs")
    if not isinstance(lfs, dict):
        raise ValueError(f"Missing LFS metadata for {source.repo_id}/{source.filename}.")
    sha256 = lfs.get("oid")
    if not isinstance(sha256, str) or not SHA256_RE.fullmatch(sha256):
        raise ValueError(f"Invalid LFS sha256 for {source.repo_id}/{source.filename}: {sha256!r}")

    size_raw = lfs.get("size", matched.get("size"))
    if not isinstance(size_raw, int) or size_raw <= 0:
        raise ValueError(f"Invalid size for {source.repo_id}/{source.filename}: {size_raw!r}")
    file_size = matched.get("size")
    if isinstance(file_size, int) and file_size != size_raw:
        raise ValueError(
            f"LFS size ({size_raw}) != tree size ({file_size}) "
            f"for {source.repo_id}/{source.filename}."
        )

    encoded_filename = urllib.parse.quote(source.filename, safe="")
    download_url = f"{HF_RESOLVE_BASE}/{source.repo_id}/resolve/{commit_sha}/{encoded_filename}"
    return HfArtifactMetadata(
        repo_id=source.repo_id,
        filename=source.filename,
        commit_sha=commit_sha,
        sha256=sha256,
        size_bytes=size_raw,
        download_url=download_url,
    )


def load_sources(path: Path | None) -> dict[str, HfModelSource]:
    """Load optional JSON override mapping model_id -> {repo_id, filename}."""
    if path is None:
        return dict(DEFAULT_HF_SOURCES)
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("Sources JSON must map model_id -> {repo_id, filename}.")
    sources: dict[str, HfModelSource] = {}
    for model_id, item in raw.items():
        if not isinstance(model_id, str) or not isinstance(item, dict):
            raise ValueError("Sources entries must be objects.")
        repo_id = item.get("repo_id")
        filename = item.get("filename")
        if not isinstance(repo_id, str) or not isinstance(filename, str):
            raise ValueError(f"Invalid source mapping for {model_id!r}.")
        sources[model_id] = HfModelSource(repo_id=repo_id, filename=filename)
    return sources


def _resolve_cdn_base_url(cdn_base_url: str | None) -> str | None:
    """Return normalized https:// CDN base URL from arg or MODEL_CDN_BASE_URL, or None."""
    raw = os.environ.get("MODEL_CDN_BASE_URL", "") if cdn_base_url is None else cdn_base_url
    cleaned = raw.strip().rstrip("/")
    if not cleaned:
        return None
    if not cleaned.startswith("https://") or any(ch.isspace() for ch in cleaned):
        raise ValueError("MODEL_CDN_BASE_URL must be a valid https:// base URL without whitespace.")
    return cleaned


def sync_manifest_payload(
    payload: dict[str, Any],
    sources: dict[str, HfModelSource],
    *,
    fetcher: Any | None = None,
    cdn_base_url: str | None = None,
) -> dict[str, Any]:
    """Return a validated manifest payload updated with exact live HF LFS metadata."""
    models = payload.get("models")
    if not isinstance(models, list) or not models:
        raise ValueError("manifest.payload.json must contain a non-empty 'models' list.")

    active_fetcher = fetch_hf_artifact if fetcher is None else fetcher
    resolved_cdn = _resolve_cdn_base_url(cdn_base_url)
    updated_models: list[dict[str, Any]] = []
    for entry in models:
        if not isinstance(entry, dict):
            raise ValueError("Model entry must be an object.")
        model_id = entry.get("id")
        if not isinstance(model_id, str) or model_id not in sources:
            raise ValueError(f"No Hugging Face source configured for model_id {model_id!r}.")
        meta: HfArtifactMetadata = active_fetcher(sources[model_id])
        download_url = f"{resolved_cdn}/{model_id}.gguf" if resolved_cdn else meta.download_url
        updated_models.append(
            {
                **entry,
                "size_bytes": meta.size_bytes,
                "sha256": meta.sha256,
                "download_url": download_url,
            }
        )

    updated = {**payload, "models": updated_models}
    ManifestPayload.model_validate(updated)
    assert_no_floats(updated)
    assert_no_placeholder_hashes(updated)
    return updated


def _resolve_signing_key(key_path: str | None) -> Any:
    if key_path:
        return load_signing_key_from_pem(Path(key_path))
    seed_b64 = os.environ.get("VEDOK_MANIFEST_SIGNING_SEED_B64", "").strip()
    if not seed_b64:
        raise ValueError(
            "Refusing to modify manifest files without signing key: pass --key or set "
            "VEDOK_MANIFEST_SIGNING_SEED_B64."
        )
    return load_signing_key_from_seed_b64(seed_b64)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Sync Vedok model manifest with live Hugging Face LFS hashes & commit URLs"
    )
    parser.add_argument(
        "--payload",
        default=str(DATA_DIR / "manifest.payload.json"),
        help="Path to manifest.payload.json",
    )
    parser.add_argument(
        "--output",
        default=str(DATA_DIR / "manifest.json"),
        help="Path to signed manifest.json envelope",
    )
    parser.add_argument("--sources", help="Optional JSON mapping model_id -> {repo_id, filename}")
    parser.add_argument(
        "--key", help="Path to Ed25519 PKCS#8 PEM signing key (required with --write)"
    )
    parser.add_argument("--key-id", help="Signing key_id (required with --write)")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--dry-run",
        action="store_true",
        help="Print updated payload JSON to stdout without modifying files (default)",
    )
    mode.add_argument(
        "--write",
        action="store_true",
        help="Atomically write updated manifest.payload.json and re-signed manifest.json",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    payload_path = Path(args.payload)
    output_path = Path(args.output)
    sources = load_sources(Path(args.sources) if args.sources else None)
    raw_payload = json.loads(payload_path.read_text(encoding="utf-8"))
    if not isinstance(raw_payload, dict):
        print("Input manifest payload must be a JSON object.", file=sys.stderr)
        return 2

    try:
        updated_payload = sync_manifest_payload(raw_payload, sources)
    except Exception as exc:
        print(f"sync_failed={exc}", file=sys.stderr)
        return 1

    if not args.write:
        print(json.dumps(updated_payload, indent=2))
        return 0

    if not args.key_id:
        print("--key-id is required when using --write.", file=sys.stderr)
        return 2
    try:
        validate_key_id(args.key_id)
        signing_key = _resolve_signing_key(args.key)
    except ValueError as exc:
        print(f"signing_failed={exc}", file=sys.stderr)
        return 2

    envelope = sign_payload(updated_payload, signing_key, key_id=args.key_id)
    payload_tmp = payload_path.with_suffix(payload_path.suffix + ".tmp")
    envelope_tmp = output_path.with_suffix(output_path.suffix + ".tmp")
    payload_tmp.write_text(json.dumps(updated_payload, indent=2) + "\n", encoding="utf-8")
    envelope_tmp.write_text(json.dumps(envelope, indent=2) + "\n", encoding="utf-8")
    os.replace(payload_tmp, payload_path)
    os.replace(envelope_tmp, output_path)
    print(
        f"synced_and_signed={output_path} key_id={args.key_id} "
        f"models={len(updated_payload['models'])}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
