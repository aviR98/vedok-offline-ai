"""Cross-stack contract tests verifying FastAPI, Mobile, and Web stay aligned."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import get_args

from fastapi.testclient import TestClient

from app.schemas.manifest import ManifestFilter, ManifestPayload, ModelEntry
from app.schemas.packs import PackEntry, PackPreviewResponse, PacksFilter, PacksPayload
from app.schemas.telemetry import (
    BenchmarkSubmission,
    TelemetryBucketSummary,
    TelemetryErrorCode,
    TelemetryOutcome,
)
from app.services import catalog as catalog_service

REPO_ROOT = Path(__file__).resolve().parents[2]
WEB_TYPES_PATH = REPO_ROOT / "web" / "src" / "lib" / "types.ts"
WEB_RAM_GUARD_PATH = REPO_ROOT / "web" / "src" / "lib" / "ramGuard.ts"
WEB_FALLBACK_PATH = REPO_ROOT / "web" / "src" / "lib" / "fallbackData.ts"
MOBILE_API_PATH = REPO_ROOT / "mobile" / "src" / "config" / "api.js"
MOBILE_CRYPTO_PATH = REPO_ROOT / "mobile" / "src" / "utils" / "cryptoVerify.js"
MOBILE_DEVICE_GUARD_PATH = REPO_ROOT / "mobile" / "src" / "utils" / "deviceGuard.js"
MOBILE_TELEMETRY_PATH = REPO_ROOT / "mobile" / "src" / "services" / "TelemetryService.js"
BACKEND_DATA_DIR = REPO_ROOT / "backend" / "app" / "data"


def _extract_ts_interface_keys(ts_source: str, interface_name: str) -> tuple[set[str], set[str]]:
    """Return (required_keys, all_keys) for a TypeScript interface."""
    match = re.search(
        rf"export\s+interface\s+{re.escape(interface_name)}\s*\{{(.*?)\n\}}",
        ts_source,
        re.DOTALL,
    )
    assert match is not None, f"Missing TypeScript interface {interface_name} in {WEB_TYPES_PATH}"
    required: set[str] = set()
    optional: set[str] = set()
    for line in match.group(1).splitlines():
        field_match = re.match(r"^\s*([a-zA-Z_][a-zA-Z0-9_]*)(\?)?\s*:", line)
        if field_match:
            if field_match.group(2):
                optional.add(field_match.group(1))
            else:
                required.add(field_match.group(1))
    all_keys = required | optional
    assert all_keys, f"No fields extracted from interface {interface_name}"
    return required, all_keys


def _extract_ts_literal(source: str, export_name: str, open_ch: str, close_ch: str) -> object:
    marker = f"export const {export_name}"
    start_idx = source.find(marker)
    assert start_idx != -1, f"Missing {marker} in fallbackData.ts"
    eq_idx = source.find("=", start_idx)
    assert eq_idx != -1, f"Missing '=' after {marker}"
    lit_start = source.find(open_ch, eq_idx)
    assert lit_start != -1, f"Missing '{open_ch}' for {export_name}"

    depth = 0
    in_str = False
    quote = ""
    escaped = False
    end_idx = -1
    for i in range(lit_start, len(source)):
        ch = source[i]
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == quote:
                in_str = False
        elif ch in ("'", '"'):
            in_str = True
            quote = ch
        elif ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                end_idx = i + 1
                break
    assert end_idx != -1, f"Unterminated literal for {export_name}"
    raw = source[lit_start:end_idx]

    out: list[str] = []
    i = 0
    n = len(raw)
    while i < n:
        ch = raw[i]
        if ch in ("'", '"'):
            q = ch
            i += 1
            buf: list[str] = []
            while i < n:
                c = raw[i]
                if c == "\\":
                    i += 1
                    nxt = raw[i]
                    buf.append("'" if nxt == "'" else '\\"' if nxt == '"' else "\\" + nxt)
                elif c == q:
                    i += 1
                    break
                elif c == '"':
                    buf.append('\\"')
                    i += 1
                else:
                    buf.append(c)
                    i += 1
            out.append('"' + "".join(buf) + '"')
        elif ch == "/" and i + 1 < n and raw[i + 1] == "/":
            i += 2
            while i < n and raw[i] != "\n":
                i += 1
        else:
            out.append(ch)
            i += 1

    text = "".join(out)
    text = re.sub(r"([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)", r'\1"\2"\3', text)
    text = re.sub(r",(\s*[}\]])", r"\1", text)
    return json.loads(text)


def _extract_mobile_telemetry_keys(js_source: str) -> tuple[set[str], set[str]]:
    fn_match = re.search(
        r"export\s+function\s+buildBenchmarkPayload\s*\([^)]*\)\s*\{(.*?)\n\}",
        js_source,
        re.DOTALL,
    )
    assert fn_match is not None, "Missing buildBenchmarkPayload in TelemetryService.js"
    fn_body = fn_match.group(1)

    obj_match = re.search(r"const\s+payload\s*=\s*\{(.*?)\};", fn_body, re.DOTALL)
    assert obj_match is not None, "Missing payload literal in buildBenchmarkPayload"
    required_keys = set(
        re.findall(r"^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(?::|,|$)", obj_match.group(1), re.MULTILINE)
    )
    optional_keys = set(re.findall(r"\bpayload\.([a-zA-Z_][a-zA-Z0-9_]*)\s*=", fn_body))
    return required_keys, required_keys | optional_keys


def _extract_mobile_endpoints(js_source: str) -> dict[str, str]:
    match = re.search(
        r"export\s+const\s+API_ENDPOINTS\s*=\s*Object\.freeze\(\{(.*?)\}\);",
        js_source,
        re.DOTALL,
    )
    assert match is not None, f"Missing API_ENDPOINTS in {MOBILE_API_PATH}"
    pairs = re.findall(r"([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*['\"]([^'\"]+)['\"]", match.group(1))
    assert pairs, "No endpoint entries extracted from API_ENDPOINTS"
    return dict(pairs)


def _extract_numeric_constant(source: str, name: str) -> float:
    match = re.search(rf"export\s+const\s+{re.escape(name)}\s*=\s*([0-9]+(?:\.[0-9]+)?)", source)
    assert match is not None, f"Missing constant {name}"
    return float(match.group(1))


def test_manifest_contract_matches_web_and_mobile(client: TestClient) -> None:
    resp = client.get("/v1/models/manifest?ram_mb=6144&platform=android&app_version=1.0.0")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    _, env_all = _extract_ts_interface_keys(ts_source, "SignedManifestResponse")
    payload_req, payload_all = _extract_ts_interface_keys(ts_source, "ManifestPayload")
    filter_req, filter_all = _extract_ts_interface_keys(ts_source, "ManifestFilter")
    model_req, model_all = _extract_ts_interface_keys(ts_source, "ModelEntry")

    assert set(body.keys()) == env_all
    assert payload_req <= set(body["payload"].keys()) <= payload_all
    assert set(ManifestPayload.model_fields.keys()) == payload_all
    assert filter_req <= set(body["filter"].keys()) <= filter_all
    assert set(ManifestFilter.model_fields.keys()) == filter_all

    assert body["payload"]["models"]
    assert set(ModelEntry.model_fields.keys()) == model_all
    for model in body["payload"]["models"]:
        assert model_req <= set(model.keys()) <= model_all

    crypto_source = MOBILE_CRYPTO_PATH.read_text(encoding="utf-8")
    envelope_fields = set(re.findall(r"\benvelope\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source))
    payload_fields = set(
        re.findall(r"\benvelope\.payload\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source)
    )
    assert envelope_fields <= set(body.keys())
    assert payload_fields - {"packs_version"} <= payload_all

    assert "envelope.schema_version !== '1'" in crypto_source
    assert body["schema_version"] == "1"
    assert "envelope.algorithm !== 'Ed25519'" in crypto_source
    assert body["algorithm"] == "Ed25519"
    assert "envelope.canonicalization !== 'RFC8785'" in crypto_source
    assert body["canonicalization"] == "RFC8785"


def test_packs_contract_matches_web_and_mobile(client: TestClient) -> None:
    resp = client.get("/v1/packs?platform=android&app_version=1.0.0")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    _, env_all = _extract_ts_interface_keys(ts_source, "SignedPacksResponse")
    payload_req, payload_all = _extract_ts_interface_keys(ts_source, "PacksPayload")
    filter_req, filter_all = _extract_ts_interface_keys(ts_source, "PacksFilter")
    pack_req, pack_all = _extract_ts_interface_keys(ts_source, "PackEntry")

    assert set(body.keys()) == env_all
    assert payload_req <= set(body["payload"].keys()) <= payload_all
    assert set(PacksPayload.model_fields.keys()) == payload_all
    assert filter_req <= set(body["filter"].keys()) <= filter_all
    assert set(PacksFilter.model_fields.keys()) == filter_all

    assert body["payload"]["packs"]
    assert set(PackEntry.model_fields.keys()) == pack_all
    for pack in body["payload"]["packs"]:
        assert pack_req <= set(pack.keys()) <= pack_all

    crypto_source = MOBILE_CRYPTO_PATH.read_text(encoding="utf-8")
    envelope_fields = set(re.findall(r"\benvelope\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source))
    payload_fields = set(
        re.findall(r"\benvelope\.payload\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source)
    )
    assert envelope_fields <= set(body.keys())
    assert payload_fields - {"manifest_version"} <= payload_all


def test_mobile_api_endpoints_and_health_and_version_routes(client: TestClient) -> None:
    endpoints = _extract_mobile_endpoints(MOBILE_API_PATH.read_text(encoding="utf-8"))
    route_paths = set(client.app.openapi()["paths"].keys())
    for name, endpoint in endpoints.items():
        assert endpoint in route_paths, f"Mobile API_ENDPOINTS.{name} ({endpoint}) missing in API"

    health = client.get("/health")
    assert health.status_code == 200
    hbody = health.json()
    expected_health_keys = {
        "status",
        "service",
        "version",
        "env",
        "manifest_loaded",
        "manifest_key_id",
        "manifest_expires_at",
        "manifest_ttl_seconds",
        "manifest_is_expired",
        "packs_loaded",
        "packs_key_id",
        "packs_expires_at",
        "packs_ttl_seconds",
        "packs_is_expired",
        "is_expired",
        "rate_limit_backend_ok",
        "telemetry_backend_ok",
        "telemetry_bucket_utilization",
    }
    assert expected_health_keys <= set(hbody.keys())
    assert hbody["status"] == "ok"
    assert hbody["manifest_loaded"] is True
    assert hbody["packs_loaded"] is True

    live = client.get("/health/live")
    assert live.status_code == 200
    assert live.json()["status"] == "ok"

    version = client.get("/v1/app/version")
    assert version.status_code == 200
    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    _, version_all = _extract_ts_interface_keys(ts_source, "AppVersionResponse")
    assert set(version.json().keys()) == version_all


def test_ram_and_disk_guard_ratios_match_across_stack() -> None:
    web_src = WEB_RAM_GUARD_PATH.read_text(encoding="utf-8")
    mobile_src = MOBILE_DEVICE_GUARD_PATH.read_text(encoding="utf-8")

    assert _extract_numeric_constant(web_src, "RAM_WARN_RATIO") == catalog_service.RAM_WARN_RATIO
    assert _extract_numeric_constant(mobile_src, "RAM_WARN_RATIO") == catalog_service.RAM_WARN_RATIO
    assert _extract_numeric_constant(web_src, "RAM_BLOCK_RATIO") == catalog_service.RAM_BLOCK_RATIO
    assert (
        _extract_numeric_constant(mobile_src, "RAM_BLOCK_RATIO") == catalog_service.RAM_BLOCK_RATIO
    )
    assert _extract_numeric_constant(web_src, "DISK_MULTIPLIER") == _extract_numeric_constant(
        mobile_src, "DISK_MULTIPLIER"
    )


def test_web_fallback_data_matches_backend_signed_payloads() -> None:
    fb_src = WEB_FALLBACK_PATH.read_text(encoding="utf-8")
    manifest = json.loads((BACKEND_DATA_DIR / "manifest.json").read_text(encoding="utf-8"))
    packs = json.loads((BACKEND_DATA_DIR / "packs.json").read_text(encoding="utf-8"))

    assert _extract_ts_literal(fb_src, "FALLBACK_MANIFEST_PAYLOAD", "{", "}") == manifest["payload"]
    assert _extract_ts_literal(fb_src, "LIFE_PACKS", "[", "]") == packs["payload"]["packs"]


def test_telemetry_summary_contract_matches_web(client: TestClient) -> None:
    resp = client.get("/v1/telemetry/summary")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    _, summary_all = _extract_ts_interface_keys(ts_source, "TelemetrySummaryResponse")
    _, bucket_all = _extract_ts_interface_keys(ts_source, "TelemetryBucketSummary")
    assert set(body.keys()) == summary_all
    assert set(TelemetryBucketSummary.model_fields.keys()) == bucket_all


def _extract_js_string_set(source: str, const_name: str) -> set[str]:
    match = re.search(
        rf"const\s+{re.escape(const_name)}\s*=\s*new\s+Set\(\[(.*?)\]\);",
        source,
        re.DOTALL,
    )
    assert match is not None, f"Missing {const_name} Set in {MOBILE_TELEMETRY_PATH}"
    return set(re.findall(r"['\"]([a-z0-9_]+)['\"]", match.group(1)))


def test_telemetry_submission_contract_matches_mobile(client: TestClient) -> None:
    js_source = MOBILE_TELEMETRY_PATH.read_text(encoding="utf-8")
    mobile_required, mobile_all = _extract_mobile_telemetry_keys(js_source)
    assert _extract_js_string_set(js_source, "VALID_OUTCOMES") == set(get_args(TelemetryOutcome))
    assert _extract_js_string_set(js_source, "VALID_ERROR_CODES") == set(
        get_args(TelemetryErrorCode)
    )

    backend_all = set(BenchmarkSubmission.model_fields.keys())
    backend_required = {
        name for name, field in BenchmarkSubmission.model_fields.items() if field.is_required()
    }

    expected_contract_keys = {
        "opt_in",
        "model_id",
        "quant",
        "platform",
        "device_ram_mb",
        "tokens_per_sec",
        "ttft_ms",
        "peak_ram_mb",
        "os_major",
        "context_length",
        "outcome",
        "app_version",
        "error_code",
    }
    assert expected_contract_keys <= mobile_all
    assert expected_contract_keys <= backend_all
    assert mobile_all == backend_all
    assert backend_required <= mobile_required

    manifest_resp = client.get("/v1/models/manifest")
    assert manifest_resp.status_code == 200
    first_model = manifest_resp.json()["payload"]["models"][0]

    sample_payload = {
        "opt_in": True,
        "model_id": first_model["id"],
        "quant": first_model["quant"],
        "platform": first_model["platforms"][0],
        "os_major": "15",
        "device_ram_mb": 6144,
        "tokens_per_sec": 18.4,
        "ttft_ms": 420.5,
        "peak_ram_mb": 1650,
        "context_length": first_model["context_length"],
        "outcome": "ok",
        "app_version": "1.0.0",
    }
    post_resp = client.post("/v1/telemetry/benchmarks", json=sample_payload)
    assert post_resp.status_code == 202
    assert post_resp.json() == {"accepted": True}

    oom_payload = {
        "opt_in": True,
        "model_id": first_model["id"],
        "quant": first_model["quant"],
        "platform": first_model["platforms"][0],
        "os_major": "15",
        "device_ram_mb": 4096,
        "context_length": 2048,
        "outcome": "oom",
        "app_version": "1.0.0",
        "error_code": "out_of_memory",
    }
    oom_resp = client.post("/v1/telemetry/benchmarks", json=oom_payload)
    assert oom_resp.status_code == 202


def test_sprint3_optional_fields_preview_and_etag_contracts(client: TestClient) -> None:
    # Existing dev-signed catalogs remain valid and untouched.
    manifest_resp = client.get("/v1/models/manifest")
    packs_resp = client.get("/v1/packs")
    assert manifest_resp.status_code == 200
    assert packs_resp.status_code == 200
    for resp in (manifest_resp, packs_resp):
        assert resp.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
        assert resp.headers["etag"].startswith('"') and resp.headers["etag"].endswith('"')

    model_opt_fields = {
        "description",
        "languages",
        "tags",
        "prompt_format",
        "stop_tokens",
        "license_url",
        "source_repo",
        "min_os_version",
        "disk_footprint_mb",
    }
    pack_opt_fields = {
        "version",
        "updated_at",
        "entry_count",
        "languages",
        "topics",
        "source_url",
        "preview_entries",
    }
    bucket_opt_fields = {
        "trimmed_mean_tokens_per_sec",
        "mad_filtered_median_tokens_per_sec",
        "trimmed_mean_ttft_ms",
        "mad_filtered_median_ttft_ms",
        "outlier_count",
    }
    assert model_opt_fields <= set(ModelEntry.model_fields.keys())
    assert pack_opt_fields <= set(PackEntry.model_fields.keys())
    assert bucket_opt_fields <= set(TelemetryBucketSummary.model_fields.keys())

    # Pack preview route exists in OpenAPI and matches PackPreviewResponse schema.
    route_paths = set(client.app.openapi()["paths"].keys())
    assert "/v1/packs/{pack_id}/preview" in route_paths
    pack_id = packs_resp.json()["payload"]["packs"][0]["id"]
    preview_resp = client.get(f"/v1/packs/{pack_id}/preview")
    assert preview_resp.status_code == 200
    preview_body = preview_resp.json()
    assert set(preview_body.keys()) == set(PackPreviewResponse.model_fields.keys())

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    if "export interface PackPreviewResponse" in ts_source:
        _, preview_all = _extract_ts_interface_keys(ts_source, "PackPreviewResponse")
        assert set(preview_body.keys()) == preview_all
