import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});
  console.log('dive',d+1,JSON.stringify(await p.evaluate(()=>window.__dbg.GROT.filter(g=>!g.cave&&(g.lock===1||g.lock===2)).map(g=>{const P=g.pts,len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const tot=len(P[0],P[1])+len(P[1],P[2]),tot2=len(P[5],P[4])+len(P[4],P[3]);
    return g.mouths.map((M,k)=>M?{k,depthFromOutside:+len(k?P[5]:P[0],M.p).toFixed(1),of:+(k?tot2:tot).toFixed(1),toChamber:+len(M.p,k?P[3]:P[2]).toFixed(1),doorR:+M.r.toFixed(1),open:+M.open.toFixed(1),distBetweenDoors:+len(g.mouths[0].p,g.mouths[1].p).toFixed(1)}:null)}))));}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
