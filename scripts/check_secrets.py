#!/usr/bin/env python3
"""Fast pre-commit secret guard when gitleaks is not installed locally.

Blocks staged files that match forbidden secret filenames or contain private key
headers. Never prints matched secret contents.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

ALLOWED_ENV_NAMES = {".env.example"}
ALLOWED_ED25519_NAMES = {"ed25519_test_vector.json"}

FORBIDDEN_SUFFIXES = (".pem", ".key")
PRIVATE_KEY_HEADER_RE = re.compile(
    rb"-----BEGIN\s+(?:[A-Z0-9]+\s+)*PRIVATE\s+KEY-----"
)


def is_forbidden_filename(rel_path: str) -> str | None:
    """Return violation reason if rel_path matches a forbidden secret filename."""
    name = Path(rel_path).name
    lower_name = name.lower()

    if (lower_name == ".env" or lower_name.startswith(".env.")) and (
        lower_name not in ALLOWED_ENV_NAMES
    ):
        return f"forbidden env file ({name})"

    if lower_name.endswith(FORBIDDEN_SUFFIXES):
        return f"forbidden key/cert file ({name})"

    if lower_name.startswith("ed25519_") and lower_name not in ALLOWED_ED25519_NAMES:
        return f"forbidden ed25519 key material ({name})"

    return None


def has_private_key_header(content: bytes) -> bool:
    """Return True if raw bytes contain a PEM/OpenSSH private key header."""
    return PRIVATE_KEY_HEADER_RE.search(content) is not None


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
        if has_private_key_header(content):
            violations.append((rel_path, "private key header detected (redacted)"))
    return violations


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Block secrets from being committed.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--all",
        action="store_true",
        help="Scan all tracked files in the repository instead of staged files.",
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
            path = Path(rel_path)
            if path.is_file():
                entries.append((rel_path, path.read_bytes()))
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
