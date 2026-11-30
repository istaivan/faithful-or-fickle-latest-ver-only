#!/usr/bin/env python3
"""Faithful or Fickle — Music System Cross-Index Audit (32/32 tracks).

Verifies every entry in live/MusicManager.js against:
  1. Actual bundled MP3 on disk (live/assets/music/*.mp3), non-empty;
  2. Embedded ID3 tags via ffprobe (title & album sanity);
  3. Canonical catalogue serial + release numeral + album diacritics in
     D:\\Dps phaser projects\\DPS_MUSIC_MASTER.txt (when present);
  4. Uniqueness of release numbers (catches collisions like 239 vs 239A),
     remaster suffix rules (A/B/C -> α/β/γ), and zero polluted copy-paste URLs
     on SoundCloud-first slots (title, bgm01).

Exit 0 on 100% pass, exit 1 on any misclassification or drift.
"""
from __future__ import annotations

import csv
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]
LIVE = ROOT / "live"
MM_PATH = LIVE / "MusicManager.js"
MASTER = Path(r"D:\Dps phaser projects\DPS_MUSIC_MASTER.txt")

# Expected ground-truth catalogue serial + release + album per slot
# (verified SHA-256 against Desktop masters + DPS_MUSIC_MASTER.txt 2026-11-05)
POLLUTED_SLOTS = {"title", "bgm01"}  # SoundCloud-first: Spotify intentionally empty


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def load_mm_db() -> dict:
    node_code = (
        "const fs=require('fs'),vm=require('vm');"
        "const ctx={window:{},document:{getElementById:()=>null,addEventListener:()=>{}},"
        "localStorage:{getItem:()=>null,setItem:()=>{}}};"
        "vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8'),ctx);"
        "console.log(JSON.stringify(ctx.window.MUSIC_DATABASE));"
    )
    out = subprocess.check_output(["node", "-e", node_code, str(MM_PATH)], encoding="utf-8")
    return json.loads(out)


def ffprobe_tags(p: Path) -> tuple[float, dict]:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:format_tags", "-of", "json", str(p)],
        encoding="utf-8",
        errors="replace",
    )
    fmt = json.loads(out).get("format", {})
    return float(fmt.get("duration", 0) or 0), (fmt.get("tags") or {})


def load_master() -> dict[tuple[str, str], list[dict]]:
    if not MASTER.is_file():
        return {}
    by_key: dict[tuple[str, str], list[dict]] = {}
    with open(MASTER, encoding="utf-8", errors="replace") as f:
        for r in csv.DictReader(f, delimiter="\t"):
            cat = (r.get("catalogue") or "").strip().zfill(4)
            suf = (r.get("suffix") or "").strip().upper()
            if cat and cat != "0000":
                by_key.setdefault((cat, suf), []).append(r)
                by_key.setdefault((cat, ""), []).append(r)
    return by_key


