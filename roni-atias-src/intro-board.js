/* six frames of the opening, phone and desktop, numbered on one board each */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const ROOT=path.resolve(__dirname,'..')+'/';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const FR=JSON.parse(fs.readFileSync(ROOT+'roni-atias/assets/tw-frames.json'));
const S=[
 {cap:'הפינצטה נכנסת מלמעלה ומסתובבת באוויר, פס אור עובר על המתכת',s:{frame:'tw-spin-05',dy:-.1,g:.55,n:14,lift:1}},
 {cap:'נפתחת ונסגרת פעם אחת, בעדינות',s:{frame:'tw-open-3',n:36,lift:1}},
 {cap:'נוחתת באלכסון, והגבה מצטיירת שערה אחרי שערה',s:{frame:'tw-closed',rest:1,brow:.42,n:55}},
 {cap:'הגבה מושלמת, והפינצטה מסדרת את הקצה',s:{frame:'tw-closed',rest:1,brow:1,n:74}},
 {cap:'הכותרת עולה מילה אחרי מילה, ואחריה הכפתורים',s:{frame:'tw-closed',rest:1,brow:1,words:3.4,n:90}},
 {cap:'הכל מתכווץ למקום שלו במסך הראשון, והאתר ממשיך',s:{frame:'tw-closed',rest:1,brow:1,words:5,cta:1,n:100,fin:1,nav:1,restAt:.5}}
];
(async()=>{
 const b=await chromium.launch();
 for(const [W,H,tag] of [[390,844,'m'],[1440,900,'d']]){
  const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});
  p.on('pageerror',e=>console.log('page error:',e.message));
  await p.route(/^https:\/\//,r=>r.abort());
  await p.route(/^http:\/\/x\.local\//,r=>{const f=ROOT+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
  for(let i=0;i<S.length;i++){
   await p.goto('http://x.local/roni-atias-src/intro-board.html');await p.evaluate(()=>document.fonts.ready);
   await p.evaluate(([fr,s])=>{FR=fr;render(s);},[FR,S[i].s]);
   await p.evaluate(()=>new Promise(r=>{const im=document.getElementById('tw');im.complete?r():im.onload=r;}));await p.waitForTimeout(250);
   await p.screenshot({path:`${__dirname}/intro-shots/${tag}${i+1}.png`});
  }
  await p.close();
 }
 await b.close();
 fs.writeFileSync(__dirname+'/intro-shots/caps.json',JSON.stringify(S.map(x=>x.cap)));
})();
