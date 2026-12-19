"""Verified catalog loader and non-mutating filter projections."""

from __future__ import annotations

import json
import logging
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from app.config import Settings
from app.schemas.manifest import ManifestFilter, ManifestPayload, Platform, SignedManifestResponse
from app.schemas.packs import PacksFilter, PacksPayload, SignedPacksResponse
from app.signing import Keyring, SignatureVerificationError, parse_iso_utc, verify_envelope

logger = logging.getLogger("vedok.catalog")

RAM_WARN_RATIO = 0.50
RAM_BLOCK_RATIO = 0.60


class CatalogError(RuntimeError):
    """Raised when a signed catalog fails to load, verify, or validate."""


@dataclass(frozen=True)
class CatalogState:
    """Verified immutable catalog artifacts held on app.state."""

    manifest: SignedManifestResponse | None
    manifest_model_ids: frozenset[str]
    packs: SignedPacksResponse | None

    @property
    def manifest_loaded(self) -> bool:
        return self.manifest is not None

    @property
    def packs_loaded(self) -> bool:
        return self.packs is not None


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
        raise CatalogError(f"Catalog signature invalid for {path.name}: {exc}") from exc
    return envelope


def load_manifest(
    path: Path,
    public_keys: Mapping[str, str] | Keyring,
) -> SignedManifestResponse:
    """Load, verify Ed25519 signature, and schema-validate manifest.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedManifestResponse.model_validate({**envelope, "filter": None})
    except ValidationError as exc:
        raise CatalogError(f"Manifest schema invalid: {path.name}") from exc
    parse_iso_utc(response.payload.issued_at)
    parse_iso_utc(response.payload.expires_at)
    return response


def load_packs(
    path: Path,
    public_keys: Mapping[str, str] | Keyring,
) -> SignedPacksResponse:
    """Load, verify Ed25519 signature, and schema-validate packs.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedPacksResponse.model_validate({**envelope, "filter": None})
    except ValidationError as exc:
        raise CatalogError(f"Packs schema invalid: {path.name}") from exc
    parse_iso_utc(response.payload.issued_at)
    parse_iso_utc(response.payload.expires_at)
    return response


def load_catalog_state(settings: Settings) -> CatalogState:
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

    manifest: SignedManifestResponse | None = None
    model_ids: frozenset[str] = frozenset()
    try:
        manifest = load_manifest(settings.manifest_path, keyring)
        model_ids = frozenset(m.id for m in manifest.payload.models)
    except (CatalogError, ValueError) as exc:
        logger.error("manifest_load_failed error=%s", exc)

    packs: SignedPacksResponse | None = None
    try:
        packs = load_packs(settings.packs_path, keyring)
    except (CatalogError, ValueError) as exc:
        logger.error("packs_load_failed error=%s", exc)

    return CatalogState(manifest=manifest, manifest_model_ids=model_ids, packs=packs)


def compute_manifest_filter(
    payload: ManifestPayload,
    *,
    ram_mb: int | None,
    platform: Platform | None,
) -> ManifestFilter | None:
    """Compute RAM/platform eligibility projection without mutating signed payload."""
    if ram_mb is None and platform is None:
        return None

    compatible: list[str] = []
    warn: list[str] = []
    blocked: list[str] = []
    candidates = [m for m in payload.models if platform is None or platform in m.platforms]

    if ram_mb is None:
        compatible = [m.id for m in candidates]
    else:
        for model in candidates:
            ratio = model.estimated_ram_mb / ram_mb
            if ratio < RAM_WARN_RATIO:
                compatible.append(model.id)
            elif ratio < RAM_BLOCK_RATIO:
                warn.append(model.id)
            else:
                blocked.append(model.id)

    compatible_set = set(compatible)
    compatible_models = [m for m in candidates if m.id in compatible_set]
    recommended = (
        max(compatible_models, key=lambda m: (m.estimated_ram_mb, m.id)).id
        if compatible_models
        else None
    )

    return ManifestFilter(
        ram_mb=ram_mb,
        platform=platform,
        compatible_model_ids=compatible,
        warn_model_ids=warn,
        blocked_model_ids=blocked,
        recommended_model_id=recommended,
    )


def compute_packs_filter(
    payload: PacksPayload,
    *,
    platform: Platform | None,
    category: str | None,
) -> PacksFilter | None:
    """Compute Life Packs filter projection without mutating signed payload."""
    if platform is None and category is None:
        return None

    matching = [
        pack.id
        for pack in payload.packs
        if (platform is None or platform in pack.platforms)
        and (category is None or pack.category == category)
    ]
    return PacksFilter(platform=platform, category=category, matching_pack_ids=matching)
