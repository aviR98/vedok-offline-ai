"""Verified catalog loader and non-mutating filter projections."""

from __future__ import annotations

import hashlib
import json
import logging
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from app.config import Settings
from app.observability import AppMetrics
from app.schemas.manifest import (
    ManifestFilter,
    ManifestPayload,
    ModelEntry,
    Platform,
    SignedManifestResponse,
    parse_semver,
)
from app.schemas.packs import PacksFilter, PacksPayload, SignedPacksResponse
from app.signing import Keyring, SignatureVerificationError, parse_iso_utc, verify_envelope

logger = logging.getLogger("vedok.catalog")

RAM_WARN_RATIO = 0.50
RAM_BLOCK_RATIO = 0.60


class CatalogError(RuntimeError):
    """Raised when a signed catalog fails to load, verify, or validate."""


class CatalogSignatureError(CatalogError):
    """Raised specifically when Ed25519 signature verification fails."""


@dataclass(frozen=True)
class CatalogState:
    """Verified immutable catalog artifacts held on app.state."""

    manifest: SignedManifestResponse | None
    manifest_model_ids: frozenset[str]
    packs: SignedPacksResponse | None
    manifest_models_by_id: Mapping[str, ModelEntry] = field(default_factory=dict)
    manifest_issued_at: datetime | None = None
    manifest_expires_at: datetime | None = None
    packs_issued_at: datetime | None = None
    packs_expires_at: datetime | None = None
    active_key_ids: tuple[str, ...] = ()

    @property
    def manifest_loaded(self) -> bool:
        return self.manifest is not None

    @property
    def packs_loaded(self) -> bool:
        return self.packs is not None

    def manifest_ttl_seconds(self, now: datetime | None = None) -> int | None:
        if self.manifest_expires_at is None:
            return None
        check = now.astimezone(UTC) if now is not None else datetime.now(UTC)
        return int((self.manifest_expires_at - check).total_seconds())

    def packs_ttl_seconds(self, now: datetime | None = None) -> int | None:
        if self.packs_expires_at is None:
            return None
        check = now.astimezone(UTC) if now is not None else datetime.now(UTC)
        return int((self.packs_expires_at - check).total_seconds())

    def manifest_is_expired(self, now: datetime | None = None) -> bool:
        ttl = self.manifest_ttl_seconds(now=now)
        return ttl is not None and ttl <= 0

    def packs_is_expired(self, now: datetime | None = None) -> bool:
        ttl = self.packs_ttl_seconds(now=now)
        return ttl is not None and ttl <= 0


def _coerce_keyring(public_keys: Mapping[str, str] | Keyring) -> Keyring:
    if isinstance(public_keys, Keyring):
        return public_keys
    return Keyring(keys=dict(public_keys))


def _load_and_verify_json(path: Path, public_keys: Mapping[str, str] | Keyring) -> dict[str, Any]:
    if not path.is_file():
        raise CatalogError(f"Catalog file missing: {path.name}")
    try:
        envelope = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise CatalogError(f"Catalog file unreadable: {path.name}") from exc
    if not isinstance(envelope, dict):
        raise CatalogError(f"Catalog root must be an object: {path.name}")
    keyring = _coerce_keyring(public_keys)
    try:
        verify_envelope(
            envelope,
            keyring.keys,
            revoked_key_ids=keyring.revoked_key_ids,
            key_metadata=keyring.key_metadata,
        )
    except SignatureVerificationError as exc:
        raise CatalogSignatureError(f"Catalog signature invalid for {path.name}: {exc}") from exc
    return envelope


def _validate_window(issued_at: str, expires_at: str, label: str) -> tuple[datetime, datetime]:
    issued_dt = parse_iso_utc(issued_at)
    expires_dt = parse_iso_utc(expires_at)
    if expires_dt <= issued_dt:
        raise CatalogError(f"{label} expires_at must be after issued_at.")
    return issued_dt, expires_dt


def _ensure_unique_ids(ids: list[str], label: str) -> None:
    seen: set[str] = set()
    for item_id in ids:
        if item_id in seen:
            raise CatalogError(f"Duplicate {label} id: {item_id}")
        seen.add(item_id)


