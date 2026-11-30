# Procedural RIVAL sprite sheet for the era-end boss: a hooded sorcerer brandishing a glowing orb-staff,
# facing LEFT toward the lord. 1 row x 3 frames (charge -> aim -> cast). Neutral dark + cool magic glow so
# the boss's per-rival colour tints it (like the dragon/noble sheets). Supersampled 2x.
import math
from PIL import Image, ImageDraw, ImageFilter

S = 2
FW, FH = 220, 320
COLS = 3
fw, fh = FW*S, FH*S

def lerp(a,b,t): return a+(b-a)*t

def make(t):
    im = Image.new('RGBA',(fw,fh),(0,0,0,0)); dr = ImageDraw.Draw(im)
    cx = fw*0.54; feet = fh-14*S; hoodTop=10*S; hood=58*S
    shoulderY = hoodTop+hood+18*S
    robe=(40,36,52,255); robeHi=(60,56,80,255); robeLo=(26,23,36,255); edge=(150,150,185,255)
    # billowing robe (bell), with a swept hem
    sway = math.sin(t*math.pi)*10*S
    dr.polygon([(cx-34*S,shoulderY),(cx+34*S,shoulderY),(cx+70*S+sway,feet),(cx-74*S+sway,feet)], fill=robe)
    dr.polygon([(cx-34*S,shoulderY),(cx-4*S,shoulderY),(cx-12*S+sway,feet),(cx-58*S+sway,feet)], fill=robeLo) # shadow side
    dr.polygon([(cx+6*S,shoulderY),(cx+34*S,shoulderY),(cx+70*S+sway,feet),(cx+34*S+sway,feet)], fill=robeHi) # lit fold
    dr.line([(cx-74*S+sway,feet),(cx+70*S+sway,feet)], fill=edge, width=3*S)
    # shoulders / mantle
    dr.polygon([(cx-40*S,shoulderY+4*S),(cx+40*S,shoulderY+4*S),(cx+30*S,shoulderY+34*S),(cx-30*S,shoulderY+34*S)], fill=robeHi)
    # hood + shadowed face + cold glowing eyes (face toward LEFT)
    dr.ellipse([cx-hood/2,hoodTop,cx+hood/2,hoodTop+hood], fill=robe)
    dr.polygon([(cx-hood/2+6*S,hoodTop+hood*0.5),(cx+hood/2-2*S,hoodTop+8*S),(cx+hood/2-2*S,hoodTop+hood-6*S)], fill=robeLo)
    fcx = cx-10*S  # face pushed left
    dr.ellipse([fcx-16*S,hoodTop+20*S,fcx+16*S,hoodTop+48*S], fill=(12,11,18,255))
    glowE = Image.new('RGBA',(fw,fh),(0,0,0,0)); ge=ImageDraw.Draw(glowE)
    for ex in (-7,2):
        ge.ellipse([fcx+ex*S-3*S,hoodTop+31*S-3*S,fcx+ex*S+3*S,hoodTop+31*S+3*S], fill=(150,200,255,220))
    glowE=glowE.filter(ImageFilter.GaussianBlur(2*S)); im.alpha_composite(glowE)
    # orb position sweeps charge(high-left) -> aim(far-left) -> cast(low-left, thrust at the lord)
    orbX = lerp(cx-50*S, cx-104*S, t)
    orbY = lerp(shoulderY-66*S, shoulderY+44*S, t)
    sh = (cx-6*S, shoulderY+18*S)
    hand = (lerp(sh[0],orbX,0.62), lerp(sh[1],orbY,0.62))
    # staff (dark wood) shoulder->orb, then arm over it
    dr.line([sh[0],sh[1],orbX,orbY], fill=(74,58,44,255), width=7*S)
    dr.line([sh[0],sh[1],hand[0],hand[1]], fill=robeHi, width=13*S)   # sleeve
    dr.ellipse([hand[0]-7*S,hand[1]-7*S,hand[0]+7*S,hand[1]+7*S], fill=(150,150,185,255)) # hand
    # the glowing orb
    glow = Image.new('RGBA',(fw,fh),(0,0,0,0)); gd=ImageDraw.Draw(glow)
    R = 18*S + (10*S if t>0.6 else 0)
    gd.ellipse([orbX-R,orbY-R,orbX+R,orbY+R], fill=(120,170,255,180))
    glow=glow.filter(ImageFilter.GaussianBlur(7*S)); im.alpha_composite(glow)
    dr.ellipse([orbX-11*S,orbY-11*S,orbX+11*S,orbY+11*S], fill=(190,215,255,255))
    dr.ellipse([orbX-5*S,orbY-5*S,orbX+5*S,orbY+5*S], fill=(245,250,255,255))
    # cast: a bolt streak shooting LEFT toward the lord
    if t > 0.6:
        st = Image.new('RGBA',(fw,fh),(0,0,0,0)); sd=ImageDraw.Draw(st)
        for k in range(3):
            sd.line([orbX-6*S,orbY+k*5*S-5*S, 4*S, orbY+k*9*S-9*S], fill=(150,200,255,200), width=3*S)
        st=st.filter(ImageFilter.GaussianBlur(2*S)); im.alpha_composite(st)
    return im.resize((FW,FH), Image.LANCZOS)

sheet = Image.new('RGBA',(FW*COLS, FH),(0,0,0,0))
for c in range(COLS):
    sheet.paste(make(c/(COLS-1)), (c*FW,0))
sheet.save('assets/fx/rival-sheet.png')
print('wrote assets/fx/rival-sheet.png', sheet.size)