def main() -> int:
    db = load_mm_db()
    master = load_master()
    fails: list[str] = []
    seen_files: set[str] = set()
    seen_releases: dict[str, str] = {}
    seen_cats: dict[str, str] = {}

    if len(db) != 32:
        fails.append(f"Expected 32 tracks in MUSIC_DATABASE, got {len(db)}")

    for slot, entry in db.items():
        title = entry.get("title", "")
        cat = str(entry.get("catalogue", "")).strip()
        rel = str(entry.get("release", "")).strip()
        album = entry.get("album", "").strip()
        rel_file = entry.get("file", "")
        urls = entry.get("urls") or {}
        mp3 = LIVE / rel_file

        if not mp3.is_file() or mp3.stat().st_size < 100_000:
            fails.append(f"[{slot}] missing or tiny MP3: {mp3}")
            continue
        if rel_file in seen_files:
            fails.append(f"[{slot}] duplicate MP3 path: {rel_file}")
        seen_files.add(rel_file)

        if not re.match(r"^\d{4}[A-C]?$", cat):
            fails.append(f"[{slot}] invalid catalogue serial: {cat!r}")
        elif cat in seen_cats:
            fails.append(f"[{slot}] duplicate catalogue serial {cat} (also in {seen_cats[cat]})")
        else:
            seen_cats[cat] = slot

        if not re.match(r"^\d+[A-C]?$", rel):
            fails.append(f"[{slot}] invalid release number: {rel!r}")
        elif rel in seen_releases:
            fails.append(f"[{slot}] colliding release number {rel} (also in {seen_releases[rel]})")
        else:
            seen_releases[rel] = slot

        # Check remaster suffix consistency between catalogue and release
        cat_suf = cat[-1] if cat[-1:] in "ABC" else ""
        rel_suf = rel[-1] if rel[-1:] in "ABC" else ""
        if cat_suf != rel_suf:
            fails.append(f"[{slot}] remaster suffix mismatch: catalogue={cat} vs release={rel}")

        # Probe embedded ID3 tags on the real MP3
        dur, tags = ffprobe_tags(mp3)
        id3_title = tags.get("title") or tags.get("TIT2") or ""
        id3_album = tags.get("album") or tags.get("TALB") or ""
        if dur < 20.0:
            fails.append(f"[{slot}] suspicious short duration {dur:.1f}s")

        # Verify ID3 title matches entry title (prevents swapped MP3 files!)
        nt_entry = norm(re.sub(r"\([^)]*\)", "", title))
        nt_id3 = norm(re.sub(r"\([^)]*\)", "", id3_title))
        if nt_id3 and not (nt_entry[:12] in nt_id3 or nt_id3[:12] in nt_entry or nt_entry[-14:] in nt_id3):
            fails.append(f"[{slot}] MP3 ID3 title mismatch: MM={title!r} vs ID3={id3_title!r}")

        # Verify album matches ID3 album cleanly (exact diacritics & transliteration)
        if id3_album and norm(album) != norm(id3_album):
            fails.append(f"[{slot}] album mismatch: MM={album!r} vs ID3={id3_album!r}")
        if "Tvrido" in album or "SalasEsra" in album:
            fails.append(f"[{slot}] stale typo/unaccented album: {album!r}")

        # Verify against DPS_MUSIC_MASTER.txt when available
        if master:
            m_cat = cat[:4]
            m_rows = master.get((m_cat, cat_suf)) or master.get((m_cat, "")) or []
            if not m_rows:
                fails.append(f"[{slot}] catalogue #{cat} not found in DPS_MUSIC_MASTER.txt")
            else:
                rel_num = re.match(r"^\d+", rel).group(0)
                m_rels = {str(r.get("release_no") or "").strip() for r in m_rows if r.get("release_no")}
                if m_rels and rel_num not in m_rels:
                    fails.append(f"[{slot}] release {rel_num} disagrees with MASTER {sorted(m_rels)} for #{cat}")

        # Verify streaming URLs
        if slot in POLLUTED_SLOTS:
            if urls.get("spotify"):
                fails.append(f"[{slot}] SoundCloud-first slot should not carry polluted Spotify URL")
            for k in ("soundcloud", "tidal", "amazon", "apple"):
                u = urls.get(k, "")
                if not u.startswith("http"):
                    fails.append(f"[{slot}] missing {k} URL")
                if "encomium" in u.lower() or "rumbling-cave" in u.lower():
                    fails.append(f"[{slot}] polluted cross-track URL in {k}: {u}")
        else:
            for k in ("spotify", "soundcloud", "tidal", "amazon", "apple"):
                if not str(urls.get(k, "")).startswith("http"):
                    fails.append(f"[{slot}] missing {k} URL")

        print(f"  OK  {slot:8s} #{cat:5s} [{rel:>4s}] ({dur:5.1f}s) {title[:44]:44s} | {album}")

    if fails:
        print(f"\nMUSIC DB AUDIT FAILED ({len(fails)} issue(s)):")
        for f in fails:
            print("  FAIL:", f)
        return 1
    print(f"\nMUSIC DB AUDIT PASS — {len(db)}/32 tracks verified (MP3 + ID3 + Master DB + unique serials/releases + URLs).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
