#!/usr/bin/env python3
"""
gen_relief.py - bake a BEVELLED RELIEF of the game's real raster art for the Library's pseudo-3D exhibits.

Reads the actual source images (the household-horror enemy sheet + the era portraits), and for each derives a
bevel FROM THE IMAGE CONTENT: the alpha silhouette gives a perimeter; an interior-distance map (how deep each
pixel sits inside that perimeter) gives a height; the gradient of that height is a cheap surface normal, lit from
the upper-left, and used to emboss a crude-but-authentic 3D bevel onto the real pixels. Output keeps the source
dimensions (so sprite-sheet cell mapping is untouched) and is saved as RGBA PNG into assets/fx, loaded at runtime
as <name>-relief. The Library wafer-extrusion then rotates these bevelled skins.

Pure numpy + Pillow (no scipy). The distance is clamped to the bevel width via iterative 4-neighbour erosion, which
is fast and vectorised. The same idea runs live in _libComputeBevel for vector exhibits that have no source PNG.
"""
import os
import numpy as np
from PIL import Image

ASSET = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'assets'))
OUT = os.path.join(ASSET, 'fx')
os.makedirs(OUT, exist_ok=True)

# name -> (source file, bevel width px, emboss strength)
SOURCES = {
    'enemies':                  ('household-horror-enemies-16up.webp', 9,  0.95),  # the casual-vermin sheet (16 cells)
    'portrait-medieval-lady':   ('lady-medieval-portrait.webp',        12, 0.70),
    'portrait-tudor-lady':      ('lady-tudor-portrait.webp',           12, 0.70),
    'portrait-enlightenment-lady': ('lady-enlightenment-portrait.webp',12, 0.70),
    'portrait-victorian-lord':  ('master-portrait.webp',               12, 0.70),
}

def interior_distance(mask, maxd):
    """Approx interior distance (clamped to maxd) via iterative 4-neighbour erosion. Edge=low, interior=high."""
    dist = np.zeros(mask.shape, dtype=np.float32)
    cur = mask.copy()
    for _ in range(maxd):
        dist += cur.astype(np.float32)
        er = cur.copy()
        er[1:, :]  &= cur[:-1, :]
        er[:-1, :] &= cur[1:, :]
        er[:, 1:]  &= cur[:, :-1]
        er[:, :-1] &= cur[:, 1:]
        cur = er
    return dist  # in [0, maxd]

def bevel_relief(img, bev, strength):
    img = img.convert('RGBA')
    arr = np.asarray(img).astype(np.float32)
    alpha = arr[..., 3]
    mask = alpha > 32
    if not mask.any():
        return img
    dist = interior_distance(mask, bev)
    gy, gx = np.gradient(dist)
    lit = np.clip((-gx - gy) * 0.6, -1.0, 1.0)        # light from the upper-left, off the bevel normal
    edge = np.clip(1.0 - dist / float(bev), 0.0, 1.0)  # strongest right at the perimeter
    shade = lit * edge
    rgb = arr[..., :3]
    out = np.clip(rgb * (1.0 + shade[..., None] * strength), 0, 255)
    # a faint extra rim-light on the very outermost ring, for a crisper carved edge
    rim = ((dist > 0) & (dist <= 1.5)).astype(np.float32)
    out = np.clip(out + (rim * np.clip(lit, 0, 1))[..., None] * 26.0, 0, 255)
    res = np.dstack([out, alpha]).astype(np.uint8)
    return Image.fromarray(res, 'RGBA')

def main():
    made = 0
    for name, (fname, bev, strength) in SOURCES.items():
        src = os.path.join(ASSET, fname)
        if not os.path.exists(src):
            print('  SKIP (missing):', fname); continue
        im = Image.open(src)
        relief = bevel_relief(im, bev, strength)
        dst = os.path.join(OUT, name + '-relief.png')
        relief.save(dst)
        made += 1
        print('  baked %-26s %sx%s -> fx/%s-relief.png' % (fname, relief.size[0], relief.size[1], name))
    print('gen_relief: %d relief skins written to assets/fx' % made)

if __name__ == '__main__':
    main()
