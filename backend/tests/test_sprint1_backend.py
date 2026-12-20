"""Sprint 1 backend hardening tests (FDE-B01 through FDE-B05)."""

from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

from app.config import Settings
from app.limiter import build_storage_options, resolve_rate_limit_secret
from app.main import create_app
from app.schemas.telemetry import BenchmarkSubmission
from app.services.catalog import CatalogError
from app.services.telemetry_store import RedisTelemetryStore, create_telemetry_store
from app.signing import (
    KeyMetadata,
    SignatureVerificationError,
    assert_no_placeholder_hashes,
    generate_keypair,
    sign_payload,
    verify_envelope,
)
from scripts import build_packs, sign_manifest, sync_hf_manifest


class _FakePipeline:
    def __init__(self, store: _FakeRedis, *, transaction: bool) -> None:
        self._store = store
        self._ops: list[tuple[str, tuple[Any, ...]]] = []

    def sadd(self, key: str, value: str) -> _FakePipeline:
        self._ops.append(("sadd", (key, value)))
        return self

    def rpush(self, key: str, value: str) -> _FakePipeline:
        self._ops.append(("rpush", (key, value)))
        return self

    def ltrim(self, key: str, start: int, end: int) -> _FakePipeline:
        self._ops.append(("ltrim", (key, start, end)))
        return self

    def lrange(self, key: str, start: int, end: int) -> _FakePipeline:
        self._ops.append(("lrange", (key, start, end)))
        return self

    def execute(self) -> list[Any]:
        results: list[Any] = []
        for op, args in self._ops:
            if op == "sadd":
                key, value = args
                self._store.sets.setdefault(key, set()).add(value)
                results.append(1)
            elif op == "rpush":
                key, value = args
                self._store.lists.setdefault(key, []).append(value)
                results.append(len(self._store.lists[key]))
            elif op == "ltrim":
                key, start, end = args
                items = self._store.lists.get(key, [])
                sliced = items[start:] if end == -1 else items[start : end + 1]
                self._store.lists[key] = sliced
                results.append(True)
            elif op == "lrange":
                key, start, end = args
                items = self._store.lists.get(key, [])
                results.append(items[start:] if end == -1 else items[start : end + 1])
        self._ops.clear()
        return results


class _FakeRedis:
    def __init__(self) -> None:
        self.sets: dict[str, set[str]] = {}
        self.lists: dict[str, list[str]] = {}

    def sismember(self, key: str, value: str) -> bool:
        return value in self.sets.get(key, set())

    def scard(self, key: str) -> int:
        return len(self.sets.get(key, set()))

    def smembers(self, key: str) -> set[str]:
        return set(self.sets.get(key, set()))

    def pipeline(self, *, transaction: bool = True) -> _FakePipeline:
        return _FakePipeline(self, transaction=transaction)


def test_verify_envelope_rejects_wrong_schema_version() -> None:
    signing_key, pub_b64 = generate_keypair()
    envelope = sign_payload({"ok": True}, signing_key, "k-1")

    with pytest.raises(SignatureVerificationError, match="schema_version"):
        verify_envelope({**envelope, "schema_version": "2"}, {"k-1": pub_b64})

    with pytest.raises(ValueError, match="schema_version"):
        sign_payload({"ok": True}, signing_key, "k-1", schema_version="2")


def test_placeholder_hash_guard_rejects_zero_and_one_prefixes() -> None:
    with pytest.raises(ValueError, match="Placeholder sha256"):
        assert_no_placeholder_hashes({"models": [{"id": "m1", "sha256": "0" * 63 + "1"}]})

    with pytest.raises(ValueError, match="Placeholder sha256"):
        assert_no_placeholder_hashes({"packs": [{"id": "p1", "sha256": "1" + "0" * 62 + "2"}]})

    assert_no_placeholder_hashes(
        {"models": [{"id": "m1", "sha256": hashlib.sha256(b"real").hexdigest()}]}
    )


