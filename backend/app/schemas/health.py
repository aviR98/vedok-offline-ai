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
    packs_loaded: bool
    packs_key_id: str | None = None