def load_manifest(
    path: Path,
    public_keys: Mapping[str, str] | Keyring,
) -> tuple[SignedManifestResponse, datetime, datetime]:
    """Load, verify Ed25519 signature, schema-validate, and integrity-check manifest.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedManifestResponse.model_validate(
            {**envelope, "signatures": envelope.get("signatures"), "filter": None}
        )
    except ValidationError as exc:
        raise CatalogError(f"Manifest schema invalid: {path.name}") from exc
    issued_dt, expires_dt = _validate_window(
        response.payload.issued_at,
        response.payload.expires_at,
        "Manifest",
    )
    _ensure_unique_ids([m.id for m in response.payload.models], "model")
    return response, issued_dt, expires_dt


def load_packs(
    path: Path,
    public_keys: Mapping[str, str] | Keyring,
) -> tuple[SignedPacksResponse, datetime, datetime]:
    """Load, verify Ed25519 signature, schema-validate, and integrity-check packs.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedPacksResponse.model_validate(
            {**envelope, "signatures": envelope.get("signatures"), "filter": None}
        )
    except ValidationError as exc:
        raise CatalogError(f"Packs schema invalid: {path.name}") from exc
    issued_dt, expires_dt = _validate_window(
        response.payload.issued_at,
        response.payload.expires_at,
        "Packs",
    )
    _ensure_unique_ids([p.id for p in response.payload.packs], "pack")
    return response, issued_dt, expires_dt


def load_catalog_state(settings: Settings, *, metrics: AppMetrics | None = None) -> CatalogState:
    """Verify manifest and packs fail-closed; reject active dev keys in production."""
    try:
        keyring = settings.load_keyring()
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        logger.error("catalog_keyring_error error_type=%s", type(exc).__name__)
        return CatalogState(manifest=None, manifest_model_ids=frozenset(), packs=None)

    if settings.env == "production":
        dev_keys = keyring.active_dev_key_ids()
        if dev_keys:
            raise CatalogError(f"Active dev signing key(s) forbidden in production: {dev_keys}")

    active_key_ids = tuple(
        sorted(key_id for key_id in keyring.keys if key_id not in keyring.revoked_key_ids)
    )

    manifest: SignedManifestResponse | None = None
    manifest_issued: datetime | None = None
    manifest_expires: datetime | None = None
    models_by_id: dict[str, ModelEntry] = {}
    model_ids: frozenset[str] = frozenset()
    try:
        manifest, manifest_issued, manifest_expires = load_manifest(settings.manifest_path, keyring)
        models_by_id = {m.id: m for m in manifest.payload.models}
        model_ids = frozenset(models_by_id.keys())
    except CatalogSignatureError as exc:
        if metrics is not None:
            metrics.inc_sig_verify_fail()
        logger.error(
            "manifest_signature_failed error=%s",
            exc,
            extra={"event": "sig_verify_fail", "catalog": "manifest"},
        )
    except (CatalogError, ValueError) as exc:
        logger.error("manifest_load_failed error=%s", exc)

    packs: SignedPacksResponse | None = None
    packs_issued: datetime | None = None
    packs_expires: datetime | None = None
    try:
        loaded_packs, loaded_issued, loaded_expires = load_packs(settings.packs_path, keyring)
        if manifest is not None:
            dangling = [
                p.id for p in loaded_packs.payload.packs if p.recommended_model_id not in model_ids
            ]
            if dangling:
                raise CatalogError(f"Packs reference unknown recommended_model_id: {dangling}")
        packs = loaded_packs
        packs_issued = loaded_issued
        packs_expires = loaded_expires
    except CatalogSignatureError as exc:
        if metrics is not None:
            metrics.inc_sig_verify_fail()
        logger.error(
            "packs_signature_failed error=%s",
            exc,
            extra={"event": "sig_verify_fail", "catalog": "packs"},
        )
    except (CatalogError, ValueError) as exc:
        logger.error("packs_load_failed error=%s", exc)

    return CatalogState(
        manifest=manifest,
        manifest_model_ids=model_ids,
        manifest_models_by_id=models_by_id,
        manifest_issued_at=manifest_issued,
        manifest_expires_at=manifest_expires,
        packs=packs,
        packs_issued_at=packs_issued,
        packs_expires_at=packs_expires,
        active_key_ids=active_key_ids,
    )


