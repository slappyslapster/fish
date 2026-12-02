// Same run as the preview recording, logging swimmer and camera height every frame (no screenshots).
import {chromium} from 'playwright';import fs from 'fs';
const N=+(process.env.N||460),URL=process.env.URL||'file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));window.__go=1e9;});
await p.goto(URL+'?compat&rec=24&auto&debug');await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(()=>window.__dbg.startDive(0));await p.waitForFunction(()=>['intro','play'].includes(window.__dbg.G.st),null,{timeout:300000});
const tick=async n=>{const n0=await p.evaluate(()=>window.__bn);await p.evaluate(n=>{window.__go=n},n);await p.waitForFunction(t=>window.__bn>=t,n0+n,{timeout:120000,polling:10});};
await p.evaluate(()=>{window.__go=0;const D=window.__dbg,G=D.G;G.st='play';
  const Rs=D.RINGS.filter(r=>r.m===2&&!r.cave&&!r.grotto&&!r.bonus&&!r.off);let best=null;
  for(const R of Rs)for(const sgn of [1,-1]){let ok=0;for(let d=6;d<=90;d+=4){const x=R.x-R.nx*d*sgn,z=R.z-R.nz*d*sgn;if(D.sdf(x,R.y,z)<4||D.hardDist(x,R.y,z)<4||D.A.hS(x,z,1)>R.y-4)break;ok=d;}if(!best||ok>best.ok)best={R,sgn,ok};}
  const {R,sgn}=best,d=Math.min(85,best.ok);G.x=R.x-R.nx*d*sgn;G.z=R.z-R.nz*d*sgn;G.y=R.y;G.yaw=Math.atan2(R.nx*sgn,R.nz*sgn);G.aimY=G.yaw;G.aimP=0;G.v=18;D.tailPose(34,.8);});
await tick(24);const rows=[];
for(let i=0;i<N;i++){await tick(1);rows.push(await p.evaluate(()=>{const G=window.__dbg.G,c=window.__cam;return [+G.y.toFixed(2),+G.vy.toFixed(2),+(G.climb||0).toFixed(2),+c.p[1].toFixed(2),+c.pitch.toFixed(3)]}));}
fs.writeFileSync(process.env.OUT,JSON.stringify(rows));console.log('ok');await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
