"""Privacy-preserving SlowAPI rate limiter with HMAC-SHA256 daily-salted keys."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from collections.abc import Callable
from datetime import UTC, datetime

from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded

from app.config import Settings

DEFAULT_KEY_BYTES = 32


def extract_client_ip(request: Request, trust_proxy_headers: bool) -> str:
    """Extract client IP without storing or logging it; only trust proxy headers if enabled."""
    if trust_proxy_headers:
        vercel_ip = request.headers.get("x-vercel-forwarded-for", "").strip()
        if vercel_ip:
            return vercel_ip.split(",")[0].strip()

        real_ip = request.headers.get("x-real-ip", "").strip()
        if real_ip:
            return real_ip

        forwarded_for = request.headers.get("x-forwarded-for", "").strip()
        if forwarded_for:
            return forwarded_for.split(",")[-1].strip()

    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def compute_rate_limit_key(client_ip: str, secret: bytes, utc_day: str | None = None) -> str:
    """Return a non-reversible, daily-salted HMAC-SHA256 bucket key (never the raw IP)."""
    day = utc_day or datetime.now(UTC).strftime("%Y-%m-%d")
    message = f"{client_ip}:{day}".encode()
    return hmac.new(secret, message, hashlib.sha256).hexdigest()[:32]


def build_privacy_key_func(secret: bytes, trust_proxy_headers: bool) -> Callable[[Request], str]:
    """Build a SlowAPI key_func that hashes client IPs with a daily rotating salt."""

    def key_func(request: Request) -> str:
        ip = extract_client_ip(request, trust_proxy_headers=trust_proxy_headers)
        return compute_rate_limit_key(ip, secret)

    return key_func


def resolve_rate_limit_secret(settings: Settings) -> bytes:
    """Resolve HMAC secret from env, or generate ephemeral CSPRNG bytes for single-process use."""
    configured = settings.rate_limit_secret.strip()
    if configured:
        if settings.env == "production" and len(configured) < DEFAULT_KEY_BYTES:
            raise ValueError("RATE_LIMIT_SECRET must be at least 32 characters in production.")
        return configured.encode("utf-8")

    if settings.env == "production" and settings.rate_limit_storage_uri != "memory://":
        raise ValueError("RATE_LIMIT_SECRET is required when using shared rate-limit storage.")

    return secrets.token_bytes(DEFAULT_KEY_BYTES)


def create_limiter(settings: Settings) -> Limiter:
    """Create a configured SlowAPI Limiter that avoids leaking client IPs or keys."""
    secret = resolve_rate_limit_secret(settings)
    return Limiter(
        key_func=build_privacy_key_func(secret, trust_proxy_headers=settings.trust_proxy_headers),
        storage_uri=settings.rate_limit_storage_uri,
        headers_enabled=False,
    )


def rate_limit_exceeded_handler(request: Request, exc: Exception) -> JSONResponse:
    """Return generic 429 JSON without echoing rate-limit keys or client identifiers."""
    if not isinstance(exc, RateLimitExceeded):
        return JSONResponse(status_code=429, content={"detail": "rate_limit_exceeded"})
    return JSONResponse(status_code=429, content={"detail": "rate_limit_exceeded"})
