const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const SITE=path.resolve(__dirname,'../hadas-nails'),KIT=__dirname,OUT=process.argv[2];
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{const b=await chromium.launch();
for(const [name,vp] of [['desk',{width:1440,height:900}],['phone',{width:390,height:844}]]){
 const shots=[];
 for(let f=1;f<=6;f++){const p=await b.newPage({viewport:vp,deviceScaleFactor:1});
  await p.route(/^http:\/\/i\.local\//,r=>{const u=new URL(r.request().url()).pathname;const fl=u.startsWith('/site/')?path.join(SITE,u.slice(6)):path.join(KIT,u.slice(1));
   return fs.existsSync(fl)?r.fulfill({path:fl,contentType:CT[path.extname(fl)]||'application/octet-stream'}):r.fulfill({status:404})});
  await p.goto('http://i.local/intro-mock.html?f='+f);await p.waitForFunction(()=>document.title==='ready');await p.waitForTimeout(300);
  shots.push((await p.screenshot()).toString('base64'));await p.close();}
 const p=await b.newPage({viewport:{width:name==='desk'?2200:2200,height:400},deviceScaleFactor:1});
 const w=name==='desk'?700:340;
 await p.setContent(`<body style="margin:0;padding:30px;background:#2A1418;display:grid;grid-template-columns:repeat(${name==='desk'?3:6},${w}px);gap:24px;font:500 20px sans-serif;color:#F4E9EA;width:max-content">`+shots.map((s,i)=>`<div><div style="margin-bottom:8px">${i+1}</div><img style="width:${w}px;border-radius:14px;display:block" src="data:image/png;base64,${s}"></div>`).join('')+'</body>');
 await p.screenshot({path:path.join(OUT,'intro-'+name+'.png'),fullPage:true});await p.close();}
await b.close();})();
