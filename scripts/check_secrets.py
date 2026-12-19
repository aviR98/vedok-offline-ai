#!/usr/bin/env python3
"""Fast pre-commit secret guard when gitleaks is not installed locally.

Blocks staged files that match forbidden secret/artifact filenames or contain
private keys, cloud/CI tokens, or embedded Redis credentials. Never prints
matched secret contents.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

ALLOWED_ENV_NAMES = {".env.example"}
ALLOWED_ED25519_NAMES = {"ed25519_test_vector.json"}

FORBIDDEN_SUFFIXES = (
    ".pem",
    ".key",
    ".keystore",
    ".jks",
    ".p8",
    ".p12",
    ".mobileprovision",
    ".gguf",
    ".sqlite",
    ".sqlite3",
)

CONTENT_RULES: tuple[tuple[str, re.Pattern[bytes]], ...] = (
    (
        "private key header detected (redacted)",
        re.compile(rb"-----BEGIN\s+(?:[A-Z0-9]+\s+)*PRIVATE\s+KEY-----"),
    ),
    (
        "Ed25519 private seed/key assignment detected (redacted)",
        re.compile(
            rb"(?i)(?:MANIFEST_SIGNING_PRIVATE_KEY(?:_B64)?|ED25519_PRIVATE_KEY(?:_B64)?|ED25519_SEED)"
            rb"\s*[:=]\s*[\"']?[A-Za-z0-9+/=_-]{40,}[\"']?"
        ),
    ),
    (
        "EXPO_TOKEN secret detected (redacted)",
        re.compile(
            rb"(?i)\bEXPO_TOKEN\s*[:=]\s*[\"']?(?!<|\$\{|REPLACE|EXAMPLE|DUMMY|YOUR_)[A-Za-z0-9_-]{20,}"
        ),
    ),
    (
        "VERCEL_TOKEN secret detected (redacted)",
        re.compile(
            rb"(?i)\bVERCEL_TOKEN\s*[:=]\s*[\"']?(?!<|\$\{|REPLACE|EXAMPLE|DUMMY|YOUR_)[A-Za-z0-9_-]{20,}"
        ),
    ),
    (
        "REDIS_URL with embedded credentials detected (redacted)",
        re.compile(
            rb"(?i)\b(?:REDIS_URL|RATE_LIMIT_STORAGE_URI)\s*[:=]\s*[\"']?rediss?://[^:\s\"'<>]+:[^@\s\"'<>]+@"
        ),
    ),
    (
        "GitHub personal access token detected (redacted)",
        re.compile(rb"\bghp_[A-Za-z0-9]{36}\b"),
    ),
    (
        "AWS access key ID detected (redacted)",
        re.compile(rb"\bAKIA[0-9A-Z]{16}\b"),
    ),
)


def is_forbidden_filename(rel_path: str) -> str | None:
    """Return violation reason if rel_path matches a forbidden secret/artifact filename."""
    name = Path(rel_path).name
    lower_name = name.lower()

    if (lower_name == ".env" or lower_name.startswith(".env.")) and (
        lower_name not in ALLOWED_ENV_NAMES
    ):
        return f"forbidden env file ({name})"

    if lower_name.endswith(FORBIDDEN_SUFFIXES):
        return f"forbidden key/artifact file ({name})"

    if lower_name.startswith("ed25519_") and lower_name not in ALLOWED_ED25519_NAMES:
        return f"forbidden ed25519 key material ({name})"

    return None


def find_content_violations(content: bytes, *, rel_path: str = "") -> list[str]:
    """Return redacted descriptions of any secret patterns matched in content."""
    name = Path(rel_path).name.lower() if rel_path else ""
    hits: list[str] = []
    for reason, pattern in CONTENT_RULES:
        if name in ALLOWED_ENV_NAMES and reason.startswith("REDIS_URL"):
            # Allow documented placeholder URIs like rediss://:<token>@... in .env.example
            continue
        if pattern.search(content) is not None:
            hits.append(reason)
    return hits


def has_private_key_header(content: bytes) -> bool:
    """Return True if raw bytes contain a PEM/OpenSSH private key header."""
    return CONTENT_RULES[0][1].search(content) is not None


def _run_git(args: list[str]) -> bytes:
    proc = subprocess.run(
        ["git", *args],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    return proc.stdout


def get_staged_paths() -> list[str]:
    out = _run_git(["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"])
    return [entry.decode("utf-8", errors="surrogateescape") for entry in out.split(b"\0") if entry]


def get_tracked_paths() -> list[str]:
    out = _run_git(["ls-files", "-z"])
    return [entry.decode("utf-8", errors="surrogateescape") for entry in out.split(b"\0") if entry]


def read_staged_blob(rel_path: str) -> bytes:
    return _run_git(["show", f":{rel_path}"])


def scan_entries(entries: list[tuple[str, bytes]]) -> list[tuple[str, str]]:
    """Return list of (path, reason) violations without exposing file contents."""
    violations: list[tuple[str, str]] = []
    for rel_path, content in entries:
        name_reason = is_forbidden_filename(rel_path)
        if name_reason is not None:
            violations.append((rel_path, name_reason))
            continue
        for reason in find_content_violations(content, rel_path=rel_path):
            violations.append((rel_path, reason))
    return violations


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Block secrets from being committed.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--all",
        action="store_true",
        help="Scan all tracked files from the git index instead of only staged files.",
    )
    group.add_argument(
        "--files",
        nargs="+",
        metavar="PATH",
        help="Scan explicit file paths on disk instead of git staged files.",
    )
    args = parser.parse_args(argv)

    entries: list[tuple[str, bytes]] = []
    if args.files:
        for raw_path in args.files:
            path = Path(raw_path)
            if not path.is_file():
                continue
            entries.append((raw_path, path.read_bytes()))
    elif args.all:
        for rel_path in get_tracked_paths():
            entries.append((rel_path, read_staged_blob(rel_path)))
    else:
        for rel_path in get_staged_paths():
            entries.append((rel_path, read_staged_blob(rel_path)))

    violations = scan_entries(entries)
    if violations:
        print("SECRET SCAN FAILED — commit blocked:", file=sys.stderr)
        for rel_path, reason in violations:
            print(f"  - {rel_path}: {reason}", file=sys.stderr)
        return 1

    print(f"secret-scan: OK ({len(entries)} file(s) checked)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
