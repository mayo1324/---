const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P='/home/user/---/roni-atias/';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const b=await chromium.launch();const w=+process.env.W||390;
 const pg=await b.newPage({viewport:{width:w,height:w<500?844:900}});
 pg.on('pageerror',e=>console.log('page error:',e.message));
 await pg.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//,r=>r.fulfill({path:path.join(process.env.LIBS,r.request().url().split('/').pop()),contentType:'application/javascript'}));
 await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]})});
 await pg.goto('http://site.local/index.html');await pg.evaluate(()=>sessionStorage.setItem('roni-intro','1'));await pg.reload();await pg.waitForTimeout(2500);
 const ys=(process.env.YS||'').split(',').filter(Boolean).map(Number);
 for(const y of ys){await pg.evaluate(y=>window.scrollTo(0,y),y);await pg.waitForTimeout(1800);await pg.screenshot({path:`dbg_${w}_${y}.png`});}
 if(process.env.EV) console.log(await pg.evaluate(process.env.EV));
 await b.close();})();
