#!/usr/bin/env python3
"""Generate 12 brand-new PILLOW-RASTER rock-texture sprite sheets for the blocky formations.

Each sheet is a 4x4 grid of 128px tiles (512x512 RGBA). The tiles are a SEMI-TRANSPARENT
embossed-stone OVERLAY (pillow-shaded cobbles + cracks + grit), baked with their own alpha so
they composite directly over the formations' solid strata colour the same way the crypt's
exo-deep / exo-sky "Pillow strata" sheets do -- a subtle cosmetic skin, never hiding the colour.

12 distinct ENVIRONMENTS so each era (and each run) can wear a different stone. Deterministic:
re-running produces byte-identical sheets.
"""
import os, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TILE, COLS, ROWS = 128, 4, 4
SHEET = TILE * COLS                      # 512
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fx')

def C(h, s, v):
    return np.array(colorsys.hsv_to_rgb(h, s, v))

# (name, hue, sat, cobbles, (rmin,rmax), emboss, alpha_max, cracks, hi_v, lo_tint_s, grit)
THEMES = [
    ('granite',   0.62, 0.05, 26, (9, 17),  1.5, 0.46, 4, 0.95, 0.10, 0.18),
    ('moss',      0.29, 0.34, 22, (11, 21), 1.3, 0.44, 3, 0.92, 0.30, 0.16),
    ('basalt',    0.02, 0.04, 34, (6, 12),  1.8, 0.52, 6, 0.80, 0.06, 0.22),
    ('sandstone', 0.09, 0.32, 18, (14, 26), 1.1, 0.40, 2, 0.97, 0.35, 0.12),
    ('slate',     0.58, 0.16, 24, (10, 18), 1.4, 0.45, 4, 0.90, 0.22, 0.17),
    ('ember',     0.055, 0.46, 24, (9, 18), 1.6, 0.50, 5, 1.00, 0.55, 0.20),
    ('frost',     0.55, 0.12, 28, (7, 14),  1.5, 0.42, 4, 1.00, 0.30, 0.15),
    ('verdigris', 0.45, 0.40, 22, (10, 20), 1.4, 0.46, 4, 0.93, 0.45, 0.17),
    ('bone',      0.11, 0.10, 16, (15, 27), 1.0, 0.38, 2, 1.00, 0.18, 0.11),
    ('amethyst',  0.78, 0.36, 26, (8, 16),  1.7, 0.50, 5, 0.96, 0.50, 0.19),
    ('ochre',     0.115, 0.46, 20, (12, 22),1.3, 0.45, 3, 0.98, 0.55, 0.15),
    ('ashmauve',  0.86, 0.11, 30, (7, 13),  1.7, 0.50, 6, 0.86, 0.16, 0.21),
]

def make_tile(rng, t):
    name, hue, sat, ncob, rrange, emboss, amax, ncrack, hi_v, lo_s, grit = t
    yy, xx = np.mgrid[0:TILE, 0:TILE].astype(np.float64)
    H = np.zeros((TILE, TILE))
    # pillow cobbles: gaussian bumps, wrapped for tileability
    for _ in range(ncob):
        cx, cy = rng.uniform(0, TILE), rng.uniform(0, TILE)
        r = rng.uniform(*rrange)
        dx = np.minimum(np.abs(xx - cx), TILE - np.abs(xx - cx))
        dy = np.minimum(np.abs(yy - cy), TILE - np.abs(yy - cy))
        H += np.exp(-(dx * dx + dy * dy) / (r * r)) * rng.uniform(0.55, 1.0)
    H += rng.normal(0, 0.12, (TILE, TILE))          # fine roughness
    # emboss lighting from the top-left
    gy, gx = np.gradient(H)
    shade = (gx * -0.7 + gy * -0.7) * emboss
    hi = np.clip(shade, 0, None)
    lo = np.clip(-shade, 0, None)
    hi_col = C(hue, max(0.0, sat - 0.15), hi_v)      # light, faintly tinted highlight
    lo_col = C(hue, lo_s, 0.06)                       # near-black shadow w/ slight tint
    rgb = hi[..., None] * hi_col + lo[..., None] * lo_col
    alpha = np.clip((hi + lo) * 0.85, 0, amax)
    # grit speckle
    spk = rng.random((TILE, TILE))
    light = spk > (1.0 - grit * 0.5)
    dark = spk < (grit * 0.5)
    rgb[light] += C(hue, sat * 0.3, 0.95) * 0.35
    alpha[light] = np.maximum(alpha[light], 0.18)
    rgb[dark] *= 0.4
    alpha[dark] = np.maximum(alpha[dark], 0.16)
    arr = np.dstack([np.clip(rgb, 0, 1) * 255, np.clip(alpha, 0, 1) * 255]).astype(np.uint8)
    img = Image.fromarray(arr, 'RGBA')
    # cracks: thin dark jagged polylines, low alpha
    d = ImageDraw.Draw(img)
    for _ in range(ncrack):
        x, y = rng.uniform(0, TILE), rng.uniform(0, TILE)
        pts = [(x, y)]
        ang = rng.uniform(0, 6.28)
        for _ in range(rng.integers(4, 8)):
            ang += rng.uniform(-0.7, 0.7)
            x += np.cos(ang) * rng.uniform(8, 18); y += np.sin(ang) * rng.uniform(8, 18)
            pts.append((x, y))
        a = int(rng.integers(60, 120))
        d.line(pts, fill=(8, 6, 5, a), width=1)
    return img

def main():
    os.makedirs(OUT, exist_ok=True)
    for si, theme in enumerate(THEMES):
        sheet = Image.new('RGBA', (SHEET, SHEET), (0, 0, 0, 0))
        for cell in range(COLS * ROWS):
            rng = np.random.default_rng(1000 * (si + 1) + cell)   # deterministic
            tile = make_tile(rng, theme)
            cx, cy = (cell % COLS) * TILE, (cell // COLS) * TILE
            sheet.paste(tile, (cx, cy))
        path = os.path.join(OUT, f'rock-pillow-{si:02d}.png')
        sheet.save(path)
        print(f'  {os.path.basename(path)}  {theme[0]}  {sheet.size}')

if __name__ == '__main__':
    main()
