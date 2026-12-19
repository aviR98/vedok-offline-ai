"""Sprint 3 backend tests covering FDE-B15, FDE-B16, FDE-B17, and FDE-B18."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app
from app.schemas.manifest import ModelEntry
from app.schemas.packs import PackEntry
from app.schemas.telemetry import BenchmarkSubmission
from app.services.catalog import load_catalog_state
from app.services.telemetry_store import RedisTelemetryStore
from app.signing import verify_envelope


def _base_model(model_id: str = "m1", **overrides: Any) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": model_id,
        "name": f"Model {model_id}",
        "family": "test",
        "quant": "Q4_K_M",
        "kv_cache_quant": "q8_0",
        "context_length": 4096,
        "size_bytes": 1_000_000,
        "estimated_ram_mb": 1400,
        "sha256": "a" * 64,
        "download_url": f"https://models.vedok.app/{model_id}.gguf",
        "platforms": ["ios", "android"],
        "license": "MIT",
        "min_app_version": "1.0.0",
    }
    item.update(overrides)
    return item


def _base_pack(pack_id: str = "p1", model_id: str = "m1", **overrides: Any) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": pack_id,
        "title": f"Pack {pack_id}",
        "summary": "Offline pack summary.",
        "category": "emergency",
        "recommended_model_id": model_id,
        "size_bytes": 1_024_000,
        "sha256": "b" * 64,
        "download_url": f"https://packs.vedok.app/{pack_id}.sqlite",
        "platforms": ["ios", "android"],
        "license": "CC-BY-4.0",
    }
    item.update(overrides)
    return item


def _manifest_payload(models: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "manifest_version": "2026.12.2",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "models": models,
    }


def _packs_payload(packs: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "packs_version": "2026.12.2",
        "issued_at": "2026-12-19T00:00:00Z",
        "expires_at": "2027-12-31T00:00:00Z",
        "packs": packs,
    }


def _submit(client: TestClient, **overrides: Any) -> None:
    payload: dict[str, Any] = {
        "opt_in": True,
        "model_id": "qwen2.5-1.5b-instruct-q4_k_m",
        "quant": "Q4_K_M",
        "platform": "android",
        "os_major": "15",
        "device_ram_mb": 6144,
        "outcome": "ok",
        "tokens_per_sec": 15.0,
        "ttft_ms": 400.0,
        "peak_ram_mb": 2000,
        "context_length": 4096,
    }
    payload.update(overrides)
    resp = client.post("/v1/telemetry/benchmarks", json=payload)
    assert resp.status_code == 202


def test_b15_model_card_optional_metadata_signed_roundtrip_and_strict_schema(
    client: TestClient,
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    # Existing dev-signed manifest omits unset optional metadata and stays valid.
    default_resp = client.get("/v1/models/manifest")
    assert default_resp.status_code == 200
    default_body = default_resp.json()
    verify_envelope(default_body, Settings().load_public_keys())
    first_default = default_body["payload"]["models"][0]
    for opt_key in (
        "description",
        "languages",
        "tags",
        "prompt_format",
        "stop_tokens",
        "license_url",
        "source_repo",
        "min_os_version",
        "disk_footprint_mb",
    ):
        assert opt_key not in first_default

    rich_model = _base_model(
        "rich-1b",
        description="Compact offline assistant tuned for multilingual Q&A.",
        languages=["en", "hi", "es-MX"],
        tags=["chat", "offline", "multilingual"],
        prompt_format="chatml",
        stop_tokens=["<|im_end|>", "<|endoftext|>"],
        license_url="https://example.org/licenses/mit",
        source_repo="https://github.com/example/rich-1b",
        min_os_version="16.0",
        disk_footprint_mb=1024,
    )
    paths = make_signed_catalog(
        _manifest_payload([rich_model]),
        _packs_payload([_base_pack("p1", "rich-1b")]),
    )
    rich_client = make_client(**paths)
    resp = rich_client.get("/v1/models/manifest")
    assert resp.status_code == 200
    body = resp.json()
    keyring = json.loads(paths["public_keys_path"].read_text(encoding="utf-8"))["keys"]
    verify_envelope(body, keyring)
    served = body["payload"]["models"][0]
    assert served["description"] == rich_model["description"]
    assert served["languages"] == ["en", "hi", "es-MX"]
    assert served["tags"] == ["chat", "offline", "multilingual"]
    assert served["prompt_format"] == "chatml"
    assert served["stop_tokens"] == ["<|im_end|>", "<|endoftext|>"]
    assert served["disk_footprint_mb"] == 1024
    assert served["min_os_version"] == "16.0"

    with pytest.raises(ValidationError):
        ModelEntry.model_validate({**_base_model("bad-extra"), "unexpected": "nope"})
    with pytest.raises(ValidationError):
        ModelEntry.model_validate({**_base_model("bad-float"), "disk_footprint_mb": 1024.5})
    with pytest.raises(ValidationError):
        ModelEntry.model_validate({**_base_model("bad-url"), "source_repo": "http://insecure.test"})


def test_b17_pack_metadata_and_preview_endpoint(
    client: TestClient,
    make_signed_catalog: Callable[..., dict[str, Path]],
    make_client: Callable[..., TestClient],
) -> None:
    # Dev-signed packs keep signature valid and preview endpoint degrades safely.
    packs_resp = client.get("/v1/packs")
    assert packs_resp.status_code == 200
    verify_envelope(packs_resp.json(), Settings().load_public_keys())
    assert "preview_entries" not in packs_resp.json()["payload"]["packs"][0]

    dev_preview = client.get("/v1/packs/first-aid-emergency/preview")
    assert dev_preview.status_code == 200
    assert dev_preview.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
    dev_body = dev_preview.json()
    assert dev_body["id"] == "first-aid-emergency"
    assert dev_body["version"] is None
    assert dev_body["entry_count"] is None
    assert dev_body["languages"] == []
    assert dev_body["topics"] == []
    assert dev_body["preview_entries"] == []
    dev_304 = client.get(
        "/v1/packs/first-aid-emergency/preview",
        headers={"If-None-Match": dev_preview.headers["etag"]},
    )
    assert dev_304.status_code == 304

    assert client.get("/v1/packs/missing-pack/preview").status_code == 404
    assert client.get("/v1/packs/INVALID_ID/preview").status_code == 422

    # Signed pack with full optional metadata + 3 bounded preview entries.
    rich_pack = _base_pack(
        "first-aid",
        "m1",
        version="2026.12.2",
        updated_at="2026-12-19T12:00:00Z",
        entry_count=142,
        languages=["en", "hi"],
        topics=["cpr", "burns", "choking"],
        source_url="https://example.org/packs/first-aid",
        preview_entries=[
            {"title": "Adult CPR", "snippet": "Push hard and fast at 100-120/min.", "topic": "cpr"},
            {
                "title": "Minor Burns",
                "snippet": "Cool with running water 10-20 min.",
                "topic": "burns",
            },
            {"title": "Choking", "snippet": "Give 5 back blows and 5 thrusts.", "topic": "choking"},
        ],
    )
    paths = make_signed_catalog(
        _manifest_payload([_base_model("m1")]),
        _packs_payload([rich_pack]),
    )
    rich_client = make_client(**paths)
    rich_preview = rich_client.get("/v1/packs/first-aid/preview")
    assert rich_preview.status_code == 200
    p_body = rich_preview.json()
    assert p_body["version"] == "2026.12.2"
    assert p_body["entry_count"] == 142
    assert p_body["topics"] == ["cpr", "burns", "choking"]
    assert len(p_body["preview_entries"]) == 3

    # Bound preview_entries strictly to <= 3 items.
    with pytest.raises(ValidationError):
        PackEntry.model_validate(
            {
                **_base_pack("too-many"),
                "preview_entries": [{"title": f"Item {i}", "snippet": "text"} for i in range(4)],
            }
        )

    missing_client = make_client(packs_path=paths["packs_path"].parent / "absent.json")
    assert missing_client.get("/v1/packs/first-aid/preview").status_code == 503


def test_b16_telemetry_summary_filters_sort_limit_and_outlier_resistance(
    make_client: Callable[..., TestClient],
) -> None:
    test_client = make_client(telemetry_min_bucket_samples=5)

    # Reject lowering k-anonymity floor below 5 via query param.
    assert test_client.get("/v1/telemetry/summary", params={"min_samples": 4}).status_code == 422
    assert test_client.get("/v1/telemetry/summary", params={"min_samples": 1}).status_code == 422
    assert test_client.get("/v1/telemetry/summary", params={"limit": 0}).status_code == 422
    assert test_client.get("/v1/telemetry/summary", params={"sort": "invalid"}).status_code == 422

    # Bucket A: Android 6-8GB, os_major 15, context 4096, includes extreme 500 tok/s outlier.
    for tps, ttft in [(10.0, 400.0), (11.0, 410.0), (12.0, 420.0), (13.0, 430.0), (500.0, 15000.0)]:
        _submit(
            test_client,
            model_id="qwen2.5-1.5b-instruct-q4_k_m",
            quant="Q4_K_M",
            platform="android",
            device_ram_mb=6144,
            os_major="15",
            context_length=4096,
            tokens_per_sec=tps,
            ttft_ms=ttft,
        )

    # Sub-slice with only 3 matching os_major="14" samples stays hidden under k=5.
    for _ in range(3):
        _submit(
            test_client,
            model_id="qwen2.5-1.5b-instruct-q4_k_m",
            quant="Q4_K_M",
            platform="android",
            device_ram_mb=6144,
            os_major="14",
            context_length=2048,
            tokens_per_sec=14.0,
            ttft_ms=350.0,
        )

    # Bucket B: iOS 12GB+, faster clean samples (seeded via store to avoid 10/min IP cap).
    mem_store = test_client.app.state.telemetry_store  # type: ignore[attr-defined]
    for _ in range(6):
        assert mem_store.record(
            BenchmarkSubmission(
                opt_in=True,
                model_id="llama-3.2-1b-instruct-q4_k_m",
                quant="Q4_K_M",
                platform="ios",
                device_ram_mb=16384,
                os_major="18",
                context_length=2048,
                tokens_per_sec=28.0,
                ttft_ms=220.0,
            )
        )

    filtered_a = test_client.get(
        "/v1/telemetry/summary",
        params={
            "quant": "Q4_K_M",
            "ram_bucket": "6-8GB",
            "os_major": "15",
            "context_length": 4096,
            "min_samples": 5,
        },
    )
    assert filtered_a.status_code == 200
    a_data = filtered_a.json()
    assert a_data["total_samples"] == 5
    bucket_a = a_data["buckets"][0]
    assert bucket_a["median_tokens_per_sec"] == 12.0
    assert bucket_a["trimmed_mean_tokens_per_sec"] == 12.0
    assert bucket_a["mad_filtered_median_tokens_per_sec"] == 11.5
    assert bucket_a["trimmed_mean_ttft_ms"] == 420.0
    assert bucket_a["mad_filtered_median_ttft_ms"] == 415.0
    assert bucket_a["outlier_count"] == 1

    # Sub-slice os_major="14" only has 3 samples -> hidden.
    hidden_sub = test_client.get(
        "/v1/telemetry/summary",
        params={"os_major": "14", "context_length": 2048},
    ).json()
    assert hidden_sub["total_samples"] == 0
    assert hidden_sub["buckets"] == []

    # Sort and limit.
    sorted_tps = test_client.get(
        "/v1/telemetry/summary",
        params={"sort": "robust_tps_desc", "limit": 1},
    ).json()
    assert len(sorted_tps["buckets"]) == 1
    assert sorted_tps["total_samples"] == 6
    assert sorted_tps["buckets"][0]["model_id"] == "llama-3.2-1b-instruct-q4_k_m"

    sorted_count = test_client.get(
        "/v1/telemetry/summary",
        params={"sort": "sample_count_desc"},
    ).json()
    assert [b["sample_count"] for b in sorted_count["buckets"]] == [8, 6]

    sorted_ttft = test_client.get(
        "/v1/telemetry/summary",
        params={"sort": "median_ttft_asc"},
    ).json()
    assert sorted_ttft["buckets"][0]["platform"] == "ios"

    # Redis store encodes/decodes 6-element tuples and filters os_major/context_length.
    class _FakeRedis:
        def __init__(self) -> None:
            self.sets: dict[str, set[str]] = {}
            self.lists: dict[str, list[str]] = {}

        def sismember(self, key: str, member: str) -> bool:
            return member in self.sets.get(key, set())

        def scard(self, key: str) -> int:
            return len(self.sets.get(key, set()))

        def smembers(self, key: str) -> set[str]:
            return set(self.sets.get(key, set()))

        def pipeline(self, *, transaction: bool = False) -> Any:
            ops: list[tuple[str, tuple[Any, ...]]] = []
            parent = self

            class _Pipe:
                def sadd(self, k: str, v: str) -> None:
                    ops.append(("sadd", (k, v)))

                def rpush(self, k: str, v: str) -> None:
                    ops.append(("rpush", (k, v)))

                def ltrim(self, k: str, s: int, e: int) -> None:
                    ops.append(("ltrim", (k, s, e)))

                def lrange(self, k: str, s: int, e: int) -> None:
                    ops.append(("lrange", (k, s, e)))

                def execute(self) -> list[Any]:
                    out: list[Any] = []
                    for name, args in ops:
                        if name == "sadd":
                            parent.sets.setdefault(args[0], set()).add(args[1])
                            out.append(1)
                        elif name == "rpush":
                            parent.lists.setdefault(args[0], []).append(args[1])
                            out.append(len(parent.lists[args[0]]))
                        elif name == "ltrim":
                            lst = parent.lists.get(args[0], [])
                            start = args[1]
                            parent.lists[args[0]] = lst[start:]
                            out.append(True)
                        elif name == "lrange":
                            out.append(list(parent.lists.get(args[0], [])))
                    return out

            return _Pipe()

    fake = _FakeRedis()
    store = RedisTelemetryStore(fake, min_bucket_samples=5)
    for tps in (10.0, 11.0, 12.0, 13.0, 490.0):
        assert store.record(
            BenchmarkSubmission(
                opt_in=True,
                model_id="m1",
                quant="Q4_K_M",
                platform="ios",
                os_major="18",
                device_ram_mb=8192,
                tokens_per_sec=tps,
                ttft_ms=300.0,
                context_length=4096,
            )
        )
    redis_sum = store.summary(os_major="18", context_length=4096, min_samples=5)
    assert redis_sum.total_samples == 5
    assert redis_sum.buckets[0].mad_filtered_median_tokens_per_sec == 11.5


def test_b18_single_startup_catalog_load_and_etag_304_roundtrip() -> None:
    with patch("app.main.load_catalog_state", wraps=load_catalog_state) as spy:
        app = create_app(Settings(env="test"))
        with TestClient(app, raise_server_exceptions=False) as tc:
            assert spy.call_count == 1

            for path in ("/v1/models/manifest", "/v1/packs"):
                first = tc.get(path)
                assert first.status_code == 200
                assert (
                    first.headers["cache-control"]
                    == "public, max-age=300, stale-while-revalidate=600"
                )
                sig = first.json()["signature"]
                expected_etag = f'"{hashlib.sha256(sig.encode("utf-8")).hexdigest()}"'
                assert first.headers["etag"] == expected_etag

                # Exact ETag match -> 304
                hit = tc.get(path, headers={"If-None-Match": expected_etag})
                assert hit.status_code == 304
                assert hit.content == b""
                assert hit.headers["etag"] == expected_etag
                assert (
                    hit.headers["cache-control"]
                    == "public, max-age=300, stale-while-revalidate=600"
                )

                # Weak ETag list match -> 304
                weak = tc.get(path, headers={"If-None-Match": f'"other", W/{expected_etag}'})
                assert weak.status_code == 304

                # Wildcard -> 304
                wild = tc.get(path, headers={"If-None-Match": "*"})
                assert wild.status_code == 304

                # Mismatched ETag -> 200
                miss = tc.get(path, headers={"If-None-Match": '"stale"'})
                assert miss.status_code == 200

            # Distinct filter queries yield distinct ETags (no cross-filter stale 304).
            m1 = tc.get("/v1/models/manifest", params={"ram_mb": 4096})
            m2 = tc.get("/v1/models/manifest", params={"ram_mb": 8192})
            assert m1.headers["etag"] != m2.headers["etag"]
            m_miss = tc.get(
                "/v1/models/manifest",
                params={"ram_mb": 8192},
                headers={"If-None-Match": m1.headers["etag"]},
            )
            assert m_miss.status_code == 200

            p1 = tc.get("/v1/packs", params={"category": "emergency"})
            p2 = tc.get("/v1/packs", params={"category": "education"})
            assert p1.headers["etag"] != p2.headers["etag"]

            # CORS exposes ETag and allows If-None-Match.
            preflight = tc.options(
                "/v1/models/manifest",
                headers={
                    "Origin": "http://localhost:3000",
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "If-None-Match",
                },
            )
            assert (
                "if-none-match" in preflight.headers.get("access-control-allow-headers", "").lower()
            )
            allowed_get = tc.get(
                "/v1/models/manifest",
                headers={"Origin": "http://localhost:3000"},
            )
            assert "etag" in allowed_get.headers.get("access-control-expose-headers", "").lower()
