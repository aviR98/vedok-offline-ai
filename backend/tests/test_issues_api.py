"""Tests for POST /v1/issues/report GitHub Issues proxy endpoint."""

from __future__ import annotations

from urllib.error import HTTPError

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _make_app(*, token: str = ""):
    cfg = Settings(env="test", github_issues_token=token, allowed_origins="http://localhost:3000")
    return create_app(cfg)


def test_issue_report_returns_503_when_token_unconfigured():
    client = TestClient(_make_app(token=""))
    res = client.post(
        "/v1/issues/report",
        json={
            "topic": "Bug report",
            "screen_module": "Chat",
            "title": "[Vedok 1.0.1] Composer hidden",
            "body": "Keyboard covers the input field on Android.",
        },
    )
    assert res.status_code == 503
    assert res.json()["detail"] == "issue_reporting_unconfigured"


def test_issue_report_creates_sanitized_github_issue(monkeypatch):
    captured = {}

    def fake_poster(repo, token, payload):
        captured["repo"] = repo
        captured["has_token"] = bool(token)
        captured["payload"] = payload
        return {
            "number": 42,
            "html_url": "https://github.com/aviR98/vedok-offline-ai/issues/42",
        }

    monkeypatch.setattr("app.routers.issues.post_github_issue", fake_poster)
    client = TestClient(_make_app(token="fake-test-token"))
    res = client.post(
        "/v1/issues/report",
        json={
            "topic": "Crash report",
            "screen_module": "Library / Downloads",
            "title": "[Vedok 1.0.1] Crash gho_1234567890abcdef",
            "body": "Stack at /Users/alice/app/file.js:10 with Bearer secret.tok",
            "app_version": "1.0.1",
            "platform": "android",
        },
    )
    assert res.status_code == 201
    assert res.headers.get("cache-control") == "no-store"
    assert res.json() == {
        "status": "created",
        "issue_number": 42,
        "issue_url": "https://github.com/aviR98/vedok-offline-ai/issues/42",
    }
    assert captured["repo"] == "aviR98/vedok-offline-ai"
    assert captured["has_token"] is True
    assert captured["payload"]["labels"] == ["in-app-report", "bug"]
    assert "gho_1234567890abcdef" not in captured["payload"]["title"]
    assert "[REDACTED]" in captured["payload"]["title"]
    assert "/Users/alice/" not in captured["payload"]["body"]
    assert "secret.tok" not in captured["payload"]["body"]
    assert "<path>/" in captured["payload"]["body"]


def test_issue_report_rejects_extra_fields_and_handles_github_error(monkeypatch):
    def failing_poster(_repo, _token, _payload):
        raise HTTPError(url="https://api.github.com", code=403, msg="Forbidden", hdrs=None, fp=None)

    monkeypatch.setattr("app.routers.issues.post_github_issue", failing_poster)
    client = TestClient(_make_app(token="secret-should-not-leak"))
    bad = client.post(
        "/v1/issues/report",
        json={
            "topic": "Bug report",
            "screen_module": "Chat",
            "title": "Valid title",
            "body": "Valid body text long enough",
            "extra_field": "nope",
        },
    )
    assert bad.status_code == 422

    upstream_err = client.post(
        "/v1/issues/report",
        json={
            "topic": "Feature idea",
            "screen_module": "Settings",
            "title": "Add dark mode schedule",
            "body": "Would love automatic theme switching.",
        },
    )
    assert upstream_err.status_code == 502
    assert upstream_err.json()["detail"] == "github_issue_create_failed"
    assert "secret-should-not-leak" not in upstream_err.text
