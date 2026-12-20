"""Application settings loaded from environment variables."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.schemas.manifest import SEMVER_PATTERN
from app.signing import KeyMetadata, Keyring, load_keyring_data, validate_key_id

APP_DIR = Path(__file__).resolve().parent
DATA_DIR = APP_DIR / "data"
MIN_PROD_SECRET_LEN = 32
_LOCAL_CORS_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})


class Settings(BaseSettings):
    """Typed runtime configuration with safe privacy-first defaults."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    env: Literal["development", "test", "production"] = "development"
    app_version: str = "1.0.0"
    min_supported_app_version: str = Field(
        default="1.0.0", min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    latest_app_version: str = Field(
        default="1.0.0", min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )

    allowed_origins: str = "http://localhost:3000"

    rate_limit_secret: str = ""
    rate_limit_storage_uri: str = "memory://"
    trust_proxy_headers: bool = False

    telemetry_backend: Literal["memory", "redis"] = "memory"
    telemetry_redis_url: str = ""
    redis_socket_timeout_seconds: float = Field(default=2.0, gt=0.0, le=30.0)
    redis_socket_connect_timeout_seconds: float = Field(default=2.0, gt=0.0, le=30.0)
    redis_ssl_cert_reqs: Literal["required", "optional", "none"] = "required"
    redis_key_prefix: str = Field(
        default="vedok",
        min_length=1,
        max_length=32,
        pattern=r"^[a-z0-9_-]+$",
    )

    manifest_path: Path = DATA_DIR / "manifest.json"
    packs_path: Path = DATA_DIR / "packs.json"
    public_keys_path: Path = DATA_DIR / "public_keys.json"
    manifest_key_id: str = "vedok-ed25519-2026-01"
    manifest_public_key_b64: str = ""

    max_body_bytes: int = Field(default=16_384, ge=0, le=1_048_576)
    telemetry_max_body_bytes: int = Field(default=2_048, ge=256, le=65_536)
    issue_report_max_body_bytes: int = Field(default=8_192, ge=512, le=32_768)

    github_issues_token: str = ""
    github_issues_repo: str = Field(
        default="aviR98/vedok-offline-ai",
        min_length=3,
        max_length=128,
        pattern=r"^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$",
    )

    telemetry_min_bucket_samples: int = Field(default=5, ge=1, le=1_000)
    telemetry_max_buckets: int = Field(default=256, ge=1, le=4_096)
    telemetry_max_samples_per_bucket: int = Field(default=500, ge=10, le=10_000)

    @model_validator(mode="after")
    def _validate_production_secret(self) -> Settings:
        if self.env == "production" and len(self.rate_limit_secret.strip()) < MIN_PROD_SECRET_LEN:
            raise ValueError(
                f"RATE_LIMIT_SECRET must be at least {MIN_PROD_SECRET_LEN} chars in production."
            )
        return self

    def parsed_allowed_origins(self) -> list[str]:
        """Return validated CORS origins; reject wildcards and insecure/local prod origins."""
        origins = [item.strip() for item in self.allowed_origins.split(",") if item.strip()]
        if self.env == "production" and not origins:
            raise ValueError("ALLOWED_ORIGINS must be non-empty in production.")
        if "*" in origins:
            raise ValueError("Wildcard CORS origin '*' is forbidden.")
        for origin in origins:
            if not origin.startswith(("https://", "http://")):
                raise ValueError(f"CORS origin must use http:// or https://: {origin!r}")
            if self.env == "production":
                if not origin.startswith("https://"):
                    raise ValueError(f"Production CORS origin must use https://: {origin!r}")
                hostname = (urlsplit(origin).hostname or "").lower()
                if hostname in _LOCAL_CORS_HOSTS or hostname.endswith(".localhost"):
                    raise ValueError(f"Production CORS origin cannot target localhost: {origin!r}")
        return origins

    def load_keyring(self) -> Keyring:
        """Load pinned keyring and merge optional env key override without dropping old keys."""
        override_key = self.manifest_public_key_b64.strip()
        if self.public_keys_path.is_file():
            raw = json.loads(self.public_keys_path.read_text(encoding="utf-8"))
            if not isinstance(raw, dict):
                raise ValueError("public_keys.json root must be an object.")
            keyring = load_keyring_data(raw)
        elif override_key:
            validate_key_id(self.manifest_key_id)
            return Keyring(
                keys={self.manifest_key_id: override_key},
                default_key_id=self.manifest_key_id,
                revoked_key_ids=frozenset(),
                key_metadata={self.manifest_key_id: KeyMetadata(status="active")},
            )
        else:
            raise FileNotFoundError(f"Public keyring not found: {self.public_keys_path}")

        if not override_key:
            return keyring

        validate_key_id(self.manifest_key_id)
        merged_keys = {**keyring.keys, self.manifest_key_id: override_key}
        merged_meta = dict(keyring.key_metadata)
        if self.manifest_key_id not in merged_meta:
            merged_meta[self.manifest_key_id] = KeyMetadata(status="active")

        return Keyring(
            keys=merged_keys,
            default_key_id=keyring.default_key_id,
            revoked_key_ids=keyring.revoked_key_ids,
            key_metadata=merged_meta,
        )

    def load_public_keys(self) -> dict[str, str]:
        """Return merged key_id -> Base64 public key mapping."""
        return dict(self.load_keyring().keys)

    def resolved_telemetry_redis_url(self) -> str:
        """Return Redis URL for telemetry store, falling back to Redis rate-limit URI."""
        explicit = self.telemetry_redis_url.strip()
        if explicit:
            if not explicit.startswith(("redis://", "rediss://")):
                raise ValueError("TELEMETRY_REDIS_URL must start with redis:// or rediss://.")
            return explicit
        fallback = self.rate_limit_storage_uri.strip()
        if fallback.startswith(("redis://", "rediss://")):
            return fallback
        raise ValueError(
            "TELEMETRY_REDIS_URL (or Redis RATE_LIMIT_STORAGE_URI) is required when "
            "TELEMETRY_BACKEND=redis."
        )
