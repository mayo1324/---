const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:900}});
const A=path.resolve('../roni-atias/assets/');
fs.writeFileSync(A+'/_v.html',`<body style="margin:0;display:flex;gap:40px;padding:30px;background:#EFE7E3"><div style="background:#2A1B1E;padding:20px;border-radius:20px"><img src="tweezers-closed.webp" style="height:800px"></div><img src="tweezers-open.webp" style="height:800px"><img src="tweezers-closed.webp" style="height:800px;transform:rotate(-30deg)"></body>`);
await p.goto('file://'+A+'/_v.html');await p.waitForTimeout(500);await p.screenshot({path:'shots/tw.png'});fs.unlinkSync(A+'/_v.html');await b.close();})();
