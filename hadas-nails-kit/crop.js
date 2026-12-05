/* crops gallery photos out of the Instagram grid screenshots: [name, file, x, y, w, h] */
const {chromium}=require('playwright');const fs=require('fs');
const U='/root/.claude/uploads/1b64b8e2-9565-51fd-ac69-4eddcde07fde/';
const A=U+'77f75e49-image.png',B=U+'d978d407-image.png',C=U+'b8095cfb-image.png';
const L=[
 ['red-french',A,4,1349,298,398],
 ['lilac-french',A,621,1349,298,398],
 ['nude-glitter',B,4,374,298,400],
 ['nude-ombre',B,621,374,298,400],
 ['bow-french',B,313,850,298,334],
 ['floral-french',B,313,1262,298,332],
 ['lace-french',B,621,1262,250,332],
 ['dot-french',B,313,1604,298,392],
 ['cobalt',C,4,880,298,330],
 ['white-french',B,4,1604,298,392],
];
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const K=1179/923;for(let [n,f,x,y,w,h] of L){x*=K;y*=K;w*=K;h*=K;
 const url=await p.evaluate(async([src,x,y,w,h])=>{const im=new Image();im.src=src;await im.decode();
  const k=900/h,c=document.createElement('canvas');c.width=Math.round(w*k);c.height=900;const g=c.getContext('2d');g.imageSmoothingQuality='high';
  g.drawImage(im,x,y,w,h,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.86);},['data:image/png;base64,'+fs.readFileSync(f).toString('base64'),x,y,w,h]);
 fs.writeFileSync('images/'+n+'.jpg',Buffer.from(url.split(',')[1],'base64'));console.log(n);}
await b.close();})();
