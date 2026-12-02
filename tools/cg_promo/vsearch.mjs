// Find the best preview-video stretch: start near a line of fish leading to a ring, run the autopilot frame-stepped (no screenshots),
// and score each try: many fish gathered in a row, then a clean cash-in at a ring, no cuts, a calm camera.
import {chromium} from 'playwright';import fs from 'fs';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));window.__go=1e9;});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?compat&rec=24&auto&debug&autoring='+(process.env.RING||12));
await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
const tick=async n=>{const n0=await p.evaluate(()=>window.__bn);await p.evaluate(n=>{window.__go=n},n);await p.waitForFunction(t=>window.__bn>=t,n0+n,{timeout:120000,polling:10});};
await p.evaluate(()=>window.__dbg.startDive(0));await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:300000});await p.evaluate(()=>{window.__go=0});
// candidates: for each open-water ring, fish 50-120 m out on either side of it; start 12 m before that fish, heading along the line to the ring
await p.evaluate(v=>{window.__SKIP=v},+(process.env.SKIP??-1));
const C=await p.evaluate(()=>{const D=window.__dbg,out=[];
  for(const [ri,R] of D.RINGS.entries()){if(R.cave||R.grotto||R.bonus||R.off||ri===+(window.__SKIP??-1))continue;
    for(let i=0;i<D.nW;i++){const fx=D.WF[i*4],fy=D.WF[i*4+1],fz=D.WF[i*4+2],dx=R.x-fx,dz=R.z-fz,d=Math.hypot(dx,dz);if(d<50||d>120)continue;
      const al=Math.abs((dx*R.nx+dz*R.nz)/d);if(al<.6)continue;  // roughly along the ring's axis, so the approach goes through it
      const ux=dx/d,uz=dz/d;out.push({ri,x:fx-ux*14,y:fy,z:fz-uz*12,yaw:Math.atan2(ux,uz),d:+d.toFixed(0)});}}
  // keep them spread out
  const pick=[];for(const c of out.sort(()=>Math.random()-.5)){if(pick.every(q=>Math.hypot(q.x-c.x,q.z-c.z)>18))pick.push(c);if(pick.length>=60)break;}return pick;});
console.log('candidates',C.length);const res=[];
for(const [k,c] of C.entries()){
  await p.evaluate(()=>window.__dbg.startDive(0));await p.evaluate(()=>{window.__go=0});
  await p.evaluate(c=>{const D=window.__dbg,G=D.G;G.st='play';G.x=c.x;G.y=c.y;G.z=c.z;G.yaw=c.yaw;G.aimY=c.yaw;G.aimP=0;G.v=15;D.tailPose(+(window.__T0||0),.5);G.goT=0;G.st='intro';},c);
  for(let w=0;w<240;w++){await tick(1);const f=await p.evaluate(()=>window.__perf);if(w>12&&f&&f.want-f.chunks<=1&&f.pend.every(x=>!x))break;}
  await p.evaluate(()=>{window.__dbg.G.st='play'});
  const s=[];let ok=true;
  for(let f=0;f<24*14;f+=6){await tick(6);s.push(await p.evaluate(()=>{const G=window.__dbg.G,c=window.__cam;return [G.n,G.cash,G.cuts,+c.p[1].toFixed(2),G.biggest]}));}
  const cashAt=s.findIndex(q=>q[1]>0),cuts=s[s.length-1][2],nAt=cashAt>0?s[cashAt-1][0]:0,cy=s.map(q=>q[3]);
  let jerk=0;for(let i=1;i<cy.length-1;i++)jerk+=Math.abs(cy[i+1]-2*cy[i]+cy[i-1]);
  const cutBefore=cashAt>0?s[cashAt][2]:cuts;
  let gap=0,run=0;for(let i=1;i<(cashAt>0?cashAt:s.length);i++){if(s[i][0]>s[i-1][0])run=0;else{run+=.25;gap=Math.max(gap,run);}}
  const r={k,...c,cashT:cashAt>0?+(cashAt*6/24).toFixed(1):null,nAt,cutBefore,maxGap:gap,jerk:+jerk.toFixed(1),tl:s.map(q=>q[0])};res.push(r);if(r.cashT)console.log(JSON.stringify({k:r.k,cashT:r.cashT,nAt:r.nAt,cut:r.cutBefore,gap:r.maxGap,jerk:r.jerk}));}
fs.writeFileSync(process.env.OUT,JSON.stringify(res));await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
