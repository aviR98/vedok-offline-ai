"""Deterministic read-only SQLite + FTS5 builder for Vedok Life Packs."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sqlite3
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.config import DATA_DIR
from app.schemas.manifest import ManifestPayload
from app.schemas.packs import PacksPayload
from app.signing import (
    assert_no_floats,
    assert_no_placeholder_hashes,
    load_signing_key_from_pem,
    load_signing_key_from_seed_b64,
    sign_payload,
    validate_key_id,
)

GITHUB_RELEASE_BASE = "https://github.com/aviR98/vedok-offline-ai/releases/download"
ALLOWED_LICENSES = frozenset({"CC-BY-SA-4.0", "CC-BY-4.0", "MIT", "CC0-1.0", "Apache-2.0"})
DEFAULT_RELEASE_TAG = "packs-v2026.12.1"
DEFAULT_PACKS_VERSION = "2026.12.1"
DEFAULT_ISSUED_AT = "2026-12-19T00:00:00Z"
DEFAULT_EXPIRES_AT = "2027-12-31T00:00:00Z"


@dataclass(frozen=True)
class PackRecord:
    """Single deterministic reference row inside a Life Pack SQLite database."""

    entry_id: int
    slug: str
    title: str
    category: str
    body: str
    tags: str


@dataclass(frozen=True)
class PackSpec:
    """Build specification and license metadata for one offline Life Pack."""

    id: str
    title: str
    summary: str
    category: str
    recommended_model_id: str
    platforms: tuple[str, ...]
    license: str
    records: tuple[PackRecord, ...]


PACK_SPECS: tuple[PackSpec, ...] = (
    PackSpec(
        id="first-aid-emergency",
        title="First Aid & Emergency",
        summary=(
            "Offline read-only reference for CPR, bleeding control, burns, choking, "
            "triage basics, and disaster readiness."
        ),
        category="emergency",
        recommended_model_id="qwen2.5-1.5b-instruct-q4_k_m",
        platforms=("ios", "android"),
        license="CC-BY-SA-4.0",
        records=(
            PackRecord(
                entry_id=1,
                slug="adult-cpr-basics",
                title="Adult CPR Basics",
                category="cardiac",
                body=(
                    "Call emergency services first. Push hard and fast in the center of the chest "
                    "at 100-120 compressions/min, roughly 5-6 cm deep, allowing full recoil. "
                    "Use an AED immediately when available."
                ),
                tags="cpr cardiac arrest chest compressions aed emergency",
            ),
            PackRecord(
                entry_id=2,
                slug="severe-bleeding-control",
                title="Severe Bleeding Control",
                category="trauma",
                body=(
                    "Apply firm, continuous direct pressure with a clean cloth or gauze. Do not "
                    "remove soaked dressings; add layers on top. For life-threatening limb "
                    "bleeding not controlled by pressure, apply a tourniquet proximal to the wound."
                ),
                tags="bleeding wound pressure tourniquet trauma first aid",
            ),
            PackRecord(
                entry_id=3,
                slug="thermal-burn-care",
                title="Thermal Burn First Aid",
                category="burns",
                body=(
                    "Cool minor burns with cool running water for 20 minutes; avoid ice, butter, "
                    "or toothpaste. Remove rings or tight clothing near the burn before swelling "
                    "starts, and cover loosely with a sterile non-stick dressing."
                ),
                tags="burn scald water dressing skin emergency",
            ),
            PackRecord(
                entry_id=4,
                slug="choking-response",
                title="Choking Response (Conscious Adult)",
                category="airway",
                body=(
                    "Encourage forceful coughing if the person can speak or cough. If unable to "
                    "breathe or speak, alternate 5 firm back blows between the shoulder blades "
                    "with 5 abdominal thrusts until cleared or unresponsive."
                ),
                tags="choking airway back blows abdominal thrusts heimlich",
            ),
        ),
    ),
    PackSpec(
        id="student-formulas",
        title="Student Formulas",
        summary=(
            "Offline read-only formula sheets and worked quick references for algebra, "
            "calculus, physics, chemistry, and statistics."
        ),
        category="education",
        recommended_model_id="qwen2.5-1.5b-instruct-q4_k_m",
        platforms=("ios", "android"),
        license="CC-BY-4.0",
        records=(
            PackRecord(
                entry_id=1,
                slug="quadratic-formula",
                title="Quadratic Formula & Discriminant",
                category="algebra",
                body=(
                    "For ax^2 + bx + c = 0 (a != 0): x = (-b +/- sqrt(b^2 - 4ac)) / (2a). "
                    "Discriminant D = b^2 - 4ac gives two real roots (D > 0), one repeated real "
                    "root (D = 0), or complex conjugates (D < 0)."
                ),
                tags="algebra quadratic discriminant roots polynomial",
            ),
            PackRecord(
                entry_id=2,
                slug="derivatives-cheatsheet",
                title="Core Calculus Derivatives",
                category="calculus",
                body=(
                    "d/dx(x^n) = n*x^(n-1); d/dx(e^x) = e^x; d/dx(ln x) = 1/x; "
                    "d/dx(sin x) = cos x; d/dx(cos x) = -sin x. Product rule: (fg)' = f'g + fg'. "
                    "Chain rule: (f(g(x)))' = f'(g(x)) * g'(x)."
                ),
                tags="calculus derivative product rule chain rule trig",
            ),
            PackRecord(
                entry_id=3,
                slug="kinematics-equations",
                title="Constant-Acceleration Kinematics",
                category="physics",
                body=(
                    "v = v0 + a*t; s = v0*t + 0.5*a*t^2; v^2 = v0^2 + 2*a*s; "
                    "Newton's second law: F = m*a; kinetic energy: K = 0.5*m*v^2."
                ),
                tags="physics kinematics velocity acceleration energy newton",
            ),
            PackRecord(
                entry_id=4,
                slug="ideal-gas-statistics",
                title="Ideal Gas Law & Sample Variance",
                category="chemistry-stats",
                body=(
                    "Ideal gas law: PV = nRT with R = 8.314 J/(mol*K). "
                    "Sample mean x_bar = sum(x_i)/n; "
                    "sample variance s^2 = sum((x_i - x_bar)^2)/(n-1)."
                ),
                tags="chemistry ideal gas law statistics mean variance",
            ),
        ),
    ),
    PackSpec(
        id="offline-basics",
        title="Offline Basics",
        summary=(
            "Everyday practical checklists covering water purification, home repair, "
            "travel phrasebooks, and offline troubleshooting."
        ),
        category="productivity",
        recommended_model_id="llama-3.2-1b-instruct-q4_k_m",
        platforms=("ios", "android"),
        license="MIT",
        records=(
            PackRecord(
                entry_id=1,
                slug="water-boiling-checklist",
                title="Safe Water Boiling Checklist",
                category="water",
                body=(
                    "Filter cloudy water through clean cloth first. Bring clear water to a "
                    "rolling boil for at least 1 minute (3 minutes above 2,000 m elevation). "
                    "Let cool covered before storing in a sanitized container."
                ),
                tags="water purification boil filter emergency storage",
            ),
            PackRecord(
                entry_id=2,
                slug="power-outage-checklist",
                title="Power Outage Readiness Checklist",
                category="home",
                body=(
                    "Keep fridge/freezer closed to retain cold. Unplug sensitive electronics to "
                    "avoid surge damage. Use flashlights instead of candles, and never run fuel "
                    "generators indoors or in enclosed garages."
                ),
                tags="power outage generator surge carbon monoxide checklist",
            ),
            PackRecord(
                entry_id=3,
                slug="offline-phone-battery",
                title="Conserving Phone Battery Offline",
                category="devices",
                body=(
                    "Enable airplane mode when cell signal is absent to stop radio hunting. "
                    "Lower screen brightness, disable background refresh, keep local models "
                    "at shorter context lengths, and insulate the phone against cold."
                ),
                tags="battery offline airplane mode power saving phone",
            ),
            PackRecord(
                entry_id=4,
                slug="emergency-phrases-basics",
                title="Key Emergency Questions (Checklist)",
                category="travel",
                body=(
                    "Confirm location landmarks, nearest clinic or pharmacy, clean drinking water "
                    "source, shelter hours, and local emergency telephone number on arrival before "
                    "losing cellular connectivity."
                ),
                tags="travel clinic water shelter emergency offline phrases",
            ),
        ),
    ),
)


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65_536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_pack_sqlite(spec: PackSpec, out_path: Path, *, packs_version: str) -> tuple[str, int]:
    """Build one byte-reproducible SQLite + FTS5 archive and return (sha256, size_bytes)."""
    if spec.license not in ALLOWED_LICENSES:
        raise ValueError(f"Disallowed pack license {spec.license!r} for {spec.id!r}.")
    if not spec.records:
        raise ValueError(f"Pack {spec.id!r} must contain at least one record.")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=out_path.parent, suffix=".sqlite.tmp", delete=False
    ) as tmp:
        tmp_path = Path(tmp.name)

    try:
        conn = sqlite3.connect(tmp_path)
        try:
            conn.execute("PRAGMA page_size = 4096")
            conn.execute("PRAGMA journal_mode = DELETE")
            conn.execute("PRAGMA synchronous = FULL")
            conn.execute("PRAGMA user_version = 1")
            conn.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            conn.execute(
                """
                CREATE TABLE entries (
                    id INTEGER PRIMARY KEY,
                    slug TEXT NOT NULL UNIQUE,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL,
                    body TEXT NOT NULL,
                    tags TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE VIRTUAL TABLE entries_fts USING fts5(
                    title,
                    body,
                    tags,
                    content='entries',
                    content_rowid='id',
                    tokenize='porter unicode61'
                )
                """
            )
            meta_rows = sorted(
                [
                    ("license", spec.license),
                    ("pack_id", spec.id),
                    ("packs_version", packs_version),
                    ("read_only", "1"),
                    ("schema_version", "1"),
                    ("title", spec.title),
                ]
            )
            conn.executemany("INSERT INTO meta(key, value) VALUES (?, ?)", meta_rows)
            ordered_records = sorted(spec.records, key=lambda r: r.entry_id)
            conn.executemany(
                "INSERT INTO entries(id, slug, title, category, body, tags) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (r.entry_id, r.slug, r.title, r.category, r.body, r.tags)
                    for r in ordered_records
                ],
            )
            conn.execute("INSERT INTO entries_fts(entries_fts) VALUES('rebuild')")
            conn.execute("INSERT INTO entries_fts(entries_fts) VALUES('optimize')")
            conn.commit()
            conn.execute("VACUUM")
        finally:
            conn.close()
        os.replace(tmp_path, out_path)
    except Exception:
        tmp_path.unlink(missing_ok=True)
        raise

    return _sha256_file(out_path), out_path.stat().st_size


def build_all_packs(
    out_dir: Path,
    *,
    release_tag: str = DEFAULT_RELEASE_TAG,
    packs_version: str = DEFAULT_PACKS_VERSION,
    issued_at: str = DEFAULT_ISSUED_AT,
    expires_at: str = DEFAULT_EXPIRES_AT,
    model_manifest_path: Path | None = None,
) -> dict[str, Any]:
    """Build all Life Pack SQLite archives and return a validated PacksPayload dict."""
    known_model_ids: set[str] | None = None
    if model_manifest_path is not None and model_manifest_path.is_file():
        manifest_raw = json.loads(model_manifest_path.read_text(encoding="utf-8"))
        manifest_body = manifest_raw.get("payload", manifest_raw)
        known_model_ids = {m.id for m in ManifestPayload.model_validate(manifest_body).models}

    pack_entries: list[dict[str, Any]] = []
    for spec in PACK_SPECS:
        if known_model_ids is not None and spec.recommended_model_id not in known_model_ids:
            raise ValueError(
                f"Pack {spec.id!r} references unknown recommended_model_id "
                f"{spec.recommended_model_id!r}."
            )
        sqlite_path = out_dir / f"{spec.id}.sqlite"
        sha256, size_bytes = build_pack_sqlite(spec, sqlite_path, packs_version=packs_version)
        pack_entries.append(
            {
                "id": spec.id,
                "title": spec.title,
                "summary": spec.summary,
                "category": spec.category,
                "recommended_model_id": spec.recommended_model_id,
                "size_bytes": size_bytes,
                "sha256": sha256,
                "download_url": f"{GITHUB_RELEASE_BASE}/{release_tag}/{spec.id}.sqlite",
                "platforms": list(spec.platforms),
                "license": spec.license,
            }
        )

    payload: dict[str, Any] = {
        "packs_version": packs_version,
        "issued_at": issued_at,
        "expires_at": expires_at,
        "packs": pack_entries,
    }
    PacksPayload.model_validate(payload)
    assert_no_floats(payload)
    assert_no_placeholder_hashes(payload)
    return payload


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Build deterministic Vedok Life Pack SQLite archives"
    )
    parser.add_argument(
        "--out-dir",
        default="build/packs",
        help="Output directory for built .sqlite packs (default: build/packs)",
    )
    parser.add_argument("--release-tag", default=DEFAULT_RELEASE_TAG, help="GitHub Release tag")
    parser.add_argument(
        "--packs-version", default=DEFAULT_PACKS_VERSION, help="Packs version string"
    )
    parser.add_argument("--issued-at", default=DEFAULT_ISSUED_AT, help="ISO-8601 UTC issued_at")
    parser.add_argument("--expires-at", default=DEFAULT_EXPIRES_AT, help="ISO-8601 UTC expires_at")
    parser.add_argument(
        "--model-manifest",
        default=str(DATA_DIR / "manifest.payload.json"),
        help="Manifest path to validate recommended_model_id references",
    )
    parser.add_argument("--payload-out", help="Optional path to write generated packs payload JSON")
    parser.add_argument(
        "--sign-out",
        help="Optional signed packs.json output (requires --key/--key-id or seed env)",
    )
    parser.add_argument("--key", help="Path to Ed25519 PKCS#8 PEM signing key")
    parser.add_argument("--key-id", help="Signing key_id")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    out_dir = Path(args.out_dir)
    manifest_path = Path(args.model_manifest) if args.model_manifest else None
    payload = build_all_packs(
        out_dir,
        release_tag=args.release_tag,
        packs_version=args.packs_version,
        issued_at=args.issued_at,
        expires_at=args.expires_at,
        model_manifest_path=manifest_path,
    )

    if args.sign_out:
        if not args.key_id:
            print("--key-id is required when using --sign-out.", file=sys.stderr)
            return 2
        validate_key_id(args.key_id)
        if args.key:
            signing_key = load_signing_key_from_pem(Path(args.key))
        else:
            seed_b64 = os.environ.get("VEDOK_MANIFEST_SIGNING_SEED_B64", "").strip()
            if not seed_b64:
                print(
                    "Provide --key or VEDOK_MANIFEST_SIGNING_SEED_B64 with --sign-out.",
                    file=sys.stderr,
                )
                return 2
            signing_key = load_signing_key_from_seed_b64(seed_b64)
        envelope = sign_payload(payload, signing_key, key_id=args.key_id)
        sign_out_path = Path(args.sign_out)
        sign_out_path.parent.mkdir(parents=True, exist_ok=True)
        sign_out_path.write_text(json.dumps(envelope, indent=2) + "\n", encoding="utf-8")

    if args.payload_out:
        payload_out_path = Path(args.payload_out)
        payload_out_path.parent.mkdir(parents=True, exist_ok=True)
        payload_out_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    elif not args.sign_out:
        print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
