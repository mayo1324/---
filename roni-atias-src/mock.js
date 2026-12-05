/* static mockup shots: node mock.js <width> <out> [full|sections] */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P=path.resolve('../roni-atias')+'/';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const w=+process.argv[2], out=process.argv[3], mode=process.argv[4]||'full', scale=+(process.argv[5]||1);
 const b=await chromium.launch();
 const pg=await b.newPage({viewport:{width:w,height:w<800?844:900},deviceScaleFactor:scale});
 pg.on('pageerror',e=>console.log('page error:',e.message));
 pg.on('console',m=>{if(m.type()==='error')console.log('console:',m.text())});
 await pg.route(/^https:\/\//,r=>r.abort());
 await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
 await pg.goto('http://site.local/index.html');await pg.waitForTimeout(1800);
 console.log('scrollWidth',await pg.evaluate(()=>document.documentElement.scrollWidth));
 if(mode==='full'){await pg.screenshot({path:out,fullPage:true});}
 else if(mode==='menu'){await pg.click('#menuBtn');await pg.waitForTimeout(900);await pg.screenshot({path:out});}
 else {
   const secs=await pg.evaluate(()=>[...document.querySelectorAll('main>section, footer')].map(s=>{const r=s.getBoundingClientRect();return {id:s.id||s.className,y:r.top+scrollY,h:r.height}}));
   console.log(JSON.stringify(secs));
 }
 await b.close();
})();
