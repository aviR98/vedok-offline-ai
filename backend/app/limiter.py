"""Privacy-preserving SlowAPI rate limiter with HMAC-SHA256 daily-salted keys."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded

from app.config import MIN_PROD_SECRET_LEN, Settings

DEFAULT_KEY_BYTES = MIN_PROD_SECRET_LEN


def extract_client_ip(request: Request, trust_proxy_headers: bool) -> str:
    """Extract client IP without storing/logging it.

    Proxy trust boundary (when ``trust_proxy_headers=True``):
    - ``x-vercel-forwarded-for``: overwritten by Vercel edge; first hop is the client IP.
    - ``x-real-ip``: single client IP set by ingress proxy.
    - ``x-forwarded-for``: rightmost hop is appended by the trusted proxy (client cannot spoof it).
    """
    if trust_proxy_headers:
        vercel_ip = request.headers.get("x-vercel-forwarded-for", "").strip()
        if vercel_ip:
            first = vercel_ip.split(",")[0].strip()
            if first:
                return first

        real_ip = request.headers.get("x-real-ip", "").strip()
        if real_ip:
            return real_ip

        forwarded_for = request.headers.get("x-forwarded-for", "").strip()
        if forwarded_for:
            last = forwarded_for.split(",")[-1].strip()
            if last:
                return last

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
    """Resolve HMAC secret from env; require >=32 chars in production regardless of storage URI."""
    configured = settings.rate_limit_secret.strip()
    if settings.env == "production":
        if len(configured) < DEFAULT_KEY_BYTES:
            raise ValueError("RATE_LIMIT_SECRET must be at least 32 characters in production.")
        return configured.encode("utf-8")

    if configured:
        return configured.encode("utf-8")

    return secrets.token_bytes(DEFAULT_KEY_BYTES)


def build_storage_options(settings: Settings) -> dict[str, Any]:
    """Build TLS and socket-timeout options for Redis-backed SlowAPI storage."""
    uri = settings.rate_limit_storage_uri.strip()
    if not uri.startswith(("redis://", "rediss://")):
        return {}

    options: dict[str, Any] = {
        "socket_timeout": settings.redis_socket_timeout_seconds,
        "socket_connect_timeout": settings.redis_socket_connect_timeout_seconds,
    }
    if uri.startswith("rediss://"):
        options["ssl_cert_reqs"] = settings.redis_ssl_cert_reqs
    return options


def create_limiter(settings: Settings) -> Limiter:
    """Create a configured SlowAPI Limiter that avoids leaking client IPs or keys."""
    secret = resolve_rate_limit_secret(settings)
    uri = settings.rate_limit_storage_uri.strip()
    storage_options = build_storage_options(settings)
    key_prefix = settings.redis_key_prefix if uri.startswith(("redis://", "rediss://")) else ""
    return Limiter(
        key_func=build_privacy_key_func(secret, trust_proxy_headers=settings.trust_proxy_headers),
        storage_uri=uri,
        storage_options=storage_options,
        key_prefix=key_prefix,
        headers_enabled=False,
    )


def check_rate_limit_backend(limiter: Limiter, settings: Settings) -> bool:
    """Return True if limiter backend is memory:// or responds healthy to check()."""
    uri = settings.rate_limit_storage_uri.strip()
    if not uri.startswith(("redis://", "rediss://")):
        return True
    storage = getattr(limiter, "_storage", None)
    checker = getattr(storage, "check", None)
    if not callable(checker):
        return False
    try:
        return bool(checker())
    except Exception:
        return False


def rate_limit_exceeded_handler(request: Request, exc: Exception) -> JSONResponse:
    """Return generic 429 JSON without echoing rate-limit keys or client identifiers."""
    if not isinstance(exc, RateLimitExceeded):
        return JSONResponse(status_code=429, content={"detail": "rate_limit_exceeded"})
    return JSONResponse(status_code=429, content={"detail": "rate_limit_exceeded"})
