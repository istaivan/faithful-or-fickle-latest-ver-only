#!/usr/bin/env python3
"""Generate a large set of ORIGINAL, subtle enhancement PNGs for Faithful or Fickle.

These are accent/overlay art (atmosphere particles, biome vignettes, terrain decals,
creature glows, liquid caustics, parallax silhouettes, UI filigree, etc.) meant to layer
*over* the primary Rosebud webp art at low opacity, governor-gated, so the game still feels
~90% the same. Target: 8x the count of current art images (32 webp -> 256 PNGs).
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fx')
os.makedirs(OUT, exist_ok=True)

def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))

def save(img, name):
    img.save(os.path.join(OUT, name), 'PNG', optimize=True)

def radial(img, cx, cy, r, color, a0, a1=0):
    d = ImageDraw.Draw(img)
    steps = max(8, int(r))
    for i in range(steps, 0, -1):
        t = i / steps
        a = int(a1 + (a0 - a1) * (1 - t))
        rr = r * t
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=color + (a,))

def soft(img, rad=2):
    return img.filter(ImageFilter.GaussianBlur(rad))

count = 0

# 1) ATMOSPHERE PARTICLES (16) - tiny soft motes, one per file, 32x32
PARTICLES = ['ember', 'ash', 'dust', 'snow', 'spark', 'spore', 'bubble', 'rain',
             'fog', 'petal', 'soot', 'mote', 'leaf', 'cinder', 'star', 'glint']
PCOL = {'ember': (255, 150, 60), 'ash': (90, 90, 96), 'dust': (200, 188, 150), 'snow': (230, 240, 255),
        'spark': (255, 230, 140), 'spore': (150, 255, 150), 'bubble': (160, 210, 255), 'rain': (170, 190, 220),
        'fog': (200, 200, 210), 'petal': (255, 180, 200), 'soot': (60, 56, 60), 'mote': (210, 190, 255),
        'leaf': (120, 170, 80), 'cinder': (255, 90, 40), 'star': (255, 250, 220), 'glint': (200, 240, 255)}
for p in PARTICLES:
    img = new(32, 32); radial(img, 16, 16, 13, PCOL[p], 220)
    if p in ('star', 'glint', 'spark'):
        d = ImageDraw.Draw(img)
        for ang in (0, 90, 45, 135):
            x = 16 + math.cos(math.radians(ang)) * 15; y = 16 + math.sin(math.radians(ang)) * 15
            d.line([16, 16, x, y], fill=PCOL[p] + (180,), width=1)
    save(soft(img, 1), f'particle-{p}.png'); count += 1

# 2) BIOME VIGNETTES (16) - subtle edge-darkening + tint, 512x288
BIOME_TINTS = [(60, 40, 90), (40, 60, 90), (90, 60, 40), (40, 80, 60), (80, 40, 60), (50, 50, 70),
               (70, 70, 40), (40, 70, 80), (90, 50, 30), (60, 30, 70), (30, 70, 50), (80, 60, 90),
               (70, 40, 40), (40, 50, 90), (50, 80, 40), (90, 80, 50)]
for i, tint in enumerate(BIOME_TINTS):
    img = new(512, 288); d = ImageDraw.Draw(img)
    for e in range(60):
        a = int(70 * (e / 60))
        d.rectangle([e, e * 0.56, 512 - e, 288 - e * 0.56], outline=tint + (a,))
    save(soft(img, 6), f'vignette-biome{i:02d}.png'); count += 1

# 3) TERRAIN DECALS (32) - cracks/moss/soot/vines/frost/runes/stains/cobweb x4, 128x128
def decal(kind, seed):
    random.seed(seed); img = new(128, 128); d = ImageDraw.Draw(img)
    if kind == 'crack':
        x, y = 64, 0
        for _ in range(3):
            px, py = 64, random.randint(0, 30)
            for _ in range(8):
                nx = px + random.randint(-18, 18); ny = py + random.randint(8, 18)
                d.line([px, py, nx, ny], fill=(20, 16, 22, 180), width=random.randint(1, 3)); px, py = nx, ny
    elif kind == 'moss':
        for _ in range(120):
            x, y = random.randint(0, 128), random.randint(0, 128)
            d.ellipse([x, y, x + random.randint(2, 6), y + random.randint(2, 6)], fill=(70, 110, 50, random.randint(60, 150)))
    elif kind == 'soot':
        for _ in range(40):
            x, y = random.randint(0, 128), random.randint(0, 128); r = random.randint(6, 20)
            d.ellipse([x, y, x + r, y + r], fill=(30, 28, 30, random.randint(20, 60)))
    elif kind == 'vine':
        for v in range(4):
            px = random.randint(0, 128); py = 0
            for _ in range(16):
                nx = px + random.randint(-8, 8); ny = py + 8
                d.line([px, py, nx, ny], fill=(60, 100, 50, 170), width=2)
                d.ellipse([nx - 3, ny - 3, nx + 3, ny + 3], fill=(80, 130, 60, 150)); px, py = nx, ny
    elif kind == 'frost':
        for _ in range(6):
            cx, cy = random.randint(20, 108), random.randint(20, 108)
            for ang in range(0, 360, 60):
                x = cx + math.cos(math.radians(ang)) * 18; y = cy + math.sin(math.radians(ang)) * 18
                d.line([cx, cy, x, y], fill=(200, 230, 255, 130), width=1)
    elif kind == 'rune':
        for _ in range(5):
            cx, cy = random.randint(20, 108), random.randint(20, 108)
            d.arc([cx - 12, cy - 12, cx + 12, cy + 12], 0, random.randint(180, 360), fill=(180, 160, 255, 150), width=2)
            d.line([cx, cy - 12, cx, cy + 12], fill=(180, 160, 255, 150), width=2)
    elif kind == 'stain':
        for _ in range(8):
            x, y = random.randint(0, 128), random.randint(0, 128); r = random.randint(10, 30)
            d.ellipse([x, y, x + r, y + r * 0.7], fill=(50, 30, 20, random.randint(20, 50)))
    elif kind == 'cobweb':
        cx, cy = random.choice([(0, 0), (128, 0), (0, 128), (128, 128)])
        for ang in range(0, 95, 12):
            x = cx + math.cos(math.radians(ang if cx == 0 else 180 - ang)) * 120
            y = cy + (math.sin(math.radians(ang)) * 120 if cy == 0 else -math.sin(math.radians(ang)) * 120)
            d.line([cx, cy, x, y], fill=(220, 220, 230, 90), width=1)
        for r in range(20, 120, 22):
            d.arc([cx - r, cy - r, cx + r, cy + r], 0, 90, fill=(220, 220, 230, 70), width=1)
    return soft(img, 0.6)
for kind in ['crack', 'moss', 'soot', 'vine', 'frost', 'rune', 'stain', 'cobweb']:
    for v in range(4):
        save(decal(kind, hash((kind, v)) & 0xffff), f'decal-{kind}{v}.png'); count += 1

# 4) CREATURE GLOWS (28) - soft auras/halos, 96x96
GLOWCOL = [(124, 214, 106), (255, 233, 168), (191, 230, 255), (230, 200, 255), (255, 122, 90),
           (155, 255, 102), (200, 240, 255), (255, 180, 120)]
for i in range(28):
    c = GLOWCOL[i % len(GLOWCOL)]; img = new(96, 96)
    radial(img, 48, 48, 46, c, 120)
    if i % 3 == 0:
        d = ImageDraw.Draw(soft(img, 4))
    save(soft(img, 5), f'glow-aura{i:02d}.png'); count += 1

# 5) LIQUID CAUSTICS (12) - wavy bright filaments, lava/ichor/acid x4, 256x96
CAUS = {'lava': (255, 200, 110), 'ichor': (200, 240, 255), 'acid': (200, 255, 150)}
for kind, col in CAUS.items():
    for v in range(4):
        random.seed(hash((kind, v)) & 0xffff); img = new(256, 96); d = ImageDraw.Draw(img)
        for ln in range(5):
            pts = []; ph = random.random() * 6
            for x in range(0, 257, 8):
                y = 48 + math.sin(x * 0.05 + ph + ln) * (10 + ln * 3) + random.randint(-3, 3)
                pts.append((x, y))
            d.line(pts, fill=col + (90,), width=2)
        save(soft(img, 1.2), f'caustic-{kind}{v}.png'); count += 1

# 6) PARALLAX SILHOUETTES (24) - distant layers, 512x256, dark
SIL = ['towers', 'trees', 'spires', 'roots', 'hills', 'fences', 'chimneys', 'crags']
for kind in SIL:
    for v in range(3):
        random.seed(hash((kind, v)) & 0xffff); img = new(512, 256); d = ImageDraw.Draw(img)
        col = (12, 10, 18, 200)
        x = 0
        while x < 512:
            w = random.randint(28, 70)
            if kind in ('towers', 'spires', 'chimneys'):
                h = random.randint(80, 220); d.rectangle([x, 256 - h, x + w, 256], fill=col)
                if kind == 'spires':
                    d.polygon([(x, 256 - h), (x + w / 2, 256 - h - 40), (x + w, 256 - h)], fill=col)
            elif kind in ('trees', 'roots'):
                h = random.randint(60, 180); d.line([x + w / 2, 256, x + w / 2, 256 - h], fill=col, width=6)
                d.ellipse([x, 256 - h - 30, x + w, 256 - h + 20], fill=col)
            elif kind in ('hills', 'crags'):
                h = random.randint(40, 140); d.polygon([(x, 256), (x + w / 2, 256 - h), (x + w, 256)], fill=col)
            else:
                h = random.randint(30, 70); d.rectangle([x, 256 - h, x + 6, 256], fill=col)
            x += w + random.randint(4, 24)
        save(img, f'parallax-{kind}{v}.png'); count += 1

# 7) HERALDRY / BANNERS / FILIGREE DECALS (16) - 96x160
for i in range(16):
    random.seed(1000 + i); img = new(96, 160); d = ImageDraw.Draw(img)
    base = random.choice([(120, 30, 40), (30, 50, 110), (90, 70, 20), (40, 80, 50)])
    d.polygon([(10, 0), (86, 0), (86, 130), (48, 160), (10, 130)], fill=base + (180,))
    d.line([(48, 8), (48, 120)], fill=(220, 200, 120, 160), width=2)
    for s in range(3):
        cy = 30 + s * 34
        d.ellipse([34, cy, 62, cy + 24], outline=(220, 200, 120, 160), width=2)
    save(img, f'heraldry{i:02d}.png'); count += 1

# 8) PICKUP SPARKLES / RELIC GLOWS (16) - 64x64
for i in range(16):
    c = GLOWCOL[i % len(GLOWCOL)]; img = new(64, 64); radial(img, 32, 32, 28, c, 150)
    d = ImageDraw.Draw(img)
    for ang in range(0, 360, 45):
        x = 32 + math.cos(math.radians(ang)) * 30; y = 32 + math.sin(math.radians(ang)) * 30
        d.line([32, 32, x, y], fill=c + (120,), width=1)
    save(soft(img, 1), f'sparkle{i:02d}.png'); count += 1

# 9) UI FILIGREE / CORNERS / FRAMES (16) - 64x64 corners
for i in range(16):
    random.seed(2000 + i); img = new(64, 64); d = ImageDraw.Draw(img)
    col = random.choice([(216, 192, 105), (156, 255, 208), (255, 102, 122), (138, 247, 255)])
    d.arc([0, 0, 80, 80], 180, 270, fill=col + (200,), width=3)
    d.arc([8, 8, 56, 56], 180, 270, fill=col + (120,), width=2)
    d.ellipse([2, 2, 10, 10], fill=col + (220,))
    save(img, f'filigree{i:02d}.png'); count += 1

# 10) MAGIC GLYPHS / SPARKS / TRAILS (16) - 96x96
for i in range(16):
    random.seed(3000 + i); img = new(96, 96); d = ImageDraw.Draw(img)
    col = random.choice([(180, 160, 255), (255, 220, 140), (160, 255, 220), (255, 160, 200)])
    n = random.randint(3, 7)
    pts = [(48 + math.cos(2 * math.pi * k / n) * 36, 48 + math.sin(2 * math.pi * k / n) * 36) for k in range(n)]
    for a in range(n):
        for b in range(a + 1, n):
            d.line([pts[a], pts[b]], fill=col + (90,), width=1)
    d.ellipse([30, 30, 66, 66], outline=col + (160,), width=2)
    save(soft(img, 0.8), f'glyph{i:02d}.png'); count += 1

# 11) ERA FLOURISHES (16) - 128x64 per era x4
ERA_COL = [(150, 60, 60), (90, 70, 30), (60, 90, 120), (50, 50, 60)]
for e in range(4):
    for v in range(4):
        random.seed(4000 + e * 10 + v); img = new(128, 64); d = ImageDraw.Draw(img)
        col = ERA_COL[e]
        d.line([(8, 32), (120, 32)], fill=col + (160,), width=2)
        for k in range(6):
            x = 16 + k * 18
            d.arc([x, 20, x + 16, 44], 0, 360, fill=col + (120,), width=1)
        save(img, f'flourish-era{e}-{v}.png'); count += 1

# 12) EXOTIC ACCENTS (16) - constellation/halo/basalt/magma/voidstar/planar, 160x160
for i in range(16):
    random.seed(5000 + i); img = new(160, 160); d = ImageDraw.Draw(img)
    mode = i % 6
    if mode == 0:  # constellation
        pts = [(random.randint(20, 140), random.randint(20, 140)) for _ in range(8)]
        for k in range(len(pts) - 1):
            d.line([pts[k], pts[k + 1]], fill=(200, 220, 255, 90), width=1)
        for p in pts:
            d.ellipse([p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2], fill=(255, 250, 220, 220))
    elif mode == 1:  # halo
        for r in range(30, 75, 14):
            d.ellipse([80 - r, 80 - r * 0.4, 80 + r, 80 + r * 0.4], outline=(230, 200, 255, 120), width=2)
    elif mode == 2:  # basalt cracks
        for _ in range(12):
            x, y = random.randint(0, 160), random.randint(0, 160)
            d.line([x, y, x + random.randint(-30, 30), y + random.randint(-30, 30)], fill=(255, 120, 50, 80), width=2)
    elif mode == 3:  # magma vein
        pts = [(0, random.randint(40, 120))]
        for x in range(0, 161, 16):
            pts.append((x, pts[-1][1] + random.randint(-16, 16)))
        d.line(pts, fill=(255, 110, 40, 150), width=3)
    elif mode == 4:  # void star
        radial(img, 80, 80, 60, (120, 90, 200), 80)
        d.ellipse([74, 74, 86, 86], fill=(255, 250, 230, 220))
    else:  # planar ring
        d.ellipse([20, 20, 140, 140], outline=(200, 230, 255, 120), width=3)
        d.ellipse([40, 40, 120, 120], outline=(230, 200, 255, 90), width=2)
    save(soft(img, 0.8), f'exotic-accent{i:02d}.png'); count += 1

# 13) LIGHT RAYS / GODRAYS (8) - 256x256
for i in range(8):
    random.seed(6000 + i); img = new(256, 256); d = ImageDraw.Draw(img)
    col = random.choice([(255, 240, 200), (200, 230, 255), (255, 220, 240)])
    for r in range(18):
        ang = r * 20 + random.randint(-6, 6)
        x = 128 + math.cos(math.radians(ang)) * 260; y = 0 + math.sin(math.radians(ang)) * 260
        d.polygon([(120, 0), (136, 0), (x + 8, y), (x - 8, y)], fill=col + (16,))
    save(soft(img, 8), f'godray{i:02d}.png'); count += 1

# 14) DAMAGE / SCORCH / SPLAT DECALS (8) - 96x96
for i in range(8):
    random.seed(7000 + i); img = new(96, 96); d = ImageDraw.Draw(img)
    col = random.choice([(40, 30, 20), (60, 10, 10), (20, 40, 10)])
    for _ in range(14):
        ang = random.random() * 6.28; rr = random.randint(10, 44)
        x = 48 + math.cos(ang) * rr; y = 48 + math.sin(ang) * rr; s = random.randint(3, 12)
        d.ellipse([x - s, y - s, x + s, y + s], fill=col + (random.randint(60, 140),))
    save(soft(img, 1.5), f'splat{i:02d}.png'); count += 1

# 15) MIST / FOG LAYERS (8) - 512x160 soft horizontal fog
for i in range(8):
    random.seed(8000 + i); img = new(512, 160); d = ImageDraw.Draw(img)
    for _ in range(40):
        x = random.randint(0, 512); y = random.randint(0, 160); r = random.randint(30, 90)
        d.ellipse([x - r, y - r * 0.5, x + r, y + r * 0.5], fill=(200, 200, 210, random.randint(8, 22)))
    save(soft(img, 14), f'mist{i:02d}.png'); count += 1

# 16) GRAIN / NOISE OVERLAYS (8) - 128x128 tileable subtle noise
for i in range(8):
    random.seed(9000 + i); img = new(128, 128); px = img.load()
    for y in range(128):
        for x in range(128):
            if random.random() < 0.10:
                v = random.randint(0, 60); px[x, y] = (v, v, v, random.randint(8, 26))
    save(img, f'grain{i:02d}.png'); count += 1

print(f"generated {count} enhancement PNGs into {os.path.relpath(OUT)}")
