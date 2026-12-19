"""Verified catalog loader and non-mutating filter projections."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from app.config import Settings
from app.schemas.manifest import ManifestFilter, ManifestPayload, Platform, SignedManifestResponse
from app.schemas.packs import PacksFilter, PacksPayload, SignedPacksResponse
from app.signing import SignatureVerificationError, verify_envelope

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


def _parse_iso_utc(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _load_and_verify_json(path: Path, public_keys: dict[str, str]) -> dict[str, Any]:
    if not path.is_file():
        raise CatalogError(f"Catalog file missing: {path.name}")
    try:
        envelope = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise CatalogError(f"Catalog file unreadable: {path.name}") from exc
    if not isinstance(envelope, dict):
        raise CatalogError(f"Catalog root must be an object: {path.name}")
    try:
        verify_envelope(envelope, public_keys)
    except SignatureVerificationError as exc:
        raise CatalogError(f"Catalog signature invalid for {path.name}: {exc}") from exc
    return envelope


def load_manifest(path: Path, public_keys: dict[str, str]) -> SignedManifestResponse:
    """Load, verify Ed25519 signature, and schema-validate manifest.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedManifestResponse.model_validate({**envelope, "filter": None})
    except ValidationError as exc:
        raise CatalogError(f"Manifest schema invalid: {path.name}") from exc
    _parse_iso_utc(response.payload.issued_at)
    _parse_iso_utc(response.payload.expires_at)
    return response


def load_packs(path: Path, public_keys: dict[str, str]) -> SignedPacksResponse:
    """Load, verify Ed25519 signature, and schema-validate packs.json."""
    envelope = _load_and_verify_json(path, public_keys)
    try:
        response = SignedPacksResponse.model_validate({**envelope, "filter": None})
    except ValidationError as exc:
        raise CatalogError(f"Packs schema invalid: {path.name}") from exc
    _parse_iso_utc(response.payload.issued_at)
    _parse_iso_utc(response.payload.expires_at)
    return response


def load_catalog_state(settings: Settings) -> CatalogState:
    """Verify manifest and packs fail-closed; bad artifacts leave slot None (-> 503)."""
    try:
        public_keys = settings.load_public_keys()
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        logger.error("catalog_keyring_error error_type=%s", type(exc).__name__)
        return CatalogState(manifest=None, manifest_model_ids=frozenset(), packs=None)

    manifest: SignedManifestResponse | None = None
    model_ids: frozenset[str] = frozenset()
    try:
        manifest = load_manifest(settings.manifest_path, public_keys)
        model_ids = frozenset(m.id for m in manifest.payload.models)
    except (CatalogError, ValueError) as exc:
        logger.error("manifest_load_failed error=%s", exc)

    packs: SignedPacksResponse | None = None
    try:
        packs = load_packs(settings.packs_path, public_keys)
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
