"""Application settings loaded from environment variables."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

APP_DIR = Path(__file__).resolve().parent
DATA_DIR = APP_DIR / "data"


class Settings(BaseSettings):
    """Typed runtime configuration with safe privacy-first defaults."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    env: Literal["development", "test", "production"] = "development"
    app_version: str = "1.0.0"

    allowed_origins: str = "http://localhost:3000"

    rate_limit_secret: str = ""
    rate_limit_storage_uri: str = "memory://"
    trust_proxy_headers: bool = False

    manifest_path: Path = DATA_DIR / "manifest.json"
    packs_path: Path = DATA_DIR / "packs.json"
    public_keys_path: Path = DATA_DIR / "public_keys.json"
    manifest_key_id: str = "vedok-ed25519-2026-01"
    manifest_public_key_b64: str = ""

    max_body_bytes: int = Field(default=16_384, ge=0, le=1_048_576)
    telemetry_max_body_bytes: int = Field(default=2_048, ge=256, le=65_536)

    telemetry_min_bucket_samples: int = Field(default=5, ge=1, le=1_000)
    telemetry_max_buckets: int = Field(default=256, ge=1, le=4_096)
    telemetry_max_samples_per_bucket: int = Field(default=500, ge=10, le=10_000)

    def parsed_allowed_origins(self) -> list[str]:
        """Return validated CORS origins; wildcard origins are always rejected."""
        origins = [item.strip() for item in self.allowed_origins.split(",") if item.strip()]
        if "*" in origins:
            raise ValueError("Wildcard CORS origin '*' is forbidden.")
        for origin in origins:
            if not origin.startswith(("https://", "http://")):
                raise ValueError(f"CORS origin must use http:// or https://: {origin!r}")
        return origins

    def load_public_keys(self) -> dict[str, str]:
        """Load the pinned Ed25519 public keyring (key_id -> Base64 raw 32-byte key)."""
        if self.manifest_public_key_b64.strip():
            return {self.manifest_key_id: self.manifest_public_key_b64.strip()}

        raw = json.loads(self.public_keys_path.read_text(encoding="utf-8"))
        keys = raw.get("keys")
        if not isinstance(keys, dict) or not keys:
            raise ValueError("public_keys.json must contain a non-empty 'keys' object.")
        if not all(isinstance(k, str) and isinstance(v, str) for k, v in keys.items()):
            raise ValueError("public_keys.json entries must map string key_id to Base64 string.")
        return dict(keys)
