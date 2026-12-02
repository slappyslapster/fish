// Preview-video recording: frame-stepped (?rec=24) autopilot run from a start found by vsearch.mjs (a line of fish, then a ring).
// Page screenshots so the HUD and score pops are in the video; tips (#hint) and achievement/daily banners (#toast) are hidden.
import {chromium} from 'playwright';import fs from 'fs';
const [NAME,W,H,N]=[process.env.NAME,+process.env.W,+process.env.H,+process.env.N];const OUT=process.env.OUT+'/'+NAME;fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));window.__go=1e9;});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?compat&rec=24&auto&debug&autoring='+(process.env.RING||12));
await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(()=>window.__dbg.startDive(0));
await p.waitForFunction(()=>['intro','play'].includes(window.__dbg.G.st),null,{timeout:300000});
await p.addStyleTag({content:'#hint,#toast{display:none!important}*{cursor:none!important}'});
const tick=async n=>{const n0=await p.evaluate(()=>window.__bn);await p.evaluate(n=>{window.__go=n},n);await p.waitForFunction(t=>window.__bn>=t,n0+n,{timeout:120000,polling:10});};
const START=JSON.parse(process.env.START);
await p.evaluate(c=>{window.__go=0;const D=window.__dbg,G=D.G;G.st='play';G.x=c.x;G.y=c.y;G.z=c.z;G.yaw=c.yaw;G.aimY=c.yaw;G.aimP=0;G.v=15;D.tailPose(0,.5);G.goT=0;G.st='intro';},START);
// hold still (chase camera at the start) until the terrain round it is built, then swim
for(let w=0;w<240;w++){await tick(1);const f=await p.evaluate(()=>window.__perf);if(w>12&&f&&f.want-f.chunks<=1&&f.pend.every(x=>!x))break;}
await p.evaluate(()=>{window.__dbg.G.st='play';document.querySelector('#load').classList.add('hide');document.querySelector('#hud').classList.remove('dim');});  // what goPlay() does on screen (tips stay hidden)
const t0=await p.evaluate(()=>window.__dbg.G.t);

let lastT=await p.evaluate(()=>window.__dbg.G.t),bad=[];
for(let i=0;i<N;i++){await tick(1);{const t=await p.evaluate(()=>[window.__dbg.G.t,window.__dbg.G.st]);if(Math.abs(t[0]-lastT-1/24)>1e-4)bad.push(i+':'+t[1]+':'+(t[0]-lastT).toFixed(4));lastT=t[0];}await p.screenshot({path:`${OUT}/${String(i).padStart(4,'0')}.png`});
  if(i%48==0)console.log(NAME,i,await p.evaluate(()=>{const G=window.__dbg.G;return JSON.stringify({n:G.n,sc:G.score})}));}
if(bad.length){console.log('NOT REAL TIME on',bad.length,'frames, e.g.',bad.slice(0,8).join(' '));process.exitCode=3;}
const t1=await p.evaluate(()=>window.__dbg.G.t);console.log('done',NAME,'frames',N,'game seconds',(t1-t0).toFixed(3),'video seconds at 24 fps',(N/24).toFixed(3));await Promise.race([b.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(0);