def compute_manifest_filter(
    payload: ManifestPayload,
    *,
    ram_mb: int | None,
    platform: Platform | None,
    app_version: str | None = None,
) -> ManifestFilter | None:
    """Compute RAM/platform/app_version eligibility projection without mutating signed payload."""
    if ram_mb is None and platform is None and app_version is None:
        return None

    client_ver = parse_semver(app_version) if app_version is not None else None
    revoked_set = set(payload.revoked_model_ids)

    compatible: list[str] = []
    warn: list[str] = []
    blocked: list[str] = []
    revoked: list[str] = []
    deprecated: list[str] = []
    incompatible_ver: list[str] = []
    eligible_models: list[ModelEntry] = []

    candidates = [m for m in payload.models if platform is None or platform in m.platforms]
    for model in candidates:
        if model.status == "revoked" or model.id in revoked_set:
            revoked.append(model.id)
            continue
        if client_ver is not None and client_ver < parse_semver(model.min_app_version):
            incompatible_ver.append(model.id)
            continue
        if model.status == "deprecated":
            deprecated.append(model.id)
        eligible_models.append(model)

    if ram_mb is None:
        compatible = [m.id for m in eligible_models]
    else:
        for model in eligible_models:
            ratio = model.estimated_ram_mb / ram_mb
            if ratio < RAM_WARN_RATIO:
                compatible.append(model.id)
            elif ratio < RAM_BLOCK_RATIO:
                warn.append(model.id)
            else:
                blocked.append(model.id)

    compatible_set = set(compatible)
    compatible_models = [m for m in eligible_models if m.id in compatible_set]
    active_compatible = [m for m in compatible_models if m.status == "active"]
    rec_pool = active_compatible or compatible_models
    recommended = max(rec_pool, key=lambda m: (m.estimated_ram_mb, m.id)).id if rec_pool else None

    return ManifestFilter(
        ram_mb=ram_mb,
        platform=platform,
        app_version=app_version,
        compatible_model_ids=compatible,
        warn_model_ids=warn,
        blocked_model_ids=blocked,
        revoked_model_ids=revoked,
        deprecated_model_ids=deprecated,
        incompatible_app_version_model_ids=incompatible_ver,
        recommended_model_id=recommended,
    )


def compute_packs_filter(
    payload: PacksPayload,
    *,
    platform: Platform | None,
    category: str | None,
    app_version: str | None = None,
) -> PacksFilter | None:
    """Compute Life Packs filter projection without mutating signed payload."""
    if platform is None and category is None and app_version is None:
        return None

    client_ver = parse_semver(app_version) if app_version is not None else None
    revoked_set = set(payload.revoked_pack_ids)

    matching: list[str] = []
    revoked: list[str] = []
    deprecated: list[str] = []
    incompatible_ver: list[str] = []

    for pack in payload.packs:
        if platform is not None and platform not in pack.platforms:
            continue
        if category is not None and pack.category != category:
            continue
        if pack.status == "revoked" or pack.id in revoked_set:
            revoked.append(pack.id)
            continue
        if client_ver is not None and client_ver < parse_semver(pack.min_app_version):
            incompatible_ver.append(pack.id)
            continue
        if pack.status == "deprecated":
            deprecated.append(pack.id)
        matching.append(pack.id)

    return PacksFilter(
        platform=platform,
        category=category,
        app_version=app_version,
        matching_pack_ids=matching,
        revoked_pack_ids=revoked,
        deprecated_pack_ids=deprecated,
        incompatible_app_version_pack_ids=incompatible_ver,
    )


def compute_etag(signature: str, *, variant: str = "") -> str:
    """Compute quoted SHA-256 ETag from envelope signature (and optional query variant)."""
    raw = f"{signature}|{variant}" if variant else signature
    return f'"{hashlib.sha256(raw.encode("utf-8")).hexdigest()}"'


def if_none_match_hit(header_value: str | None, etag: str) -> bool:
    """Check RFC 9110 weak-comparison If-None-Match header against an ETag value."""
    if not header_value:
        return False
    target = etag.removeprefix("W/").strip()
    for candidate in header_value.split(","):
        tag = candidate.strip()
        if tag == "*":
            return True
        if tag.removeprefix("W/").strip() == target:
            return True
    return False
