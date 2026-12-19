"""Version and update-check endpoint response schema."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class AppVersionResponse(BaseModel):
    """Lightweight update-check and catalog-version summary."""

    schema_version: Literal["1"] = "1"
    min_supported_app_version: str
    latest_app_version: str
    force_update_url: str | None = None
    manifest_version: str | None = None
    manifest_expires_at: str | None = None
    packs_version: str | None = None
    packs_expires_at: str | None = None
    key_ids: list[str]
