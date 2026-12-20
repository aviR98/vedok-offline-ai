"""Strict schemas for user-initiated in-app GitHub issue reporting."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.manifest import SEMVER_PATTERN, Platform

IssueTopic = Literal[
    "Bug report",
    "Crash report",
    "Model speed",
    "Feature idea",
    "Life Pack issue",
]

IssueModule = Literal[
    "Chat",
    "Library / Downloads",
    "Offline Voice",
    "OCR / PDF",
    "Life Packs",
    "Settings",
    "RenderTree",
    "Other",
]


class IssueReportSubmission(BaseModel):
    """Sanitized, user-confirmed issue report forwarded to GitHub Issues."""

    model_config = ConfigDict(extra="forbid")

    topic: IssueTopic
    screen_module: IssueModule = "Other"
    title: str = Field(min_length=3, max_length=140)
    body: str = Field(min_length=10, max_length=6_000)
    app_version: str | None = Field(
        default=None, min_length=5, max_length=24, pattern=SEMVER_PATTERN
    )
    platform: Platform | None = None


class IssueReportCreatedResponse(BaseModel):
    """Minimal response after creating an issue on GitHub."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["created"] = "created"
    issue_number: int = Field(ge=1)
    issue_url: str = Field(min_length=1)
