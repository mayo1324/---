/* Mockup shots: node shoot.js <out dir> <width> [query] ; writes full.png and one png per section */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const SITE=path.resolve(__dirname,'..')+'/', OUT=path.resolve(process.argv[2]), W=+process.argv[3]||390, Q=process.argv[4]||'';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{fs.mkdirSync(OUT,{recursive:true});
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:W,height:W<800?844:900},deviceScaleFactor:W<800?2:1});
 pg.on('pageerror',e=>console.log('page error:',e.message));pg.on('console',m=>{if(m.type()==='error')console.log('console:',m.text())});
 await pg.route(/^https:\/\//,r=>r.abort());
 await pg.route(/^http:\/\/site\.local\//,r=>{let p=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));if(p==='main.js')p='_src/mock-main.js';const f=SITE+p;
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
 await pg.goto('http://site.local/index.html'+Q);await pg.waitForFunction(()=>document.title==='ready',null,{timeout:20000});await pg.waitForTimeout(500);
 console.log('scrollWidth',await pg.evaluate(()=>document.documentElement.scrollWidth));
 if(process.argv[5]==='viewport'){await pg.screenshot({path:OUT+'/view.png'});await b.close();return}
 await pg.screenshot({path:OUT+'/full.png',fullPage:true});
 const secs=await pg.evaluate(()=>[...document.querySelectorAll('main>section,footer')].map(s=>{const r=s.getBoundingClientRect();return[s.id||s.className.split(' ')[0],r.top+scrollY,r.height]}));
 const H=await pg.evaluate(()=>document.documentElement.scrollHeight);
 for(const [id,top,h] of secs){await pg.screenshot({path:`${OUT}/${id}.png`,fullPage:true,clip:{x:0,y:Math.max(0,top-30),width:W,height:Math.min(h+90,H-Math.max(0,top-30))}})}
 await b.close();})();
