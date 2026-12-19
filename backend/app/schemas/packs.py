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
    LifecycleStatus,
    Platform,
    SignatureEntry,
)

PACK_ID_PATTERN = r"^[a-z0-9-]+$"
PackIdStr = Annotated[str, Field(min_length=1, max_length=64, pattern=PACK_ID_PATTERN)]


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
