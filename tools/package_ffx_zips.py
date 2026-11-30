#!/usr/bin/env python3
"""Package Faithful or Fickle release zips (KEEP-FOREVER, dynamic VERSION).

Outputs beside prior shipped zips (never overwrites without --force):
  1. faithful-or-fickle-v<U>-itch.zip         — playable web build (live/ minus dev tools)
  2. faithful-or-fickle-v<U>_FULL.zip         — playable web + tools + UE5 C++ source + BATCH_NOTEs + VERSION/ROADMAP
  3. faithful-or-fickle-v<U>_ARCHIVE_FULL.zip — complete archive (includes live/tools & UE5 receipts)

Usage:
  python tools/package_ffx_zips.py [--force]
"""
from __future__ import annotations

import hashlib
import re
import sys
import zipfile
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]
LIVE = ROOT / "live"
VERSION_TXT = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
U_VER = VERSION_TXT.replace(".", "_")

ITCH_ZIP = ROOT / f"faithful-or-fickle-v{U_VER}-itch.zip"
FULL_ZIP = ROOT / f"faithful-or-fickle-v{U_VER}_FULL.zip"
ARCH_ZIP = ROOT / f"faithful-or-fickle-v{U_VER}_ARCHIVE_FULL.zip"

SKIP_DIRS = {
    "__pycache__", ".git", "node_modules", "Intermediate", "Saved",
    "DerivedDataCache", "__rosebud", ".vs", "_out", "promo", "dist-desktop",
}
SKIP_EXTS = {".pyc", ".pyo", ".tmp", ".log", ".pdb"}


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_version_sync() -> None:
    expected = f"v{VERSION_TXT}"
    for rel in ("live/main.js", "live/ffx-core.js"):
        txt = (ROOT / rel).read_text(encoding="utf-8")
        m = re.search(r"const GAME_VERSION\s*=\s*'([^']+)'", txt)
        got = m.group(1) if m else "<missing>"
        if got != expected:
            raise SystemExit(f"VERSION DRIFT: {rel} has {got!r}, expected {expected!r}")
    idx = (LIVE / "index.html").read_text(encoding="utf-8")
    if expected not in idx:
        raise SystemExit(f"VERSION DRIFT: live/index.html missing {expected!r}")
    if "rosebud-exported-splash" in idx:
        raise SystemExit("SANITY FAIL: stale rosebud-exported-splash found in live/index.html")
    print(f"  version sync OK: {expected} (VERSION, main.js, ffx-core.js, index.html)")


def iter_files(base: Path, *, skip_live_tools: bool = False, skip_ue5_bins: bool = True):
    for p in sorted(base.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        parts = set(rel.parts)
        if parts & SKIP_DIRS:
            continue
        if p.suffix.lower() in SKIP_EXTS:
            continue
        if skip_live_tools and len(rel.parts) >= 2 and rel.parts[0] == "live" and rel.parts[1] == "tools":
            continue
        if skip_ue5_bins and len(rel.parts) >= 2 and rel.parts[0] == "ue5" and rel.parts[1] == "Binaries":
            continue
        yield p, rel.as_posix()


def write_zip(dest: Path, items: list[tuple[Path, str]], force: bool) -> None:
    if dest.exists() and not force:
        raise SystemExit(f"KEEP-FOREVER: {dest.name} already exists (pass --force to overwrite)")
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        seen = set()
        for src, arc in items:
            if arc in seen:
                continue
            seen.add(arc)
            z.write(src, arc)
    mb = dest.stat().st_size / (1024 * 1024)
    print(f"  wrote {dest.name:48s} {len(seen):4d} entries  {mb:6.2f} MB  sha256={sha256_file(dest)[:16]}")


def main() -> int:
    force = "--force" in sys.argv
    existing = sorted(ROOT.glob("faithful-or-fickle-v*.zip"))
    print(f"=== Package Faithful or Fickle v{VERSION_TXT} (KEEP-FOREVER) ===")
    if existing:
        print("  prior builds on disk:")
        for z in existing:
            print(f"    {z.name} ({z.stat().st_size / (1024 * 1024):.1f} MB)")

    verify_version_sync()

    # 1. Itch playable zip (root = contents of live/ minus live/tools and main.js monolith)
    itch_items: list[tuple[Path, str]] = []
    for p, rel_posix in iter_files(LIVE, skip_live_tools=True):
        arc = p.relative_to(LIVE).as_posix()
        if arc == "main.js":
            continue  # split ffx-*.js parts are the browser runtime; main.js ships in FULL/ARCHIVE
        itch_items.append((p, arc))
    write_zip(ITCH_ZIP, itch_items, force)

    # 2. FULL zip (live/ + tools/ + ue5/ source + root docs/VERSION/BATCH_NOTEs)
    full_items: list[tuple[Path, str]] = []
    for folder in (LIVE, ROOT / "tools", ROOT / "ue5"):
        if folder.is_dir():
            full_items.extend(iter_files(folder, skip_live_tools=False, skip_ue5_bins=True))
    for doc in sorted(ROOT.glob("*.md")) + [ROOT / "VERSION"]:
        if doc.is_file():
            full_items.append((doc, doc.name))
    write_zip(FULL_ZIP, full_items, force)

    # 3. ARCHIVE_FULL zip (FULL + ue5/Binaries L3 DLL & BUILD_RECEIPT_L3.txt)
    arch_items = list(full_items)
    if (ROOT / "ue5").is_dir():
        arch_items.extend(iter_files(ROOT / "ue5", skip_live_tools=False, skip_ue5_bins=False))
    write_zip(ARCH_ZIP, arch_items, force)

    print("PACKAGING OK.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
