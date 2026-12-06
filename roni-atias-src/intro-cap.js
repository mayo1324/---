/* capture the real opening at set times, phone and desktop, onto one strip each */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P=path.resolve(__dirname,'../roni-atias')+'/';
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const TS=(process.env.T||'0.25,0.8,1.45,2.3,3.0,3.9,4.5,5.6').split(','),T=TS.map(Number);
const OUT=process.env.OUT||'/tmp/claude-0/s/703107179319/scratchpad/cap';
(async()=>{fs.mkdirSync(OUT,{recursive:true});
 const b=await chromium.launch();
 for(const [W,H,tag] of (process.env.ONLY==='d'?[[1440,900,'d']]:process.env.ONLY==='m'?[[390,844,'m']]:[[390,844,'m'],[1440,900,'d']])){
  const pg=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
  const errs=[];pg.on('pageerror',e=>errs.push(e.stack));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await pg.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//,r=>{const n=r.request().url().split('/').pop();return r.fulfill({path:path.join(process.env.LIBS,n),contentType:'application/javascript'})});
  await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
  await pg.clock.install();
  await pg.goto('http://site.local/index.html');
  await pg.clock.runFor(+(process.env.WAIT||1800)); // fonts + frames
  await pg.waitForTimeout(400);
  let t0=0;
  for(const [i,t] of T.entries()){await pg.clock.runFor(Math.round((t-t0)*1000));t0=t;await pg.waitForTimeout(120);await pg.screenshot({path:`${OUT}/${tag}_${TS[i]}.png`});}
  if(errs.length)console.log(tag,'errors:',errs.slice(0,5));
  await pg.close();
 }
 await b.close();
})();
