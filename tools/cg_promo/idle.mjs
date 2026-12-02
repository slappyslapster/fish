// Start a dive, press Swim, give no input; log swimmer/camera vs terrain each second and screenshot.
import {chromium} from 'playwright';import fs from 'fs';
const DIVE=+(process.env.DIVE||1),OUT=process.env.OUT,SECS=+(process.env.SECS||25),URL=process.env.URL||'file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[1,1,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));});
await p.goto(URL);await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(d=>window.__dbg.startDive(d),DIVE);
await p.waitForFunction(()=>window.__dbg.G.st==='play'||(window.__dbg.G.st==='intro'&&!document.querySelector('#card').classList.contains('hide')),null,{timeout:300000});
if(await p.evaluate(()=>window.__dbg.G.st)==='intro')await p.evaluate(()=>document.querySelector('#cb button').click());
for(let s=0;s<SECS;s++){await p.waitForTimeout(1000);
  const r=await p.evaluate(()=>{const D=window.__dbg,G=D.G,A=D.A;const c=window.__camP||null;return {st:G.st,t:+G.t.toFixed(1),y:+G.y.toFixed(1),gy:+D.gy(G.x,G.z).toFixed(1),top:+A.hS(G.x,G.z,1).toFixed(1),sdf:+D.sdf(G.x,G.y,G.z).toFixed(1),vy:+G.vy.toFixed(1),aimP:+(G.aimP||0).toFixed(2)}});
  console.log(s,JSON.stringify(r)); if(s%5==4)await p.screenshot({path:`${OUT}/idle_d${DIVE}_${s}.png`});}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
