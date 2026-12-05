const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const SITE=path.resolve(__dirname,'..')+'/';const OUT=process.argv[2];
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch();
for(const [n,vp,dsf] of [['d',{width:1440,height:900},1],['m',{width:390,height:844},2]]){const pg=await b.newPage({viewport:vp,deviceScaleFactor:dsf});
 await pg.route(/^http:\/\/site\.local\//,r=>{const f=SITE+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));return r.fulfill({path:f,contentType:CT[path.extname(f)]})});
 for(let f=1;f<=6;f++){await pg.goto('http://site.local/_src/mock-intro.html?f='+f);await pg.waitForFunction(()=>document.title==='ready');await pg.waitForTimeout(300);await pg.screenshot({path:`${OUT}/${n}${f}.png`});}
 await pg.close()}await b.close()})();