def test_sign_manifest_cli_validates_schema_placeholder_expiry_and_model_ref(
    tmp_path: Path,
) -> None:
    key_dir = tmp_path / "keys"
    assert sign_manifest.main(["keygen", "--out-dir", str(key_dir), "--key-id", "k-1"]) == 0
    pem = str(key_dir / "signing.pem")

    bad_payload = tmp_path / "bad.json"
    bad_payload.write_text(json.dumps({"arbitrary": True}), encoding="utf-8")
    assert (
        sign_manifest.main(
            [
                "sign",
                "--input",
                str(bad_payload),
                "--key",
                pem,
                "--key-id",
                "k-1",
                "--output",
                str(tmp_path / "out.json"),
            ]
        )
        == 2
    )

    placeholder_manifest = {
        "manifest_version": "2026.12.1",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": [
            {
                "id": "m1",
                "name": "M1",
                "family": "f",
                "quant": "Q4_K_M",
                "kv_cache_quant": "q8_0",
                "context_length": 4096,
                "size_bytes": 100,
                "estimated_ram_mb": 512,
                "sha256": "0" * 63 + "1",
                "download_url": "https://huggingface.co/o/r/resolve/" + ("a" * 40) + "/m.gguf",
                "platforms": ["ios"],
                "license": "MIT",
                "min_app_version": "1.0.0",
            }
        ],
    }
    placeholder_file = tmp_path / "placeholder.json"
    placeholder_file.write_text(json.dumps(placeholder_manifest), encoding="utf-8")
    assert (
        sign_manifest.main(
            [
                "sign",
                "--input",
                str(placeholder_file),
                "--key",
                pem,
                "--key-id",
                "k-1",
                "--output",
                str(tmp_path / "out.json"),
            ]
        )
        == 2
    )

    expired = {
        **placeholder_manifest,
        "issued_at": "2020-01-01T00:00:00Z",
        "expires_at": "2021-01-01T00:00:00Z",
    }
    expired["models"] = [{**placeholder_manifest["models"][0], "sha256": "a" * 64}]
    expired_file = tmp_path / "expired.json"
    expired_file.write_text(json.dumps(expired), encoding="utf-8")
    assert (
        sign_manifest.main(
            [
                "sign",
                "--input",
                str(expired_file),
                "--key",
                pem,
                "--key-id",
                "k-1",
                "--output",
                str(tmp_path / "out.json"),
            ]
        )
        == 2
    )

    manifest_file = tmp_path / "valid_manifest.json"
    valid_manifest = {
        **expired,
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
    }
    manifest_file.write_text(json.dumps(valid_manifest), encoding="utf-8")
    bad_pack = {
        "packs_version": "2026.12.1",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "packs": [
            {
                "id": "p1",
                "title": "Pack",
                "summary": "Summary",
                "category": "basics",
                "recommended_model_id": "missing-model",
                "size_bytes": 123,
                "sha256": "b" * 64,
                "download_url": "https://github.com/aviR98/vedok-offline-ai/releases/download/t/p1.sqlite",
                "platforms": ["ios"],
                "license": "MIT",
            }
        ],
    }
    bad_pack_file = tmp_path / "bad_pack.json"
    bad_pack_file.write_text(json.dumps(bad_pack), encoding="utf-8")
    assert (
        sign_manifest.main(
            [
                "sign",
                "--input",
                str(bad_pack_file),
                "--key",
                pem,
                "--key-id",
                "k-1",
                "--model-manifest",
                str(manifest_file),
                "--output",
                str(tmp_path / "out.json"),
            ]
        )
        == 2
    )


