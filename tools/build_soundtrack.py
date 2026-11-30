#!/usr/bin/env python3
"""Build the Steam soundtrack-app package. Copy, never re-encode."""
from __future__ import annotations

import json
import struct
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
VERSION = "12_24"
SRC_MUSIC = ROOT / "live" / "assets" / "music"
KIT = ROOT / "steam" / "soundtrack"
ALBUM_JSON = KIT / "album.json"
CONTENT = KIT / "content"
ASSETS = KIT / "assets"
ZIP_PATH = ROOT / f"faithful-or-fickle-v{VERSION}-soundtrack-mp3.zip"

FONTS = [
    Path(r"C:\Windows\Fonts\impact.ttf"),
    Path(r"C:\Windows\Fonts\segoeuib.ttf"),
    Path(r"C:\Windows\Fonts\arialbd.ttf"),
]


def font(size: int) -> ImageFont.ImageFont:
    for p in FONTS:
        if p.is_file():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def load_album() -> dict:
    return json.loads(ALBUM_JSON.read_text(encoding="utf-8"))


def safe_filename(title: str) -> str:
    bad = '<>:"/\\|?*'
    out = "".join("_" if c in bad else c for c in title).strip()
    return out.rstrip(". ")


def synchsafe(n: int) -> bytes:
    return bytes([(n >> 21) & 0x7F, (n >> 14) & 0x7F, (n >> 7) & 0x7F, n & 0x7F])


def strip_id3(data: bytes) -> bytes:
    if len(data) >= 10 and data[:3] == b"ID3":
        size = (
            ((data[6] & 0x7F) << 21)
            | ((data[7] & 0x7F) << 14)
            | ((data[8] & 0x7F) << 7)
            | (data[9] & 0x7F)
        )
        data = data[10 + size :]
    if len(data) >= 128 and data[-128:-125] == b"TAG":
        data = data[:-128]
    return data


def utf16_payload(text: str) -> bytes:
    return b"\x01\xff\xfe" + text.encode("utf-16-le") + b"\x00\x00"


def id3_frame(fid: bytes, payload: bytes) -> bytes:
    return fid + struct.pack(">I", len(payload)) + b"\x00\x00" + payload


def id3_text(fid: bytes, text: str) -> bytes:
    return id3_frame(fid, utf16_payload(text))


def id3_apic(jpeg: bytes) -> bytes:
    payload = b"\x00image/jpeg\x00\x03\x00" + jpeg
    return id3_frame(b"APIC", payload)


def wrap_id3(frames: bytes) -> bytes:
    return b"ID3\x03\x00\x00" + synchsafe(len(frames)) + frames


def mp3_duration_sec(data: bytes) -> float:
    i = 0
    n = len(data)
    while i < n - 4:
        if data[i] == 0xFF and (data[i + 1] & 0xE0) == 0xE0:
            b1, b2 = data[i + 1], data[i + 2]
            ver = (b1 >> 3) & 0x03
            layer = (b1 >> 1) & 0x03
            br_idx = (b2 >> 4) & 0x0F
            sr_idx = (b2 >> 2) & 0x03
            if ver == 3 and layer == 1 and br_idx and sr_idx != 3:
                bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
                kbps = bitrates[br_idx]
                if kbps:
                    return round((n * 8) / (kbps * 1000), 1)
            i += 1
            continue
        i += 1
    return 0.0


def fmt_time(sec: float) -> str:
    if sec <= 0:
        return "—"
    m = int(sec) // 60
    s = int(sec) % 60
    return f"{m}:{s:02d}"


def make_cover_jpeg() -> bytes:
    src = ASSETS / "album_cover.jpg"
    if not src.is_file():
        src = ASSETS / "sleeve_art.jpg"
    if not src.is_file():
        raise SystemExit("run python tools/steam_capsules.py first (album cover)")
    im = Image.open(src).convert("RGB")
    side = min(im.size)
    left = (im.width - side) // 2
    top = (im.height - side) // 2
    im = im.crop((left, top, left + side, top + side)).resize((1400, 1400), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(im)
    f = font(42)
    t1 = "FAITHFUL OR FICKLE"
    t2 = "ORIGINAL SOUNDTRACK"
    bb = d.textbbox((0, 0), t1, font=f)
    x = (1400 - (bb[2] - bb[0])) // 2
    d.text((x + 2, 1202), t1, font=f, fill="#06080c")
    d.text((x, 1200), t1, font=f, fill="#2ad4ff")
    f2 = font(28)
    bb2 = d.textbbox((0, 0), t2, font=f2)
    x2 = (1400 - (bb2[2] - bb2[0])) // 2
    d.text((x2, 1264), t2, font=f2, fill="#ffaa00")
    from io import BytesIO
    buf = BytesIO()
    im.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def main() -> None:
    album = load_album()
    CONTENT.mkdir(parents=True, exist_ok=True)
    cover_jpeg = make_cover_jpeg()
    (CONTENT / "cover.jpg").write_bytes(cover_jpeg)
    liner = (KIT / "LINER_NOTES.txt").read_text(encoding="utf-8")
    (CONTENT / "LINER_NOTES.txt").write_text(liner, encoding="utf-8")

    lines = ["# Tracklist — Faithful or Fickle OST", "", "| # | Title | Serial | Time |", "|---|---|---|---|"]
    ntracks = len(album["tracks"])
    pad = 2 if ntracks >= 10 else 1

    for tr in album["tracks"]:
        src = SRC_MUSIC / tr["src"]
        if not src.is_file():
            raise SystemExit(f"missing {src}")
        raw = strip_id3(src.read_bytes())
        dur = mp3_duration_sec(raw)
        frames = b"".join([
            id3_text(b"TIT2", tr["title"]),
            id3_text(b"TPE1", album["artist"]),
            id3_text(b"TALB", album["album"]),
            id3_text(b"TRCK", f"{tr['n']}/{ntracks}"),
            id3_text(b"TYER", str(album["year"])),
            id3_apic(cover_jpeg),
        ])
        tagged = wrap_id3(frames) + raw
        fname = f"{tr['n']:0{pad}d} - {safe_filename(tr['title'])}.mp3"
        (CONTENT / fname).write_bytes(tagged)
        lines.append(f"| {tr['n']:02d} | {tr['title']} | #{tr['serial']:04d} | {fmt_time(dur)} |")

    (KIT / "TRACKLIST.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    if ZIP_PATH.exists():
        raise SystemExit(f"KEEP-FOREVER: {ZIP_PATH.name} already exists")
    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(CONTENT.iterdir()):
            z.write(p, p.name)
    print(f"wrote {ZIP_PATH.name} ({ntracks} tracks)")


if __name__ == "__main__":
    main()
