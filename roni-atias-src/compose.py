from PIL import Image, ImageDraw, ImageFont
import sys,glob
F='/home/user/---/roni-atias/fonts/'
def font(sz):
    try: return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',sz)
    except: return ImageFont.load_default()
out=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 8
BG=(214,207,203)
for i in range(n):
    d=Image.open(f'boards/_d{i}.png'); m=Image.open(f'boards/_m{i}.png')
    pad=80; top=150
    W=d.width+m.width+pad*3; H=max(d.height,m.height)+top+pad
    b=Image.new('RGB',(W,H),BG); dr=ImageDraw.Draw(b)
    b.paste(d,(pad,top)); b.paste(m,(pad*2+d.width,top))
    dr.text((pad,40),f'{i+1:02d}',fill=(42,27,30),font=font(80))
    dr.text((pad+200,70),'DESKTOP 1440',fill=(90,75,78),font=font(34))
    dr.text((pad*2+d.width,70),'PHONE 390',fill=(90,75,78),font=font(34))
    s=2400/W; b=b.resize((2400,round(H*s)),Image.LANCZOS)
    b.save(f'{out}/{i+1:02d}.jpg',quality=88)
m=Image.open('boards/_menu.png'); b=Image.new('RGB',(m.width+160,m.height+230),BG); dr=ImageDraw.Draw(b)
b.paste(m,(80,150)); dr.text((80,40),f'{n+1:02d}',fill=(42,27,30),font=font(80)); dr.text((280,70),'PHONE MENU',fill=(90,75,78),font=font(34))
b.save(f'{out}/{n+1:02d}.jpg',quality=88)
