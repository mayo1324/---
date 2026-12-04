/* Playwright QA: node qa.js <site folder> [mob|desk] [intro]
   Serves the site through page.route (file:// blocks fonts), screenshots every screen, checks overflow and console errors. */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P=path.resolve(process.argv[2]||'.')+'/', mode=process.argv[3]||'mob', intro=process.argv[4]==='intro';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const b=await chromium.launch();
 const vp=mode==='mob'?{width:390,height:844}:mode==='se'?{width:375,height:667}:{width:1440,height:900};
 const pg=await b.newPage({viewport:vp});
 pg.on('console',m=>{if(m.type()==='error')console.log('console error:',m.text())});
 pg.on('pageerror',e=>console.log('page error:',e.message));
 /* if the CDN is blocked where you run this, set LIBS to a folder holding gsap.min.js, ScrollTrigger.min.js and lenis.min.js */
 if(process.env.LIBS)await pg.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//,r=>{const n=r.request().url().split('/').pop();return r.fulfill({path:path.join(process.env.LIBS,n),contentType:'application/javascript'})});
 await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
 await pg.goto('http://site.local/index.html');
 if(intro){let last=0;for(const t of [700,1500,2300,3200,3900,4600,6400]){await pg.waitForTimeout(t-last);last=t;await pg.screenshot({path:`qa_${mode}_intro_${t}.png`});}}
 else{
  /* skip the intro: set the key main.js uses for it (INTRO_KEY, default bar-intro) */
  await pg.evaluate(k=>sessionStorage.setItem(k,'1'),process.env.INTRO_KEY||'bar-intro');
  await pg.reload();await pg.waitForTimeout(3000);
  console.log('scrollWidth',await pg.evaluate(()=>document.documentElement.scrollWidth),'viewport',vp.width);
  const H=await pg.evaluate(()=>document.documentElement.scrollHeight);
  let i=0;for(let y=0;y<H;y+=vp.height*0.85){await pg.mouse.wheel(0,i?vp.height*0.85:0);await pg.waitForTimeout(1600);await pg.screenshot({path:`qa_${mode}_${String(i++).padStart(2,'0')}.png`});}
  await pg.evaluate(()=>document.getElementById('lang').click());await pg.waitForTimeout(1500);
  const he=await pg.evaluate(()=>(document.body.innerText.match(/[֐-׿]+/g)||[]).filter(w=>w!=='עב'));
  console.log('Hebrew left in English mode:',he.length?he.slice(0,20):'none');
 }
 await b.close();
})();
