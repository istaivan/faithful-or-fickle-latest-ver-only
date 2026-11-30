# Procedural EMISSARY sprite sheet for the allegiance "B" figures.
# col0 = RIVAL (dark hooded cloak, holding out a bright silver coin -> "take the silver, turn traitor")
# col1 = LOYALIST (warm robe, kindly face, holding a lit oath-candle -> "reswear your oath")
# Front-facing so they read from either approach side. Supersampled 2x.
import math
from PIL import Image, ImageDraw, ImageFilter

S = 2
FW, FH = 150, 240
COLS = 2
fw, fh = FW*S, FH*S

def rival():
    im = Image.new('RGBA',(fw,fh),(0,0,0,0)); dr = ImageDraw.Draw(im)
    cx = fw*0.5; feet = fh-12*S; hood = 44*S
    cloak=(34,32,46,255); cloakHi=(52,50,70,255); edge=(150,160,185,255)
    # long cloak (bell silhouette)
    dr.polygon([(cx-30*S,hood+10*S),(cx+30*S,hood+10*S),(cx+56*S,feet),(cx-56*S,feet)], fill=cloak)
    dr.polygon([(cx-30*S,hood+10*S),(cx-4*S,hood+10*S),(cx-8*S,feet),(cx-44*S,feet)], fill=cloakHi)  # fold
    dr.line([(cx-56*S,feet),(cx+56*S,feet)], fill=edge, width=4*S)                                    # silver hem
    # hood + shadowed face
    dr.ellipse([cx-hood/2,8*S,cx+hood/2,8*S+hood], fill=cloak)
    dr.pieslice([cx-hood/2,8*S,cx+hood/2,8*S+hood+8*S], 200, 340, fill=cloakHi)
    dr.ellipse([cx-15*S,28*S,cx+15*S,52*S], fill=(14,13,20,255))    # face cavity (dark)
    dr.ellipse([cx-7*S,37*S,cx-2*S,42*S], fill=(150,170,210,255))   # cold eye glints
    dr.ellipse([cx+2*S,37*S,cx+7*S,42*S], fill=(150,170,210,255))
    # extended arm + silver coin (offer)
    sh=(cx+22*S, hood+24*S); hand=(cx+58*S, hood+66*S)
    dr.line([sh[0],sh[1],hand[0],hand[1]], fill=cloak, width=15*S)
    dr.line([sh[0],sh[1],hand[0],hand[1]], fill=cloakHi, width=7*S)
    # the silver coin, glowing
    glow = Image.new('RGBA',(fw,fh),(0,0,0,0)); gd=ImageDraw.Draw(glow)
    gd.ellipse([hand[0]-20*S,hand[1]-20*S,hand[0]+20*S,hand[1]+20*S], fill=(200,215,245,180))
    glow=glow.filter(ImageFilter.GaussianBlur(6*S)); im.alpha_composite(glow)
    dr.ellipse([hand[0]-13*S,hand[1]-13*S,hand[0]+13*S,hand[1]+13*S], fill=(225,232,245,255))
    dr.ellipse([hand[0]-13*S,hand[1]-13*S,hand[0]+13*S,hand[1]+13*S], outline=(255,255,255,255), width=2*S)
    dr.text((hand[0]-4*S,hand[1]-7*S),'$',fill=(120,130,150,255))
    return im.resize((FW,FH), Image.LANCZOS)

def loyalist():
    im = Image.new('RGBA',(fw,fh),(0,0,0,0)); dr = ImageDraw.Draw(im)
    cx = fw*0.5; feet = fh-12*S; headY=40*S
    robe=(70,62,52,255); robeHi=(96,86,70,255); trim=(120,200,150,255); skin=(200,172,132,255)
    # robe (gentle A-line)
    dr.polygon([(cx-26*S,64*S),(cx+26*S,64*S),(cx+48*S,feet),(cx-48*S,feet)], fill=robe)
    dr.polygon([(cx-26*S,64*S),(cx+2*S,64*S),(cx-2*S,feet),(cx-34*S,feet)], fill=robeHi)
    dr.line([(cx-48*S,feet),(cx+48*S,feet)], fill=trim, width=4*S)            # green hem
    dr.line([(cx,64*S),(cx,feet)], fill=trim, width=3*S)                       # placket
    # coif + kindly face
    dr.ellipse([cx-22*S,headY-26*S,cx+22*S,headY+18*S], fill=(238,232,220,255)) # coif/hood (light)
    dr.ellipse([cx-16*S,headY-16*S,cx+16*S,headY+18*S], fill=skin)              # face
    dr.ellipse([cx-8*S,headY-2*S,cx-3*S,headY+3*S], fill=(60,46,40,255))        # eyes
    dr.ellipse([cx+3*S,headY-2*S,cx+8*S,headY+3*S], fill=(60,46,40,255))
    dr.arc([cx-7*S,headY+2*S,cx+7*S,headY+12*S], 20,160, fill=(120,80,70,255), width=2*S) # gentle smile
    # arm holding a candle (warm flame)
    sh=(cx-22*S,86*S); hand=(cx-44*S,120*S)
    dr.line([sh[0],sh[1],hand[0],hand[1]], fill=robe, width=13*S)
    dr.line([sh[0],sh[1],hand[0],hand[1]], fill=robeHi, width=6*S)
    dr.rectangle([hand[0]-4*S,hand[1]-24*S,hand[0]+4*S,hand[1]], fill=(232,226,210,255)) # candle
    glow = Image.new('RGBA',(fw,fh),(0,0,0,0)); gd=ImageDraw.Draw(glow)
    gd.ellipse([hand[0]-18*S,hand[1]-46*S,hand[0]+18*S,hand[1]-10*S], fill=(255,210,120,170))
    glow=glow.filter(ImageFilter.GaussianBlur(6*S)); im.alpha_composite(glow)
    dr.ellipse([hand[0]-5*S,hand[1]-34*S,hand[0]+5*S,hand[1]-22*S], fill=(255,236,170,255)) # flame
    dr.ellipse([hand[0]-2*S,hand[1]-32*S,hand[0]+2*S,hand[1]-25*S], fill=(255,255,235,255))
    return im.resize((FW,FH), Image.LANCZOS)

sheet = Image.new('RGBA',(FW*COLS, FH),(0,0,0,0))
sheet.paste(rival(), (0,0))
sheet.paste(loyalist(), (FW,0))
sheet.save('assets/fx/spy-sheet.png')
print('wrote assets/fx/spy-sheet.png', sheet.size)