def test_sync_hf_manifest_updates_metadata_and_refuses_write_without_key(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    commit = "a" * 40
    digest = hashlib.sha256(b"gguf-bytes").hexdigest()
    payload = {
        "manifest_version": "2026.12.1",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": [
            {
                "id": "llama-3.2-1b-instruct-q4_k_m",
                "name": "Llama 3.2 1B Instruct",
                "family": "llama-3.2",
                "quant": "Q4_K_M",
                "kv_cache_quant": "q8_0",
                "context_length": 4096,
                "size_bytes": 100,
                "estimated_ram_mb": 1400,
                "sha256": "0" * 63 + "1",
                "download_url": "https://models.vedok.app/v1/old.gguf",
                "platforms": ["ios", "android"],
                "license": "Llama-3.2-Community",
                "min_app_version": "1.0.0",
            }
        ],
    }

    def fake_fetch(source: sync_hf_manifest.HfModelSource) -> sync_hf_manifest.HfArtifactMetadata:
        return sync_hf_manifest.HfArtifactMetadata(
            repo_id=source.repo_id,
            filename=source.filename,
            commit_sha=commit,
            sha256=digest,
            size_bytes=807_694_464,
            download_url=f"https://huggingface.co/{source.repo_id}/resolve/{commit}/{source.filename}",
        )

    monkeypatch.delenv("MODEL_CDN_BASE_URL", raising=False)
    updated = sync_hf_manifest.sync_manifest_payload(
        payload,
        sync_hf_manifest.DEFAULT_HF_SOURCES,
        fetcher=fake_fetch,
    )
    model = updated["models"][0]
    assert model["sha256"] == digest
    assert model["size_bytes"] == 807_694_464
    assert model["estimated_ram_mb"] == 1400
    assert f"/resolve/{commit}/" in model["download_url"]

    monkeypatch.setenv("MODEL_CDN_BASE_URL", "https://models.vedok.app/v1/")
    cdn_updated = sync_hf_manifest.sync_manifest_payload(
        payload,
        sync_hf_manifest.DEFAULT_HF_SOURCES,
        fetcher=fake_fetch,
    )
    cdn_model = cdn_updated["models"][0]
    assert cdn_model["sha256"] == digest
    assert cdn_model["size_bytes"] == 807_694_464
    assert cdn_model["estimated_ram_mb"] == 1400
    assert (
        cdn_model["download_url"] == "https://models.vedok.app/v1/llama-3.2-1b-instruct-q4_k_m.gguf"
    )

    monkeypatch.setenv("MODEL_CDN_BASE_URL", "http://insecure.vedok.app/v1")
    with pytest.raises(ValueError, match="https://"):
        sync_hf_manifest.sync_manifest_payload(
            payload,
            sync_hf_manifest.DEFAULT_HF_SOURCES,
            fetcher=fake_fetch,
        )

    monkeypatch.delenv("MODEL_CDN_BASE_URL", raising=False)
    payload_path = tmp_path / "manifest.payload.json"
    output_path = tmp_path / "manifest.json"
    payload_path.write_text(json.dumps(payload), encoding="utf-8")
    monkeypatch.delenv("VEDOK_MANIFEST_SIGNING_SEED_B64", raising=False)
    monkeypatch.setattr(sync_hf_manifest, "fetch_hf_artifact", fake_fetch)

    dry_rc = sync_hf_manifest.main(
        ["--payload", str(payload_path), "--output", str(output_path), "--dry-run"]
    )
    assert dry_rc == 0
    assert not output_path.exists()

    rc = sync_hf_manifest.main(
        ["--payload", str(payload_path), "--output", str(output_path), "--write", "--key-id", "k-1"]
    )
    assert rc == 2
    assert not output_path.exists()


def test_sync_hf_manifest_dry_run_respects_model_cdn_base_url(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    commit = "b" * 40
    digest = hashlib.sha256(b"cdn-gguf").hexdigest()
    payload = {
        "manifest_version": "2026.12.1",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": [
            {
                "id": "gemma-3-1b-it-q4_k_m",
                "name": "Gemma 3 1B IT",
                "family": "gemma-3",
                "quant": "Q4_K_M",
                "kv_cache_quant": "q8_0",
                "context_length": 4096,
                "size_bytes": 100,
                "estimated_ram_mb": 1450,
                "sha256": "0" * 63 + "2",
                "download_url": "https://models.vedok.app/v1/old.gguf",
                "platforms": ["ios", "android"],
                "license": "Gemma-Terms",
                "min_app_version": "1.0.0",
            }
        ],
    }

    def fake_fetch(source: sync_hf_manifest.HfModelSource) -> sync_hf_manifest.HfArtifactMetadata:
        return sync_hf_manifest.HfArtifactMetadata(
            repo_id=source.repo_id,
            filename=source.filename,
            commit_sha=commit,
            sha256=digest,
            size_bytes=806_058_240,
            download_url=f"https://huggingface.co/{source.repo_id}/resolve/{commit}/{source.filename}",
        )

    payload_path = tmp_path / "manifest.payload.json"
    payload_path.write_text(json.dumps(payload), encoding="utf-8")
    monkeypatch.setattr(sync_hf_manifest, "fetch_hf_artifact", fake_fetch)

    monkeypatch.delenv("MODEL_CDN_BASE_URL", raising=False)
    assert sync_hf_manifest.main(["--payload", str(payload_path), "--dry-run"]) == 0
    hf_out = json.loads(capsys.readouterr().out)["models"][0]
    assert hf_out["download_url"] == (
        f"https://huggingface.co/ggml-org/gemma-3-1b-it-GGUF/resolve/{commit}/gemma-3-1b-it-Q4_K_M.gguf"
    )
    assert hf_out["sha256"] == digest
    assert hf_out["size_bytes"] == 806_058_240
    assert hf_out["estimated_ram_mb"] == 1450

    monkeypatch.setenv("MODEL_CDN_BASE_URL", "https://cdn.vedok.app/models")
    assert sync_hf_manifest.main(["--payload", str(payload_path), "--dry-run"]) == 0
    cdn_out = json.loads(capsys.readouterr().out)["models"][0]
    assert cdn_out["download_url"] == "https://cdn.vedok.app/models/gemma-3-1b-it-q4_k_m.gguf"
    assert cdn_out["sha256"] == digest
    assert cdn_out["size_bytes"] == 806_058_240
    assert cdn_out["estimated_ram_mb"] == 1450


