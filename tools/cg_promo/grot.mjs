// Per dive: grottos (secret chambers), cave systems, key fish and secret pearls as the game builds them.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto(process.env.URL+'?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>['intro','play'].includes(window.__dbg.G.st),null,{timeout:120000});await p.waitForTimeout(1500);
  console.log(process.env.TAG,'dive',d+1,JSON.stringify(await p.evaluate(()=>{const D=window.__dbg;return {grottos:D.GROT.length,inCaves:D.GROT.filter(g=>g.cave).length,mesaGrottos:D.GROT.filter(g=>!g.cave).map(g=>['open','veil/cyan','door/gold','jellies'][g.lock]),keys:D.KEYS.map(k=>['cyan','violet','gold'][k.t]),keyDist:D.KEYS.map(k=>Math.round(Math.min(...D.GROT.filter(g=>g.lock&&g.lock!==3).map(g=>Math.hypot(g.x-k.x,g.z-k.z))))),caveSystems:D.CSYS.map(c=>c.segs.length+' segs'),rings:D.RINGS.length,jellies:D.JEL.length}})));}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
