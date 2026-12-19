"""Signed Life Packs catalog schemas."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.manifest import (
    HTTPS_URL_PATTERN,
    ISO_UTC_PATTERN,
    MODEL_ID_PATTERN,
    SEMVER_PATTERN,
    SHA256_PATTERN,
    LanguageTagStr,
    LifecycleStatus,
    Platform,
    SignatureEntry,
    TagStr,
)

PACK_ID_PATTERN = r"^[a-z0-9-]+$"
PackIdStr = Annotated[str, Field(min_length=1, max_length=64, pattern=PACK_ID_PATTERN)]


class PackPreviewEntry(BaseModel):
    """Bounded sample entry preview for a Life Pack (strings only; no floats)."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=120)
    snippet: str = Field(min_length=1, max_length=280)
    topic: str | None = Field(default=None, min_length=1, max_length=40, pattern=PACK_ID_PATTERN)


class PackEntry(BaseModel):
    """Single offline Life Pack entry inside the signed packs payload."""

    model_config = ConfigDict(extra="forbid")

    id: PackIdStr
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=400)
    category: str = Field(min_length=1, max_length=40, pattern=PACK_ID_PATTERN)
    recommended_model_id: str = Field(min_length=1, max_length=64, pattern=MODEL_ID_PATTERN)
    size_bytes: int = Field(gt=0)
    sha256: str = Field(pattern=SHA256_PATTERN)
    download_url: str = Field(pattern=HTTPS_URL_PATTERN)
    platforms: list[Platform] = Field(min_length=1)
    license: str = Field(min_length=1, max_length=64)
    min_app_version: str = Field(
        default="1.0.0", min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    status: LifecycleStatus = "active"
    deprecated_at: str | None = Field(default=None, pattern=ISO_UTC_PATTERN)
    replaced_by: PackIdStr | None = None
    deprecation_reason: str | None = Field(default=None, min_length=1, max_length=240)
    version: str | None = Field(default=None, min_length=1, max_length=32)
    updated_at: str | None = Field(default=None, pattern=ISO_UTC_PATTERN)
    entry_count: int | None = Field(default=None, ge=0, le=1_000_000)
    languages: list[LanguageTagStr] = Field(default_factory=list, max_length=32)
    topics: list[TagStr] = Field(default_factory=list, max_length=24)
    source_url: str | None = Field(default=None, pattern=HTTPS_URL_PATTERN)
    preview_entries: list[PackPreviewEntry] = Field(default_factory=list, max_length=3)


class PackPreviewResponse(BaseModel):
    """Bounded unsigned preview metadata returned by GET /v1/packs/{pack_id}/preview."""

    schema_version: Literal["1"] = "1"
    id: PackIdStr
    title: str
    summary: str
    category: str
    license: str
    size_bytes: int = Field(gt=0)
    recommended_model_id: str
    min_app_version: str
    status: LifecycleStatus = "active"
    version: str | None = None
    updated_at: str | None = None
    entry_count: int | None = None
    languages: list[str] = Field(default_factory=list)
    topics: list[str] = Field(default_factory=list)
    source_url: str | None = None
    preview_entries: list[PackPreviewEntry] = Field(default_factory=list, max_length=3)


class PacksPayload(BaseModel):
    """Inner packs payload covered byte-for-byte by the Ed25519 signature."""

    model_config = ConfigDict(extra="forbid")

    packs_version: str = Field(min_length=1, max_length=32)
    issued_at: str = Field(pattern=ISO_UTC_PATTERN)
    expires_at: str = Field(pattern=ISO_UTC_PATTERN)
    revoked_pack_ids: tuple[PackIdStr, ...] = ()
    packs: list[PackEntry] = Field(min_length=1)


class PacksFilter(BaseModel):
    """Unsigned filter projection leaving signed payload intact."""

    platform: Platform | None = None
    category: str | None = None
    app_version: str | None = None
    matching_pack_ids: list[str]
    revoked_pack_ids: list[str]
    deprecated_pack_ids: list[str]
    incompatible_app_version_pack_ids: list[str]


class SignedPacksResponse(BaseModel):
    """Envelope returned by GET /v1/packs."""

    schema_version: Literal["1"]
    key_id: str = Field(pattern=r"^[a-z0-9-]+$")
    algorithm: Literal["Ed25519"]
    canonicalization: Literal["RFC8785"]
    signature: str
    signatures: list[SignatureEntry] | None = None
    payload: PacksPayload
    filter: PacksFilter | None = None
