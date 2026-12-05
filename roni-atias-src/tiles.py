from PIL import Image, ImageDraw
U='/root/.claude/uploads/473d3a53-e268-50f7-8d0c-3db6be57e65e/'
k=1179/923
cols=[(0,305),(309,613),(617,923)]
S={'a':('3fb8a7ca',[375,785,1195,1605],[780,1190,1600,2000]),'b':('a59f8602',[360,761,1171,1581],[757,1167,1577,1990]),'c':('8d80f2c0',[1260,1669],[1665,2000])}
sheet=Image.new('RGB',(3*300,12*300),'white');d=ImageDraw.Draw(sheet);i=0
tiles={}
for key,(f,tops,bots) in S.items():
  im=Image.open(U+f+'-image.png').convert('RGB')
  for r,(t,b) in enumerate(zip(tops,bots)):
    for c,(l,rr) in enumerate(cols):
      box=tuple(round(v*k) for v in (l,t,rr,b)); tile=im.crop(box); name=f'{key}{r+1}{c+1}'; tiles[name]=box
      th=tile.resize((290,round(290*tile.size[1]/tile.size[0])))
      x,y=(i%3)*300,(i//3)*300; sheet.paste(th.crop((0,0,290,290)),(x,y)); d.rectangle((x,y,x+60,y+24),fill='white'); d.text((x+4,y+4),name+' '+str(tile.size),fill='black'); i+=1
sheet.crop((0,0,900,((i+2)//3)*300)).save('shots/tiles.jpg',quality=80)
import json;json.dump(tiles,open('tiles.json','w'))
