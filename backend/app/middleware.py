"""Security headers middleware, privacy-safe request logs, and generic error handlers."""

from __future__ import annotations

import logging
import time
from collections.abc import Awaitable, Callable

from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

logger = logging.getLogger("vedok.api")

_BASE_SECURITY_HEADERS: dict[str, str] = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "X-Permitted-Cross-Domain-Policies": "none",
}
_HSTS_VALUE = "max-age=63072000; includeSubDomains; preload"


def apply_security_headers(response: Response, *, is_production: bool) -> None:
    """Attach hardened headers and strip server-identifying headers."""
    for name, value in _BASE_SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    if is_production:
        response.headers["Strict-Transport-Security"] = _HSTS_VALUE
    for strip_name in ("server", "x-powered-by"):
        if strip_name in response.headers:
            del response.headers[strip_name]


def _route_template(request: Request) -> str:
    route = request.scope.get("route")
    path = getattr(route, "path", None)
    if isinstance(path, str):
        return path
    return "unmatched"


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Apply security headers and emit zero-PII request logs."""

    def __init__(self, app, *, is_production: bool) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self._is_production = is_production

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        start = time.perf_counter()
        response = await call_next(request)
        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        apply_security_headers(response, is_production=self._is_production)
        logger.info(
            "request method=%s route=%s status=%s latency_ms=%s",
            request.method,
            _route_template(request),
            response.status_code,
            latency_ms,
        )
        return response


def build_validation_error_handler(*, is_production: bool):  # type: ignore[no-untyped-def]
    """Strip echoed raw input payloads from 422 errors in production."""

    async def handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        if is_production:
            sanitized = [
                {
                    "loc": list(err.get("loc", ())),
                    "type": err.get("type", "validation_error"),
                    "msg": err.get("msg", "Invalid input"),
                }
                for err in exc.errors()
            ]
            response = JSONResponse(status_code=422, content={"detail": sanitized})
        else:
            response = JSONResponse(status_code=422, content={"detail": exc.errors()})
        apply_security_headers(response, is_production=is_production)
        return response

    return handler


def build_http_exception_handler(*, is_production: bool):  # type: ignore[no-untyped-def]
    """Ensure HTTPException responses always include security headers."""

    async def handler(request: Request, exc: HTTPException) -> JSONResponse:
        response = JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=exc.headers,
        )
        apply_security_headers(response, is_production=is_production)
        return response

    return handler


def build_unhandled_exception_handler(*, is_production: bool):  # type: ignore[no-untyped-def]
    """Prevent stack traces or internal details from leaking on unexpected errors."""

    async def handler(request: Request, exc: Exception) -> JSONResponse:
        logger.error(
            "unhandled_error route=%s error_type=%s",
            _route_template(request),
            type(exc).__name__,
        )
        response = JSONResponse(
            status_code=500,
            content={"detail": "internal_server_error"},
        )
        apply_security_headers(response, is_production=is_production)
        return response

    return handler
