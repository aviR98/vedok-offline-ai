"""Signed Life Packs catalog schemas."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.manifest import (
    HTTPS_URL_PATTERN,
    ISO_UTC_PATTERN,
    SHA256_PATTERN,
    Platform,
    SignatureEntry,
)


class PackEntry(BaseModel):
    """Single offline Life Pack entry inside the signed packs payload."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9-]+$")
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=400)
    category: str = Field(min_length=1, max_length=40, pattern=r"^[a-z0-9-]+$")
    recommended_model_id: str = Field(min_length=1, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    size_bytes: int = Field(gt=0)
    sha256: str = Field(pattern=SHA256_PATTERN)
    download_url: str = Field(pattern=HTTPS_URL_PATTERN)
    platforms: list[Platform] = Field(min_length=1)
    license: str = Field(min_length=1, max_length=64)


class PacksPayload(BaseModel):
    """Inner packs payload covered byte-for-byte by the Ed25519 signature."""

    model_config = ConfigDict(extra="forbid")

    packs_version: str = Field(min_length=1, max_length=32)
    issued_at: str = Field(pattern=ISO_UTC_PATTERN)
    expires_at: str = Field(pattern=ISO_UTC_PATTERN)
    packs: list[PackEntry] = Field(min_length=1)


class PacksFilter(BaseModel):
    """Unsigned filter projection leaving signed payload intact."""

    platform: Platform | None = None
    category: str | None = None
    matching_pack_ids: list[str]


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
