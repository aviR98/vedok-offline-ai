"""Cross-stack contract tests verifying FastAPI, Mobile, and Web stay aligned."""

from __future__ import annotations

import re
from pathlib import Path

from fastapi.testclient import TestClient

from app.schemas.telemetry import BenchmarkSubmission, TelemetryBucketSummary

REPO_ROOT = Path(__file__).resolve().parents[2]
WEB_TYPES_PATH = REPO_ROOT / "web" / "src" / "lib" / "types.ts"
MOBILE_CRYPTO_PATH = REPO_ROOT / "mobile" / "src" / "utils" / "cryptoVerify.js"
MOBILE_TELEMETRY_PATH = REPO_ROOT / "mobile" / "src" / "services" / "TelemetryService.js"


def _extract_ts_interface_keys(ts_source: str, interface_name: str) -> set[str]:
    match = re.search(
        rf"export\s+interface\s+{re.escape(interface_name)}\s*\{{(.*?)\n\}}",
        ts_source,
        re.DOTALL,
    )
    assert match is not None, f"Missing TypeScript interface {interface_name} in {WEB_TYPES_PATH}"
    keys = re.findall(r"^\s*([a-zA-Z_][a-zA-Z0-9_]*)\??\s*:", match.group(1), re.MULTILINE)
    assert keys, f"No fields extracted from interface {interface_name}"
    return set(keys)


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


def test_manifest_contract_matches_web_and_mobile(client: TestClient) -> None:
    resp = client.get("/v1/models/manifest?ram_mb=6144&platform=android")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    assert set(body.keys()) == _extract_ts_interface_keys(ts_source, "SignedManifestResponse")
    assert set(body["payload"].keys()) == _extract_ts_interface_keys(ts_source, "ManifestPayload")
    assert set(body["filter"].keys()) == _extract_ts_interface_keys(ts_source, "ManifestFilter")

    model_keys = _extract_ts_interface_keys(ts_source, "ModelEntry")
    assert body["payload"]["models"]
    for model in body["payload"]["models"]:
        assert set(model.keys()) == model_keys

    crypto_source = MOBILE_CRYPTO_PATH.read_text(encoding="utf-8")
    envelope_fields = set(re.findall(r"\benvelope\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source))
    payload_fields = set(
        re.findall(r"\benvelope\.payload\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source)
    )
    assert envelope_fields <= set(body.keys())
    assert payload_fields - {"packs_version"} <= set(body["payload"].keys())

    assert "envelope.schema_version !== '1'" in crypto_source
    assert body["schema_version"] == "1"
    assert "envelope.algorithm !== 'Ed25519'" in crypto_source
    assert body["algorithm"] == "Ed25519"
    assert "envelope.canonicalization !== 'RFC8785'" in crypto_source
    assert body["canonicalization"] == "RFC8785"


def test_packs_contract_matches_web_and_mobile(client: TestClient) -> None:
    resp = client.get("/v1/packs?platform=android")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    assert set(body["payload"].keys()) == _extract_ts_interface_keys(ts_source, "PacksPayload")

    pack_keys = _extract_ts_interface_keys(ts_source, "PackEntry")
    assert body["payload"]["packs"]
    for pack in body["payload"]["packs"]:
        assert set(pack.keys()) == pack_keys

    crypto_source = MOBILE_CRYPTO_PATH.read_text(encoding="utf-8")
    envelope_fields = set(re.findall(r"\benvelope\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source))
    payload_fields = set(
        re.findall(r"\benvelope\.payload\.([a-zA-Z_][a-zA-Z0-9_]*)", crypto_source)
    )
    assert envelope_fields <= set(body.keys())
    assert payload_fields - {"manifest_version"} <= set(body["payload"].keys())


def test_telemetry_summary_contract_matches_web(client: TestClient) -> None:
    resp = client.get("/v1/telemetry/summary")
    assert resp.status_code == 200
    body = resp.json()

    ts_source = WEB_TYPES_PATH.read_text(encoding="utf-8")
    assert set(body.keys()) == _extract_ts_interface_keys(ts_source, "TelemetrySummaryResponse")
    assert set(TelemetryBucketSummary.model_fields.keys()) == _extract_ts_interface_keys(
        ts_source, "TelemetryBucketSummary"
    )


def test_telemetry_submission_contract_matches_mobile(client: TestClient) -> None:
    js_source = MOBILE_TELEMETRY_PATH.read_text(encoding="utf-8")
    mobile_required, mobile_all = _extract_mobile_telemetry_keys(js_source)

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
        "device_ram_mb": 6144,
        "tokens_per_sec": 18.4,
        "ttft_ms": 420.5,
        "peak_ram_mb": 1650,
    }
    post_resp = client.post("/v1/telemetry/benchmarks", json=sample_payload)
    assert post_resp.status_code == 202
    assert post_resp.json() == {"accepted": True}
