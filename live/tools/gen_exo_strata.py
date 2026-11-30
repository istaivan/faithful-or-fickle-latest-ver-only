#!/usr/bin/env python3
"""Layer-strata sprite sheets for the octupled exotic realms.

  - exo-deep-strata.png : 6 GEOLOGIC band tiles (sediment layers, mineral specks, veins, cracks) for the sub-deep.
  - exo-sky-strata.png  : 6 ESOTERIC band tiles (deep-space gradient, nebula wisps, stars, a faint astrological
                          glyph watermark) for the upper exo.

Each tile is 256x280 and horizontally tileable enough for dark backdrop use; the engine selects a tile per strata
depth and tiles it across the band width (governor-gated when drawn, so the primary art stays dominant).
"""
import os, random
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fx')
os.makedirs(OUT, exist_ok=True)
TW, TH, N = 256, 280, 6


def save(img, name):
    img.save(os.path.join(OUT, name), 'PNG', optimize=True)


# ---------------- GEOLOGIC strata (lower exo): earthy layered rock, deepening palette ----------------
geo_pals = [
    [(46, 32, 22), (30, 20, 14)],   # dirt
    [(52, 32, 22), (32, 22, 16)],   # clay / roots
    [(36, 36, 30), (22, 24, 22)],   # river-stone
    [(26, 28, 36), (15, 17, 24)],   # slate
    [(30, 20, 38), (16, 13, 22)],   # amethyst basalt
    [(22, 16, 26), (9, 8, 13)],     # obsidian
]
deep = Image.new('RGBA', (TW * N, TH), (0, 0, 0, 0))
dd = ImageDraw.Draw(deep)
for ti, (top, bot) in enumerate(geo_pals):
    random.seed(700 + ti)
    ox = ti * TW
    mid = tuple((top[k] + bot[k]) // 2 for k in range(3))
    for y in range(TH):                                  # vertical gradient
        f = y / TH
        c = tuple(int(top[k] * (1 - f) + bot[k] * f) for k in range(3))
        dd.line([(ox, y), (ox + TW, y)], fill=c + (255,))
    yv = 0                                               # horizontal sediment lines
    while yv < TH:
        yv += random.randint(10, 26)
        shade = random.randint(-14, 12)
        col = tuple(max(0, min(255, mid[k] + shade)) for k in range(3))
        dd.line([(ox, yv), (ox + TW, yv + random.randint(-3, 3))], fill=col + (185,), width=random.randint(1, 2))
    for _ in range(90):                                  # mineral specks
        x = ox + random.randint(0, TW - 1); y = random.randint(0, TH - 1); b = random.randint(40, 120)
        dd.point((x, y), fill=(min(255, mid[0] + b), min(255, mid[1] + b), min(255, mid[2] + b), 150))
    for _ in range(4):                                   # jagged cracks
        x = ox + random.randint(10, TW - 10); y = random.randint(0, 40); pts = [(x, y)]
        for _ in range(random.randint(6, 12)):
            x += random.randint(-10, 10); y += random.randint(12, 26); pts.append((x, y))
        dd.line(pts, fill=(8, 6, 8, 170), width=1)
save(deep, 'exo-deep-strata.png')

# ---------------- ESOTERIC strata (upper exo): cosmic bands with nebula, stars, glyph watermark ----------------
sky_pals = [(40, 28, 72), (28, 40, 72), (60, 30, 68), (30, 56, 64), (58, 48, 28), (60, 32, 48)]
sky = Image.new('RGBA', (TW * N, TH), (0, 0, 0, 0))
for ti, base in enumerate(sky_pals):
    random.seed(800 + ti)
    ox = ti * TW
    band = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    for y in range(TH):                                  # deep-space gradient (dark at edges, tinted centre)
        f = abs(y / TH - 0.5) * 2
        c = tuple(int(base[k] * (1 - f) * 0.55 + 6) for k in range(3))
        bd.line([(0, y), (TW, y)], fill=c + (255,))
    neb = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))      # nebula wisps (blurred blobs)
    nd = ImageDraw.Draw(neb)
    for _ in range(5):
        nx = random.randint(0, TW); ny = random.randint(0, TH); r = random.randint(34, 84)
        nd.ellipse([nx - r, ny - r, nx + r, ny + r], fill=(min(255, base[0] + 40), min(255, base[1] + 30), min(255, base[2] + 50), 64))
    band.alpha_composite(neb.filter(ImageFilter.GaussianBlur(18)))
    bd = ImageDraw.Draw(band)
    for _ in range(80):                                  # stars
        x = random.randint(0, TW - 1); y = random.randint(0, TH - 1); b = random.randint(120, 255)
        bd.point((x, y), fill=(b, b, min(255, b + 10), random.randint(120, 230)))
    sky.alpha_composite(band, (ox, 0))
save(sky, 'exo-sky-strata.png')

print('exo strata sheets written:', TW * N, 'x', TH, '(deep + sky)')
