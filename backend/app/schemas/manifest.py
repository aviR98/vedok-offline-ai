"""Signed model manifest request/response schemas."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Platform = Literal["ios", "android"]
LifecycleStatus = Literal["active", "deprecated", "revoked"]
SHA256_PATTERN = r"^[a-f0-9]{64}$"
HTTPS_URL_PATTERN = r"^https://[^\s]+$"
ISO_UTC_PATTERN = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$"
SEMVER_PATTERN = r"^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$"
MODEL_ID_PATTERN = r"^[a-zA-Z0-9._-]+$"

ModelIdStr = Annotated[str, Field(min_length=1, max_length=64, pattern=MODEL_ID_PATTERN)]
LanguageTagStr = Annotated[
    str, Field(min_length=2, max_length=16, pattern=r"^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$")
]
TagStr = Annotated[str, Field(min_length=1, max_length=32, pattern=r"^[a-z0-9][a-z0-9._-]*$")]
StopTokenStr = Annotated[str, Field(min_length=1, max_length=64)]
OS_VERSION_PATTERN = r"^[0-9]+(?:\.[0-9]+){0,2}$"


def parse_semver(version: str) -> tuple[int, int, int]:
    """Parse strict MAJOR.MINOR.PATCH string into comparable integer tuple."""
    parts = version.split(".")
    if len(parts) != 3 or not all(part.isdigit() for part in parts):
        raise ValueError(f"Invalid semver string: {version!r}")
    return (int(parts[0]), int(parts[1]), int(parts[2]))


class ModelEntry(BaseModel):
    """Single model record inside the signed manifest payload (integers only; no floats)."""

    model_config = ConfigDict(extra="forbid")

    id: ModelIdStr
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
    min_app_version: str = Field(min_length=5, max_length=24, pattern=SEMVER_PATTERN)
    status: LifecycleStatus = "active"
    deprecated_at: str | None = Field(default=None, pattern=ISO_UTC_PATTERN)
    replaced_by: ModelIdStr | None = None
    deprecation_reason: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, min_length=1, max_length=400)
    languages: list[LanguageTagStr] = Field(default_factory=list, max_length=32)
    tags: list[TagStr] = Field(default_factory=list, max_length=24)
    prompt_format: str | None = Field(default=None, min_length=1, max_length=64)
    stop_tokens: list[StopTokenStr] = Field(default_factory=list, max_length=16)
    license_url: str | None = Field(default=None, pattern=HTTPS_URL_PATTERN)
    source_repo: str | None = Field(default=None, pattern=HTTPS_URL_PATTERN)
    min_os_version: str | None = Field(
        default=None, min_length=1, max_length=24, pattern=OS_VERSION_PATTERN
    )
    disk_footprint_mb: int | None = Field(default=None, ge=1, le=65_536)


class ManifestPayload(BaseModel):
    """Unsigned inner payload covered byte-for-byte by the Ed25519 signature."""

    model_config = ConfigDict(extra="forbid")

    manifest_version: str = Field(min_length=1, max_length=32)
    issued_at: str = Field(pattern=ISO_UTC_PATTERN)
    expires_at: str = Field(pattern=ISO_UTC_PATTERN)
    min_supported_app_version: str | None = Field(
        default=None, min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    latest_app_version: str | None = Field(
        default=None, min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    force_update_url: str | None = Field(default=None, pattern=HTTPS_URL_PATTERN)
    revoked_model_ids: tuple[ModelIdStr, ...] = ()
    models: list[ModelEntry] = Field(min_length=1)


class ManifestFilter(BaseModel):
    """Unsigned projection computed per query without mutating signed payload."""

    ram_mb: int | None = None
    platform: Platform | None = None
    app_version: str | None = None
    compatible_model_ids: list[str]
    warn_model_ids: list[str]
    blocked_model_ids: list[str]
    revoked_model_ids: list[str]
    deprecated_model_ids: list[str]
    incompatible_app_version_model_ids: list[str]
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
