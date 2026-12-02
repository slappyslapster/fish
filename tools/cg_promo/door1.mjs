import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
await p.evaluate(()=>window.__dbg.startDive(0));await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});
const info=await p.evaluate(()=>{const D=window.__dbg,g=D.GROT.find(t=>!t.cave),M=null;return {lock:g.lock,p0:g.pts[0].map(v=>+v.toFixed(1)),p1:g.pts[1].map(v=>+v.toFixed(1)),p2:g.pts[2].map(v=>+v.toFixed(1)),lr:g.lr||9,top:+D.A.hS(g.pts[1][0],g.pts[1][2],1).toFixed(1),floorAtMouth:+D.gy(g.pts[1][0],g.pts[1][2]).toFixed(1),sdfMouth:+D.sdf(...g.pts[1].slice(0,3)).toFixed(1),hardMouth:+D.hardDist(...g.pts[1].slice(0,3)).toFixed(1),sdfOut:+D.sdf(...g.pts[0].slice(0,3)).toFixed(1)}});
console.log(JSON.stringify(info));
const k=await p.evaluate(()=>{const K=window.__dbg.KEYS.find(k=>k.t===2);return [K.x,K.y,K.z]});
await p.evaluate(k=>{const G=window.__dbg.G;G.x=k[0]-6;G.y=k[1];G.z=k[2];G.yaw=Math.PI/2;G.aimY=G.yaw;G.aimP=0;},k);await p.waitForTimeout(1500);
const g=info,yaw=Math.atan2(g.p1[0]-g.p0[0],g.p1[2]-g.p0[2]);
await p.evaluate(([g,yaw])=>{const G=window.__dbg.G;G.x=g.p0[0];G.y=g.p0[1];G.z=g.p0[2];G.yaw=yaw;G.aimY=yaw;G.aimP=0;},[g,yaw]);
for(let i=0;i<14;i++){await p.waitForTimeout(250);console.log(JSON.stringify(await p.evaluate(()=>{const D=window.__dbg,G=D.G,t=D.GROT.find(t=>!t.cave),m=t.pts[1];return {d:+Math.hypot(G.x-m[0],G.y-m[1],G.z-m[2]).toFixed(1),dy:+(G.y-m[1]).toFixed(1),n:G.n,key:D.KEYS.filter(k=>k.t===2).map(k=>k.taken).join(''),open:t.open}})));}
await p.screenshot({path:process.env.OUT+'/door1.png'});
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
