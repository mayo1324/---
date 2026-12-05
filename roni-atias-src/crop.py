from PIL import Image, ImageDraw, ImageFilter
import json
U='/root/.claude/uploads/473d3a53-e268-50f7-8d0c-3db6be57e65e/'
F={'a':'3fb8a7ca','b':'a59f8602','c':'8d80f2c0'}
T=json.load(open('tiles.json'))
P=[('lash-brown','a22',.55,.5,.8),('brow-soft','a23',.5,.4,.8),('lash-lift','b11',.5,.3,.78),('microblading','b21',.5,.58,.74),('lash-blue','b22',.5,.32,.78),('brow-spoolie','b33',.45,.36,.8),('lash-green','a33',.5,.3,.8),('brow-define','b43',.45,.55,.76),('lash-hazel','a31',.5,.3,.8),('brow-face','a12',.48,.52,.8)]
import os;os.makedirs('../roni-atias/images',exist_ok=True)
sheet=Image.new('RGB',(5*250,2*250),'#EFE7E3')
for i,(n,t,fx,fy,fs) in enumerate(P):
  l,tp,r,b=T[t]; im=Image.open(U+F[t[0]]+'-image.png').convert('RGB').crop((l,tp,r,b))
  w,h=im.size; s=w*fs; cx,cy=w*fx,h*fy
  x0=min(max(0,cx-s/2),w-s); y0=min(max(0,cy-s/2),h-s)
  c=im.crop((round(x0),round(y0),round(x0+s),round(y0+s))).resize((600,600),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,40,2))
  c.save(f'../roni-atias/images/{n}.jpg',quality=86)
  m=Image.new('L',(230,230),0);ImageDraw.Draw(m).ellipse((0,0,229,229),fill=255)
  sheet.paste(c.resize((230,230)),((i%5)*250+10,(i//5)*250+10),m)
sheet.save('shots/gallery.jpg')
