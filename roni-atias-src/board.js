/* numbered mockup boards: each section, desktop and phone side by side */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P=path.resolve('../roni-atias')+'/';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
async function open(b,w,dsf){const pg=await b.newPage({viewport:{width:w,height:w<800?844:900},deviceScaleFactor:dsf});
 pg.on('pageerror',e=>console.log('page error:',e.message));
 await pg.route(/^https:\/\//,r=>r.abort());
 await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
 await pg.goto('http://site.local/index.html');await pg.waitForFunction(()=>[...document.images].filter(i=>i.getAttribute('src')).every(i=>i.complete&&i.naturalWidth>0),null,{timeout:20000}).catch(()=>console.log('img timeout'));await pg.evaluate(()=>Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode().catch(()=>{}))));await pg.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)});await pg.waitForTimeout(1800);return pg;}
async function boxes(pg){return pg.evaluate(()=>{const sh=s=>{const c=s.querySelector(':scope>canvas.seam');return c?c.getBoundingClientRect().height:0};
 return [...document.querySelectorAll('main>section, footer')].map(s=>{const r=s.getBoundingClientRect();const top=r.top+scrollY-sh(s);return {y:Math.max(0,top),h:r.height+(r.top+scrollY-Math.max(0,top))}})});}
(async()=>{
 const out=process.argv[2]||'boards';fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch();
 const d=await open(b,1440,2), m=await open(b,390,2);
 const bd=await boxes(d), bm=await boxes(m);
 const names=process.argv[3]?JSON.parse(process.argv[3]):null;
 for(let i=0;i<bd.length;i++){
   await d.screenshot({path:`${out}/_d${i}.png`,fullPage:true,clip:{x:0,y:bd[i].y,width:1440,height:bd[i].h}});
   await m.screenshot({path:`${out}/_m${i}.png`,fullPage:true,clip:{x:0,y:bm[i].y,width:390,height:bm[i].h}});
 }
 await m.click('#menuBtn');await m.waitForTimeout(900);await m.screenshot({path:`${out}/_menu.png`});
 await b.close();
})();
