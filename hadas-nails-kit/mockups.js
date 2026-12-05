/* Static mockups: node mockups.js <site> <outdir> [only]
   Every section at 390 and 1440, the open phone menu. No motion, no intro. */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const P=path.resolve(process.argv[2])+'/', OUT=path.resolve(process.argv[3]); fs.mkdirSync(OUT,{recursive:true});
const only=process.argv[4];
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const SECS=[['hero','#top'],['method','#method'],['treat','#treatments'],['compare','#why'],['steps','#steps'],['work','#work'],['book','#book'],['foot','footer']];
(async()=>{
 const b=await chromium.launch();
 for(const [name,vp] of [['phone',{width:390,height:844}],['desk',{width:1440,height:900}]]){
  const pg=await b.newPage({viewport:vp,deviceScaleFactor:2,reducedMotion:'reduce'});
  pg.on('pageerror',e=>console.log('page error:',e.message));
  pg.on('console',m=>{if(m.type()==='error')console.log('console:',m.text())});
  await pg.route(/^http:\/\/site\.local\//,r=>{const f=P+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'})});
  await pg.goto('http://site.local/index.html');
  await pg.evaluate(()=>{document.documentElement.classList.remove('js');document.querySelector('.skip').style.display='none'});
  await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(1200);
  await pg.evaluate(()=>window.HadasArt&&HadasArt.drawAll());await pg.waitForTimeout(400);
  console.log(name,'scrollWidth',await pg.evaluate(()=>document.documentElement.scrollWidth));
  for(const [s,sel] of SECS){
   if(only&&only!==s)continue;
   await pg.evaluate(h=>{document.getElementById('nav').style.visibility=h?'':'hidden'},s==='hero');
   const el=await pg.$(sel);await el.scrollIntoViewIfNeeded();await pg.waitForTimeout(300);
   if(s==='hero'){await pg.evaluate(()=>scrollTo(0,0));await pg.waitForTimeout(200);}
   await el.screenshot({path:path.join(OUT,`${s}-${name}.png`)});
  }
  if(name==='phone'&&(!only||only==='menu')){
   await pg.evaluate(()=>{scrollTo(0,0);document.getElementById('nav').style.visibility='';document.getElementById('sheet').classList.add('open');document.getElementById('scrim').classList.add('on')});
   await pg.waitForTimeout(500);await pg.screenshot({path:path.join(OUT,'menu-phone.png')});
  }
  await pg.close();
 }
 await b.close();
})();
