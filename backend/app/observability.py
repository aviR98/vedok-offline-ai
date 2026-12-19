"""Structured JSON logging and lightweight thread-safe runtime counters."""

from __future__ import annotations

import json
import logging
import logging.config
import threading
from datetime import UTC, datetime
from typing import Any

_STD_RECORD_ATTRS = frozenset(
    {
        "args",
        "asctime",
        "created",
        "exc_info",
        "exc_text",
        "filename",
        "funcName",
        "levelname",
        "levelno",
        "lineno",
        "module",
        "msecs",
        "message",
        "msg",
        "name",
        "pathname",
        "process",
        "processName",
        "relativeCreated",
        "stack_info",
        "taskName",
        "thread",
        "threadName",
    }
)


class JsonLogFormatter(logging.Formatter):
    """Render log records as single-line JSON with zero PII."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.fromtimestamp(record.created, tz=UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        for key, value in record.__dict__.items():
            if key not in _STD_RECORD_ATTRS and not key.startswith("_"):
                payload[key] = value
        return json.dumps(payload, separators=(",", ":"), default=str)


def configure_logging(level: str = "INFO") -> None:
    """Configure structured JSON INFO logging for vedok.* without breaking pytest caplog."""
    logging.config.dictConfig(
        {
            "version": 1,
            "disable_existing_loggers": False,
            "formatters": {
                "vedok_json": {
                    "()": JsonLogFormatter,
                }
            },
            "handlers": {
                "vedok_stdout": {
                    "class": "logging.StreamHandler",
                    "formatter": "vedok_json",
                    "stream": "ext://sys.stdout",
                }
            },
            "loggers": {
                "vedok": {
                    "handlers": ["vedok_stdout"],
                    "level": level,
                    "propagate": True,
                }
            },
        }
    )


class AppMetrics:
    """Thread-safe in-process counters for operational visibility."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._requests_total = 0
        self._status_classes: dict[str, int] = {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}
        self._rate_limited_429 = 0
        self._sig_verify_fail = 0
        self._telemetry_dropped = 0

    def record_response(self, status_code: int) -> None:
        status_class = f"{status_code // 100}xx"
        with self._lock:
            self._requests_total += 1
            if status_class in self._status_classes:
                self._status_classes[status_class] += 1
            if status_code == 429:
                self._rate_limited_429 += 1

    def inc_sig_verify_fail(self, count: int = 1) -> None:
        with self._lock:
            self._sig_verify_fail += count

    def inc_telemetry_dropped(self, count: int = 1) -> None:
        with self._lock:
            self._telemetry_dropped += count

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {
                "requests_total": self._requests_total,
                "status_classes": dict(self._status_classes),
                "rate_limited_429": self._rate_limited_429,
                "sig_verify_fail": self._sig_verify_fail,
                "telemetry_dropped": self._telemetry_dropped,
            }