def test_build_packs_is_deterministic_and_fts5_queryable_readonly(tmp_path: Path) -> None:
    dir_a = tmp_path / "a"
    dir_b = tmp_path / "b"
    payload_a = build_packs.build_all_packs(dir_a)
    payload_b = build_packs.build_all_packs(dir_b)

    assert payload_a == payload_b
    for pack in payload_a["packs"]:
        assert pack["download_url"].startswith(
            "https://github.com/aviR98/vedok-offline-ai/releases/download/"
        )
        sqlite_a = dir_a / f"{pack['id']}.sqlite"
        sqlite_b = dir_b / f"{pack['id']}.sqlite"
        bytes_a = sqlite_a.read_bytes()
        assert bytes_a == sqlite_b.read_bytes()
        assert pack["sha256"] == hashlib.sha256(bytes_a).hexdigest()
        assert pack["size_bytes"] == len(bytes_a)

        conn = sqlite3.connect(f"file:{sqlite_a}?mode=ro", uri=True)
        try:
            rows = conn.execute(
                "SELECT count(*) FROM entries_fts WHERE entries_fts MATCH ?",
                (
                    "emergency"
                    if pack["id"] == "first-aid-emergency"
                    else "water"
                    if pack["id"] == "offline-basics"
                    else "calculus",
                ),
            ).fetchone()
            assert rows is not None and rows[0] >= 1
        finally:
            conn.close()


def test_multikey_overlap_retiring_accept_and_revoked_reject() -> None:
    old_key, old_pub = generate_keypair()
    new_key, new_pub = generate_keypair()
    dual = sign_payload(
        {"manifest_version": "1"},
        new_key,
        "key-new",
        additional_signers=[("key-old", old_key)],
    )
    assert len(dual["signatures"]) == 2
    keyring = {"key-old": old_pub, "key-new": new_pub}
    now = datetime(2026, 12, 20, tzinfo=UTC)

    # Dual-key overlap accepts new active key.
    assert verify_envelope(dual, keyring, now=now) == "key-new"

    # Retiring key still accepted during validity window.
    retiring_meta = {
        "key-old": KeyMetadata(
            status="retiring",
            not_before="2026-01-01T00:00:00Z",
            not_after="2027-01-01T00:00:00Z",
        )
    }
    assert (
        verify_envelope(dual, {"key-old": old_pub}, key_metadata=retiring_meta, now=now)
        == "key-old"
    )

    # Revoked key rejected on single-key envelope and when revoked key is only trusted signer.
    single_old = sign_payload({"manifest_version": "1"}, old_key, "key-old")
    with pytest.raises(SignatureVerificationError, match="revoked"):
        verify_envelope(single_old, {"key-old": old_pub}, revoked_key_ids=["key-old"], now=now)
    with pytest.raises(SignatureVerificationError, match="revoked"):
        verify_envelope(dual, {"key-old": old_pub}, revoked_key_ids=["key-old"], now=now)

    # Dual-signed envelope still verifies if old key is revoked and new key is active.
    assert verify_envelope(dual, keyring, revoked_key_ids=["key-old"], now=now) == "key-new"

    # Expired key rejected.
    expired_meta = {
        "key-old": KeyMetadata(
            status="retiring",
            not_before="2025-01-01T00:00:00Z",
            not_after="2026-01-01T00:00:00Z",
        )
    }
    with pytest.raises(SignatureVerificationError, match="expired"):
        verify_envelope(single_old, {"key-old": old_pub}, key_metadata=expired_meta, now=now)


