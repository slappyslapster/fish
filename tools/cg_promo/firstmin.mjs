import {chromium} from 'playwright';
const OUT=process.argv[2];
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const ctx=await b.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1});const p=await ctx.newPage();
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/lumentide_endless.html');
await p.waitForFunction(()=>window.gameState&&window.gameState().state==='menu',null,{timeout:60000});await p.waitForTimeout(1500);
await p.screenshot({path:OUT+'/00_menu.png'});await p.click('#mplay');
const t0=Date.now();
for(const t of [4,12,25,45,60]){await p.waitForTimeout(t*1000-(Date.now()-t0));
 const s=await p.evaluate(()=>({gs:window.gameState(),hint:document.querySelector('#hint')?.innerText}));
 console.log(t+'s',JSON.stringify(s).slice(0,300));await p.screenshot({path:OUT+`/${String(t).padStart(2,'0')}s.png`});}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
