"""Rate-limited proxy endpoint creating GitHub issues using server-side token."""

from __future__ import annotations

import json
import logging
import re
from collections.abc import Callable
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException, Response, status
from fastapi import Request as FastAPIRequest
from slowapi import Limiter

from app.config import Settings
from app.schemas.issues import IssueReportCreatedResponse, IssueReportSubmission

logger = logging.getLogger("vedok.issues")

_TOKEN_RE = re.compile(r"\b(gh[pousr]_[A-Za-z0-9_]+|Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,})\b", re.I)
_PATH_RE = re.compile(
    r"(/Users/[^/\s]+/|/home/[^/\s]+/|/data/user/\d+/[^/\s]+/|/var/mobile/Containers/Data/Application/[^/\s]+/)"
)
_GITHUB_TIMEOUT_SECONDS = 10.0

IssuePosterFn = Callable[[str, str, dict[str, Any]], dict[str, Any]]


def scrub_issue_text(raw: str) -> str:
    """Defense-in-depth scrubbing of secrets and local filesystem paths."""
    cleaned = _TOKEN_RE.sub("[REDACTED]", raw)
    cleaned = _PATH_RE.sub("<path>/", cleaned)
    return cleaned.strip()


def post_github_issue(repo: str, token: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Create an issue via GitHub REST API using server-side fine-grained token."""
    url = f"https://api.github.com/repos/{repo}/issues"
    data = json.dumps(payload).encode("utf-8")
    req = Request(
        url,
        data=data,
        method="POST",
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "vedok-api",
        },
    )
    with urlopen(req, timeout=_GITHUB_TIMEOUT_SECONDS) as resp:  # noqa: S310
        body = json.loads(resp.read().decode("utf-8"))
    return {
        "number": int(body["number"]),
        "html_url": str(body["html_url"]),
    }


def build_issues_router(
    limiter: Limiter,
    *,
    max_body_bytes: int,
    poster_fn: IssuePosterFn | None = None,
) -> APIRouter:
    router = APIRouter(prefix="/v1/issues", tags=["issues"])
    post_issue = poster_fn or post_github_issue

    @router.post(
        "/report",
        status_code=status.HTTP_201_CREATED,
        max_body_size=max_body_bytes,
    )
    @limiter.limit("3/minute")
    def report_issue(
        request: FastAPIRequest,
        response: Response,
        submission: IssueReportSubmission,
    ) -> IssueReportCreatedResponse:
        cfg: Settings = request.app.state.settings
        token = cfg.github_issues_token.strip()
        if not token:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="issue_reporting_unconfigured",
            )

        clean_title = scrub_issue_text(submission.title)[:140]
        clean_body = scrub_issue_text(submission.body)[:6_000]
        if len(clean_title) < 3 or len(clean_body) < 10:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="invalid_issue_content",
            )

        primary_label = "enhancement" if submission.topic == "Feature idea" else "bug"
        header_lines = [
            "> Submitted directly from Vedok in-app reporter (sanitized, zero chat data).",
            f"> **Topic:** `{submission.topic}` · **Module:** `{submission.screen_module}`",
        ]
        if submission.app_version or submission.platform:
            meta_parts = []
            if submission.app_version:
                meta_parts.append(f"App `{submission.app_version}`")
            if submission.platform:
                meta_parts.append(f"Platform `{submission.platform}`")
            header_lines.append(f"> {' · '.join(meta_parts)}")

        github_payload = {
            "title": clean_title,
            "body": f"{chr(10).join(header_lines)}\n\n{clean_body}",
            "labels": ["in-app-report", primary_label],
        }

        try:
            created = post_issue(cfg.github_issues_repo, token, github_payload)
        except HTTPError as exc:
            logger.warning("github_issue_http_error status=%s", exc.code)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="github_issue_create_failed",
            ) from None
        except (URLError, TimeoutError, ValueError, KeyError) as exc:
            logger.warning("github_issue_error type=%s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="github_issue_create_failed",
            ) from None

        response.headers["Cache-Control"] = "no-store"
        return IssueReportCreatedResponse(
            issue_number=int(created["number"]),
            issue_url=str(created["html_url"]),
        )

    return router
