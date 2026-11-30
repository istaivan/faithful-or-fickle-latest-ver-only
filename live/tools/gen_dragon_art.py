# Procedural DRAGON sprite sheet (side profile, facing RIGHT) with a 4-frame wing-flap cycle.
# Neutral bronze/grey luminance so the game's per-era tint recolours it. Supersampled 2x.
import math
from PIL import Image, ImageDraw

S = 2
FW, FH = 360, 320
FRAMES = 4
fw, fh = FW*S, FH*S

def lerp(a,b,t): return a+(b-a)*t

def taper_body(dr, spine, widths, fill):
    for (x,y),r in zip(spine,widths):
        dr.ellipse([x-r,y-r,x+r,y+r], fill=fill)

def wing(dr, shoulder, flap, near=True):
    # sweeps UPWARD from the back; flap rotates the whole fan. Stays clear of the head (which is to the right).
    sx,sy = shoulder
    base = math.radians(lerp(-118, -52, (flap+1)/2))     # up-left .. up-right
    span = (158 if near else 142)*S
    angs = [base-0.62, base-0.22, base+0.2, base+0.62]
    lens = [span*0.82, span*1.0, span*0.96, span*0.78]
    tips=[(sx+math.cos(a)*l, sy+math.sin(a)*l) for a,l in zip(angs,lens)]
    mem = (104,90,70,238) if near else (74,63,50,225)
    pts=[(sx,sy)]
    for i,t in enumerate(tips):
        pts.append(t)
        if i<len(tips)-1:
            n=tips[i+1]; pts.append(((t[0]+n[0])/2,(t[1]+n[1])/2+22*S))  # scalloped trailing edge
    pts.append((sx-18*S, sy+34*S))
    dr.polygon(pts, fill=mem)
    bcol=(154,136,108,255) if near else (120,104,82,255)
    for t in tips: dr.line([sx,sy,t[0],t[1]], fill=bcol, width=(5 if near else 4)*S)
    dr.line([tips[0][0],tips[0][1], tips[0][0]-12*S, tips[0][1]-12*S], fill=(212,198,168,255), width=3*S)

def leg(dr, hip, fwd, length, col):
    kx,ky = hip[0]+fwd*20*S, hip[1]+length*0.55
    fx,fy = hip[0]+fwd*6*S, hip[1]+length
    dr.line([hip[0],hip[1],kx,ky], fill=col, width=17*S)
    dr.line([kx,ky,fx,fy], fill=col, width=14*S)
    for c in (-1,0,1):
        dr.line([fx,fy, fx+fwd*15*S+c*7*S, fy+12*S], fill=(214,200,168,255), width=4*S)

def make_frame(flap):
    im = Image.new('RGBA',(fw,fh),(0,0,0,0)); dr=ImageDraw.Draw(im)
    cx,cy = fw*0.42, fh*0.60
    spine = [(cx-150*S, cy+40*S),(cx-98*S, cy+30*S),(cx-44*S, cy+18*S),(cx+6*S, cy+12*S),
             (cx+54*S, cy+8*S),(cx+96*S, cy+2*S)]
    w     = [10*S, 26*S, 40*S, 45*S, 40*S, 30*S]
    shoulder = (cx+30*S, cy-6*S)
    # far wing behind
    wing(dr, (shoulder[0]-10*S, shoulder[1]), flap, near=False)
    # far hind leg
    leg(dr,(cx-6*S, cy+34*S), -1, 92*S, (52,44,34,255))
    # body
    taper_body(dr, spine, w, (76,64,50,255))
    # tail spade
    tx,ty=spine[0]
    dr.polygon([(tx-4*S,ty),(tx-46*S,ty-18*S),(tx-32*S,ty+2*S),(tx-46*S,ty+22*S)], fill=(64,54,42,255))
    # spinal ridges
    for i in range(1,len(spine)-1):
        (x,y)=spine[i]; r=w[i]
        dr.polygon([(x-11*S,y-r*0.7),(x+11*S,y-r*0.7),(x,y-r-15*S)], fill=(48,40,30,255))
    # neck + head to the RIGHT (drawn over body, before near wing so wing tucks behind head base)
    hx,hy = cx+96*S, cy+2*S
    headc = (cx+150*S, cy-26*S)
    taper_body(dr, [(hx,hy),((hx+headc[0])/2,(hy+headc[1])/2),headc], [22*S,17*S,15*S], (80,68,52,255))
    nx,ny = headc
    dr.polygon([(nx-16*S,ny-12*S),(nx+46*S,ny-4*S),(nx+52*S,ny+10*S),(nx-12*S,ny+16*S)], fill=(88,74,56,255))
    dr.polygon([(nx+10*S,ny+12*S),(nx+48*S,ny+12*S),(nx+30*S,ny+25*S),(nx+8*S,ny+22*S)], fill=(62,52,40,255))
    for dyh in (0,12*S):
        dr.line([(nx-10*S,ny-9*S+dyh),(nx-46*S,ny-36*S+dyh)], fill=(206,192,160,255), width=6*S)
    dr.ellipse([nx+12*S-6*S,ny-3*S-6*S,nx+12*S+6*S,ny-3*S+6*S], fill=(255,214,77,255))
    dr.ellipse([nx+12*S-2*S,ny-3*S-2*S,nx+12*S+2*S,ny-3*S+2*S], fill=(30,16,0,255))
    dr.ellipse([nx+42*S,ny+2*S,nx+48*S,ny+8*S], fill=(38,30,22,255))
    for txx in (nx+20*S,nx+32*S,nx+42*S):
        dr.polygon([(txx,ny+15*S),(txx+5*S,ny+15*S),(txx+2*S,ny+23*S)], fill=(230,224,200,255))
    # near wing (over body, up)
    wing(dr, shoulder, flap, near=True)
    # foreground legs
    leg(dr,(cx+20*S, cy+16*S), 1, 100*S, (66,56,44,255))
    leg(dr,(cx-26*S, cy+30*S), 1, 96*S, (60,50,40,255))
    # belly highlight
    belly=[(p[0],p[1]+wj*0.5) for p,wj in zip(spine,w)]
    dr.line(belly, fill=(150,132,102,200), width=12*S, joint='curve')
    return im.resize((FW,FH), Image.LANCZOS)

sheet = Image.new('RGBA',(FW*FRAMES, FH),(0,0,0,0))
for i in range(FRAMES):
    sheet.paste(make_frame(math.sin(i/FRAMES*2*math.pi)), (i*FW,0))
sheet.save('assets/fx/dragon-sheet.png')
print('wrote', sheet.size)