def test_env_override_merges_keyring_instead_of_replacing() -> None:
    _, extra_pub = generate_keypair()
    cfg = Settings(
        manifest_key_id="vedok-ed25519-2026-02",
        manifest_public_key_b64=extra_pub,
    )
    keyring = cfg.load_keyring()
    assert "vedok-ed25519-2026-01" in keyring.keys
    assert keyring.keys["vedok-ed25519-2026-02"] == extra_pub
    assert keyring.key_metadata["vedok-ed25519-2026-02"].status == "active"


def test_production_fails_startup_with_active_dev_key(tmp_path: Path) -> None:
    _, dev_pub = generate_keypair()
    dev_keyring = tmp_path / "dev_public_keys.json"
    dev_keyring.write_text(
        json.dumps(
            {
                "default_key_id": "vedok-ed25519-dev-test",
                "revoked_key_ids": [],
                "keys": {"vedok-ed25519-dev-test": dev_pub},
                "key_metadata": {
                    "vedok-ed25519-dev-test": {
                        "status": "dev",
                        "not_before": "2026-01-01T00:00:00Z",
                        "not_after": "2027-12-31T23:59:59Z",
                    }
                },
            }
        ),
        encoding="utf-8",
    )
    with pytest.raises(CatalogError, match="dev signing key"):
        create_app(
            Settings(
                env="production",
                rate_limit_secret="s" * 40,
                allowed_origins="https://vedok.app",
                public_keys_path=dev_keyring,
            )
        )


def test_production_requires_rate_limit_secret_regardless_of_storage_uri() -> None:
    with pytest.raises(ValueError, match="RATE_LIMIT_SECRET"):
        Settings(env="production", rate_limit_secret="", rate_limit_storage_uri="memory://")

    with pytest.raises(ValueError, match="RATE_LIMIT_SECRET"):
        Settings(
            env="production", rate_limit_secret="too-short", rate_limit_storage_uri="memory://"
        )

    dev_cfg = Settings(env="development", rate_limit_secret="")
    assert len(resolve_rate_limit_secret(dev_cfg)) == 32


def test_redis_storage_options_and_telemetry_store_persistence() -> None:
    tls_cfg = Settings(
        rate_limit_storage_uri="rediss://localhost:6380/0",
        redis_socket_timeout_seconds=3.5,
        redis_socket_connect_timeout_seconds=1.5,
        redis_ssl_cert_reqs="required",
    )
    assert build_storage_options(tls_cfg) == {
        "socket_timeout": 3.5,
        "socket_connect_timeout": 1.5,
        "ssl_cert_reqs": "required",
    }
    assert build_storage_options(Settings(rate_limit_storage_uri="memory://")) == {}

    fake_redis = _FakeRedis()
    store_one = RedisTelemetryStore(fake_redis, min_bucket_samples=2, max_samples_per_bucket=3)
    for tps in (10.0, 20.0, 30.0, 40.0):
        assert store_one.record(
            BenchmarkSubmission(
                opt_in=True,
                model_id="qwen2.5-1.5b-instruct-q4_k_m",
                quant="Q4_K_M",
                platform="android",
                device_ram_mb=6144,
                tokens_per_sec=tps,
                ttft_ms=500.0,
                peak_ram_mb=2000,
            )
        )

    # Re-instantiate store against same Redis backend -> rolling window persists (20, 30, 40).
    store_two = RedisTelemetryStore(fake_redis, min_bucket_samples=2, max_samples_per_bucket=3)
    summary = store_two.summary(platform="android")
    assert summary.persistence == "redis"
    assert summary.total_samples == 3
    assert summary.buckets[0].median_tokens_per_sec == 30.0

    with pytest.raises(ValueError, match="TELEMETRY_REDIS_URL"):
        create_telemetry_store(
            Settings(telemetry_backend="redis", rate_limit_storage_uri="memory://")
        )
