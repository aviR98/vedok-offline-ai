"""Health endpoint response schema."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Minimal status payload with no internal paths, hostnames, or secrets."""

    status: Literal["ok", "degraded"]
    service: Literal["vedok-api"] = "vedok-api"
    version: str
    env: Literal["development", "test", "production"]
    manifest_loaded: bool
    manifest_key_id: str | None = None
    manifest_expires_at: str | None = None
    manifest_ttl_seconds: int | None = None
    manifest_is_expired: bool = False
    packs_loaded: bool
    packs_key_id: str | None = None
    packs_expires_at: str | None = None
    packs_ttl_seconds: int | None = None
    packs_is_expired: bool = False
    is_expired: bool = False
    rate_limit_backend_ok: bool = True
    telemetry_backend_ok: bool = True
    telemetry_bucket_utilization: float = 0.0


class LivenessResponse(BaseModel):
    """Minimal liveness probe payload."""

    status: Literal["ok"] = "ok"
    service: Literal["vedok-api"] = "vedok-api"
