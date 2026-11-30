# Procedural NOBLE sprite sheet: a lord/lady swinging a sword, for the era-end boss fights.
# 2 rows (row0 = lady/gown, row1 = lord/coat) x 3 swing frames (wind-up -> mid -> strike).
# Neutral bronze/grey luminance so the per-era tint recolours it (like the dragon sheet). Supersampled 2x.
import math
from PIL import Image, ImageDraw

S = 2
FW, FH = 200, 280
COLS, ROWS = 3, 2
fw, fh = FW*S, FH*S

def lerp(a,b,t): return a+(b-a)*t

def limb(dr, p0, p1, w, col):
    dr.line([p0[0],p0[1],p1[0],p1[1]], fill=col, width=int(w)); 
    dr.ellipse([p1[0]-w/2,p1[1]-w/2,p1[0]+w/2,p1[1]+w/2], fill=col)

def sword(dr, hand, ang):
    # blade from hand along ang; crossguard + pommel
    bl = 96*S
    tip = (hand[0]+math.cos(ang)*bl, hand[1]+math.sin(ang)*bl)
    # blade (light steel), tapered via two lines
    dr.line([hand[0],hand[1],tip[0],tip[1]], fill=(214,220,230,255), width=7*S)
    dr.line([hand[0],hand[1],tip[0],tip[1]], fill=(245,248,255,255), width=3*S)
    # crossguard perpendicular at hand
    px,py = math.cos(ang+math.pi/2), math.sin(ang+math.pi/2)
    dr.line([hand[0]-px*14*S,hand[1]-py*14*S, hand[0]+px*14*S,hand[1]+py*14*S], fill=(190,160,90,255), width=5*S)
    # hilt + pommel (behind hand)
    hx,hy = hand[0]-math.cos(ang)*16*S, hand[1]-math.sin(ang)*16*S
    dr.line([hand[0],hand[1],hx,hy], fill=(120,90,50,255), width=6*S)
    dr.ellipse([hx-6*S,hy-6*S,hx+6*S,hy+6*S], fill=(210,180,100,255))
    return tip

def make(sex, swing):
    im = Image.new('RGBA',(fw,fh),(0,0,0,0)); dr = ImageDraw.Draw(im)
    cx = fw*0.46; feet = fh-14*S; hipY = feet-104*S; shoulderY = hipY-78*S; headY = shoulderY-30*S
    skin=(196,168,128,255); dark=(58,50,64,255); mid=(92,80,96,255); trim=(150,132,104,255)
    # ---- legs / lower body ----
    if sex=='f':
        # gown: a filled trapezoid skirt
        dr.polygon([(cx-22*S,hipY),(cx+22*S,hipY),(cx+58*S,feet),(cx-58*S,feet)], fill=dark)
        dr.polygon([(cx-22*S,hipY),(cx+6*S,hipY),(cx+18*S,feet),(cx-30*S,feet)], fill=mid)  # fold highlight
        dr.line([(cx-58*S,feet),(cx+58*S,feet)], fill=trim, width=4*S)                       # hem trim
    else:
        # breeches + boots
        for s in (-1,1):
            kx=cx+s*16*S
            limb(dr,(cx+s*10*S,hipY),(kx,hipY+54*S),16*S,dark)         # thigh
            limb(dr,(kx,hipY+54*S),(cx+s*20*S,feet),13*S,(40,34,28,255)) # boot
    # ---- torso (doublet/bodice) ----
    if sex=='f':
        dr.polygon([(cx-26*S,shoulderY),(cx+26*S,shoulderY),(cx+22*S,hipY+6*S),(cx-22*S,hipY+6*S)], fill=mid)
        dr.polygon([(cx-10*S,shoulderY),(cx+10*S,shoulderY),(cx+8*S,hipY),(cx-8*S,hipY)], fill=trim) # bodice panel
    else:
        dr.polygon([(cx-28*S,shoulderY),(cx+28*S,shoulderY),(cx+24*S,hipY+10*S),(cx-24*S,hipY+10*S)], fill=mid)
        dr.line([(cx,shoulderY),(cx,hipY+8*S)], fill=trim, width=4*S)   # coat seam
        dr.polygon([(cx-24*S,hipY+10*S),(cx-14*S,hipY+40*S),(cx,hipY+12*S),(cx+14*S,hipY+40*S),(cx+24*S,hipY+10*S)], fill=dark) # coat tails
    # ---- head + coronet ----
    dr.ellipse([cx-16*S,headY-16*S,cx+16*S,headY+16*S], fill=skin)
    dr.polygon([(cx-16*S,headY-12*S),(cx+16*S,headY-12*S),(cx+12*S,headY-24*S),(cx+4*S,headY-15*S),(cx,headY-26*S),(cx-4*S,headY-15*S),(cx-12*S,headY-24*S)], fill=(214,190,110,255)) # crown
    if sex=='f':
        dr.ellipse([cx-20*S,headY-6*S,cx+20*S,headY+22*S], fill=(60,52,66,200)) # hair sweep
        dr.ellipse([cx-16*S,headY-16*S,cx+16*S,headY+16*S], fill=skin)
        dr.polygon([(cx-16*S,headY-12*S),(cx+16*S,headY-12*S),(cx+12*S,headY-24*S),(cx,headY-26*S),(cx-12*S,headY-24*S)], fill=(214,190,110,255))
    # eye hint
    dr.ellipse([cx+5*S,headY-3*S,cx+10*S,headY+2*S], fill=(40,30,40,255))
    # ---- arms ----
    # off-hand (left, slightly back)
    limb(dr,(cx-22*S,shoulderY+6*S),(cx-36*S,shoulderY+52*S),11*S,mid)
    # sword arm (right) swings: shoulder -> elbow -> hand; angle by swing
    armAng = lerp(math.radians(-150), math.radians(35), swing)     # wind-up(up-back) -> strike(down-front)
    elbow = (cx+24*S+math.cos(armAng)*30*S, shoulderY+10*S+math.sin(armAng)*30*S)
    hand  = (elbow[0]+math.cos(armAng)*30*S, elbow[1]+math.sin(armAng)*30*S)
    limb(dr,(cx+24*S,shoulderY+6*S),elbow,12*S,mid)
    limb(dr,elbow,hand,11*S,skin)
    # the blade follows roughly the arm direction, biased downward as it strikes
    bladeAng = lerp(math.radians(-120), math.radians(55), swing)
    tip = sword(dr, hand, bladeAng)
    # motion-blur arc on the strike frame
    if swing > 0.55:
        a0 = lerp(math.radians(-120), bladeAng, 0.0); 
        dr.arc([int(hand[0]-110*S),int(hand[1]-110*S),int(hand[0]+110*S),int(hand[1]+110*S)],
               int(math.degrees(-120)), int(math.degrees(bladeAng)), fill=(255,255,255,120), width=3*S)
    return im.resize((FW,FH), Image.LANCZOS)

sheet = Image.new('RGBA',(FW*COLS, FH*ROWS),(0,0,0,0))
for r,sex in enumerate(['f','m']):
    for c in range(COLS):
        sheet.paste(make(sex, c/(COLS-1)), (c*FW, r*FH))
sheet.save('assets/fx/noble-sheet.png')
print('wrote assets/fx/noble-sheet.png', sheet.size)
