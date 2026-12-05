/* numbered review boards: desktop and phone side by side, plus the extra sheets */
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const SITE=path.resolve(__dirname,'../hadas-nails')+'/',MK=process.argv[2],OUT=process.argv[3];fs.mkdirSync(OUT,{recursive:true});
const CT={'.html':'text/html','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const b64=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const BG='background:#E6DCDD;font:500 28px system-ui;color:#2A1418;margin:0;padding:36px;';
(async()=>{const b=await chromium.launch();
 async function sheet(file,html,w){const p=await b.newPage({viewport:{width:w||2000,height:600}});await p.setContent('<body style="'+BG+'width:max-content">'+html+'</body>');await p.waitForTimeout(300);await p.screenshot({path:path.join(OUT,file),fullPage:true});await p.close();}
 const S=[['hero','01'],['method','02'],['treat','03'],['compare','04'],['steps','05'],['work','06'],['book','07'],['foot','08']];
 for(const [s,n] of S){
  await sheet(n+'-'+s+'.png',`<div style="display:flex;gap:36px;align-items:flex-start"><div><div style="margin-bottom:12px">${n} · מחשב</div><img src="${b64(path.join(MK,s+'-desk.png'))}" style="width:1440px;display:block;border-radius:12px;box-shadow:0 20px 60px -30px rgba(0,0,0,.5)"></div><div><div style="margin-bottom:12px">${n} · טלפון</div><img src="${b64(path.join(MK,s+'-phone.png'))}" style="width:420px;display:block;border-radius:22px;box-shadow:0 20px 60px -30px rgba(0,0,0,.5)"></div></div>`);
 }
 /* steps: the four states of the one nail */
 const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,reducedMotion:'reduce'});
 await p.route(/^http:\/\/site\.local\//,r=>{const f=SITE+decodeURIComponent(new URL(r.request().url()).pathname.slice(1));return fs.existsSync(f)?r.fulfill({path:f,contentType:CT[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404})});
 await p.goto('http://site.local/index.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
 const st=[];for(let i=0;i<4;i++){await p.evaluate(i=>{HadasArt.steps.i=i;HadasArt.drawStep();document.getElementById('svNum').textContent='0'+(i+1);document.querySelectorAll('.sv-rail i').forEach((e,k)=>e.classList.toggle('on',k===i))},i);
  const el=await p.$('.steps-vis');await el.scrollIntoViewIfNeeded();await p.waitForTimeout(200);st.push((await el.screenshot()).toString('base64'));}
 await p.close();
 const T=['הודעה בוואטסאפ','הכנה','מבנה וצבע','ברק'];
 await sheet('09-steps-states.png','<div style="margin-bottom:16px">09 · האיור בסקשן התור משתנה בגלילה, שלב אחרי שלב</div><div style="display:flex;gap:30px">'+st.map((s,i)=>`<div style="text-align:center"><img src="data:image/png;base64,${s}" style="width:380px;display:block"><div style="margin-top:10px">0${i+1} ${T[i]}</div></div>`).join('')+'</div>');
 await sheet('10-intro-desktop.png',`<div style="margin-bottom:16px">10 · פתיחה במחשב, פריים אחרי פריים (בערך 6 שניות)</div><img src="${b64(path.join(MK,'intro-desk.png'))}" style="width:2000px;display:block">`);
 await sheet('11-intro-phone.png',`<div style="margin-bottom:16px">11 · פתיחה בטלפון</div><img src="${b64(path.join(MK,'intro-phone.png'))}" style="width:2000px;display:block">`);
 await sheet('12-menu-phone.png',`<div style="margin-bottom:16px">12 · התפריט בטלפון</div><img src="${b64(path.join(MK,'menu-phone.png'))}" style="width:420px;display:block;border-radius:22px">`,600);
 await sheet('13-product.png',`<div style="margin-bottom:16px">13 · בקבוק הלק בתלת ממד: סגור, פתוח, המכחול, ועל רקע כהה</div><img src="${b64(path.join(MK,'../prod.png'))}" style="width:1400px;display:block;border-radius:12px">`,1500);
 const A=SITE+'assets/';
 await sheet('14-icon-share.png',`<div style="margin-bottom:16px">14 · אייקון ותמונת שיתוף (וואטסאפ ואינסטגרם)</div><div style="display:flex;gap:40px;align-items:center"><img src="data:image/png;base64,${fs.readFileSync(A+'apple-touch-icon.png').toString('base64')}" style="width:180px;border-radius:40px"><img src="data:image/png;base64,${fs.readFileSync(A+'favicon-32.png').toString('base64')}" style="width:32px"><img src="data:image/jpeg;base64,${fs.readFileSync(A+'og.jpg').toString('base64')}" style="width:1200px;border-radius:12px"></div>`,1600);
 await b.close();})();
