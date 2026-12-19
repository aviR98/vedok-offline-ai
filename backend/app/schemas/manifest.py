"""Signed model manifest request/response schemas."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Platform = Literal["ios", "android"]
SHA256_PATTERN = r"^[a-f0-9]{64}$"
HTTPS_URL_PATTERN = r"^https://[^\s]+$"
ISO_UTC_PATTERN = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$"


class ModelEntry(BaseModel):
    """Single model record inside the signed manifest payload (integers only; no floats)."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    name: str = Field(min_length=1, max_length=120)
    family: str = Field(min_length=1, max_length=64)
    quant: str = Field(min_length=1, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    kv_cache_quant: str = Field(min_length=1, max_length=16, pattern=r"^[A-Za-z0-9_.-]+$")
    context_length: int = Field(ge=256, le=32_768)
    size_bytes: int = Field(gt=0)
    estimated_ram_mb: int = Field(ge=128, le=65_536)
    sha256: str = Field(pattern=SHA256_PATTERN)
    download_url: str = Field(pattern=HTTPS_URL_PATTERN)
    platforms: list[Platform] = Field(min_length=1)
    license: str = Field(min_length=1, max_length=64)
    min_app_version: str = Field(min_length=1, max_length=24)


class ManifestPayload(BaseModel):
    """Unsigned inner payload covered byte-for-byte by the Ed25519 signature."""

    model_config = ConfigDict(extra="forbid")

    manifest_version: str = Field(min_length=1, max_length=32)
    issued_at: str = Field(pattern=ISO_UTC_PATTERN)
    expires_at: str = Field(pattern=ISO_UTC_PATTERN)
    models: list[ModelEntry] = Field(min_length=1)


class ManifestFilter(BaseModel):
    """Unsigned projection computed per query without mutating signed payload."""

    ram_mb: int | None = None
    platform: Platform | None = None
    compatible_model_ids: list[str]
    warn_model_ids: list[str]
    blocked_model_ids: list[str]
    recommended_model_id: str | None = None


class SignatureEntry(BaseModel):
    """Single detached Ed25519 signature inside a multi-key envelope."""

    model_config = ConfigDict(extra="forbid")

    key_id: str = Field(pattern=r"^[a-z0-9-]+$")
    algorithm: Literal["Ed25519"]
    signature: str


class SignedManifestResponse(BaseModel):
    """Envelope returned by GET /v1/models/manifest."""

    schema_version: Literal["1"]
    key_id: str = Field(pattern=r"^[a-z0-9-]+$")
    algorithm: Literal["Ed25519"]
    canonicalization: Literal["RFC8785"]
    signature: str
    signatures: list[SignatureEntry] | None = None
    payload: ManifestPayload
    filter: ManifestFilter | None = None
