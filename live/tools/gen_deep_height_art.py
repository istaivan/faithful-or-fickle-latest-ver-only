#!/usr/bin/env python3
"""Generate deep/height DECOR silhouettes for Faithful or Fickle (drawn behind/among the world as parallax accents).

DF-inspired but non-infringing: giant cave 'tower-cap' fungus, crystal clusters, stalactites/stalagmites, root
curtains, ore veins for the deeps; floating isles, distant spire rows and aurora ribbons for the heights. All output
as transparent PNGs into assets/fx, governor-gated when drawn so the primary Rosebud art stays dominant.
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fx')
os.makedirs(OUT, exist_ok=True)

def new(w, h): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def save(img, name): img.save(os.path.join(OUT, name), 'PNG', optimize=True)
def soft(img, r=1.2): return img.filter(ImageFilter.GaussianBlur(r))

count = 0
DARK = (14, 11, 16, 235)

# TOWER-CAP FUNGUS (6) - giant subterranean mushroom silhouettes with a faint cap glow, 256x340
for i in range(6):
    random.seed(100 + i); img = new(256, 340); d = ImageDraw.Draw(img)
    cx = 128; stalk_w = random.randint(26, 46); top = random.randint(70, 120)
    # stalk
    d.polygon([(cx - stalk_w, 340), (cx - stalk_w + 6, top + 30), (cx + stalk_w - 6, top + 30), (cx + stalk_w, 340)], fill=DARK)
    # cap
    capw = random.randint(95, 120); caph = random.randint(46, 74)
    d.ellipse([cx - capw, top - caph, cx + capw, top + caph], fill=DARK)
    d.rectangle([cx - capw, top, cx + capw, top + caph], fill=DARK)
    # faint bioluminescent rim
    glowcol = random.choice([(120, 255, 170), (150, 200, 255), (255, 180, 120)])
    g = new(256, 340); gd = ImageDraw.Draw(g)
    gd.arc([cx - capw, top - caph, cx + capw, top + caph], 180, 360, fill=glowcol + (150,), width=4)
    for _ in range(random.randint(3, 6)):  # spots on cap
        sx = random.randint(cx - capw + 20, cx + capw - 20); sy = random.randint(top - caph + 10, top)
        gd.ellipse([sx - 5, sy - 4, sx + 5, sy + 4], fill=glowcol + (120,))
    img = Image.alpha_composite(img, soft(g, 2))
    save(img, f'fungus{i}.png'); count += 1

# CRYSTAL CLUSTERS (6) - faceted gem shards, 140x180
for i in range(6):
    random.seed(200 + i); img = new(140, 180); d = ImageDraw.Draw(img)
    col = random.choice([(150, 200, 255), (200, 150, 255), (150, 255, 200), (255, 200, 150)])
    for _ in range(random.randint(3, 6)):
        bx = random.randint(30, 110); bw = random.randint(10, 22); bh = random.randint(60, 150)
        pts = [(bx, 180), (bx - bw, 180 - bh * 0.5), (bx, 180 - bh), (bx + bw, 180 - bh * 0.5)]
        d.polygon(pts, fill=(col[0] // 3, col[1] // 3, col[2] // 3, 230))
        d.line([(bx, 180), (bx, 180 - bh)], fill=col + (150,), width=2)
    save(soft(img, 0.6), f'crystal{i}.png'); count += 1

# STALACTITES (4, hang from ceiling) + STALAGMITES (4, rise from floor) - 256x150
for kind in ('stalactite', 'stalagmite'):
    for i in range(4):
        random.seed(300 + (0 if kind == 'stalactite' else 40) + i); img = new(256, 150); d = ImageDraw.Draw(img)
        x = 0
        while x < 256:
            w = random.randint(16, 40); h = random.randint(40, 140)
            if kind == 'stalactite':
                d.polygon([(x, 0), (x + w, 0), (x + w / 2, h)], fill=DARK)
            else:
                d.polygon([(x, 150), (x + w, 150), (x + w / 2, 150 - h)], fill=DARK)
            x += w + random.randint(2, 18)
        save(img, f'{kind}{i}.png'); count += 1

# ROOT CURTAINS (4) - hanging roots, 256x256
for i in range(4):
    random.seed(400 + i); img = new(256, 256); d = ImageDraw.Draw(img)
    for _ in range(random.randint(8, 14)):
        x = random.randint(0, 256); px, py = x, 0
        for _ in range(12):
            nx = px + random.randint(-7, 7); ny = py + random.randint(14, 24)
            d.line([px, py, nx, ny], fill=(48, 34, 22, 200), width=random.randint(1, 3)); px, py = nx, ny
            if py > 256: break
    save(img, f'roots{i}.png'); count += 1

# ORE VEINS (4) - glinting metal veins decal, 128x128
for i in range(4):
    random.seed(500 + i); img = new(128, 128); d = ImageDraw.Draw(img)
    col = random.choice([(255, 220, 120), (200, 220, 255), (180, 255, 200), (255, 160, 150)])
    for _ in range(random.randint(4, 8)):
        px, py = random.randint(0, 128), random.randint(0, 128)
        for _ in range(6):
            nx = px + random.randint(-20, 20); ny = py + random.randint(-20, 20)
            d.line([px, py, nx, ny], fill=col + (110,), width=2)
            d.ellipse([nx - 2, ny - 2, nx + 2, ny + 2], fill=col + (180,)); px, py = nx, ny
    save(soft(img, 0.5), f'orevein{i}.png'); count += 1

# FLOATING ISLES (6) - chunks of floating rock for the heights, 256x150
for i in range(6):
    random.seed(600 + i); img = new(256, 150); d = ImageDraw.Draw(img)
    col = (40, 44, 60, 220)
    d.ellipse([20, 30, 236, 90], fill=col)
    d.polygon([(40, 70), (128, 150), (216, 70)], fill=col)
    gtop = random.choice([(80, 120, 90), (120, 110, 140), (150, 150, 170)])
    d.ellipse([24, 26, 232, 70], fill=gtop + (200,))
    save(soft(img, 0.6), f'isle{i}.png'); count += 1

# DISTANT SPIRE ROWS (4) - skyline of thin towers for the heights, 512x256
for i in range(4):
    random.seed(700 + i); img = new(512, 256); d = ImageDraw.Draw(img)
    col = (24, 26, 40, 180); x = 0
    while x < 512:
        w = random.randint(16, 40); h = random.randint(90, 230)
        d.rectangle([x, 256 - h, x + w, 256], fill=col)
        d.polygon([(x, 256 - h), (x + w / 2, 256 - h - random.randint(20, 60)), (x + w, 256 - h)], fill=col)
        x += w + random.randint(20, 60)
    save(img, f'spirerow{i}.png'); count += 1

# AURORA RIBBONS (4) - soft planar light ribbons for the exotic sky, 512x180
for i in range(4):
    random.seed(800 + i); img = new(512, 180); d = ImageDraw.Draw(img)
    col = random.choice([(120, 255, 200), (160, 180, 255), (220, 160, 255)])
    for band in range(3):
        pts = []
        for x in range(0, 513, 16):
            y = 90 + math.sin(x * 0.02 + band + i) * 40 + band * 10
            pts.append((x, y))
        for w in range(20, 0, -4):
            d.line(pts, fill=col + (max(6, 30 - w),), width=w)
    save(soft(img, 6), f'aurora{i}.png'); count += 1

print(f"generated {count} deep/height decor PNGs into {os.path.relpath(OUT)}")
