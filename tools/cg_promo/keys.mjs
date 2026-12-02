// Play-test each locked mesa grotto: bounce off without the key, fetch the key fish, fly in again, reach the secret pearl.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[1,1,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
const fly=(x,y,z,yaw)=>p.evaluate(([x,y,z,yaw])=>{const G=window.__dbg.G;G.x=x;G.y=y;G.z=z;G.yaw=yaw;G.aimY=yaw;G.aimP=0;G.vy=0;G.climb=0;},[x,y,z,yaw]);
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});await p.addStyleTag({content:'#hint{display:none!important}'});
  const N=await p.evaluate(()=>window.__dbg.GROT.length);
  for(let gi=0;gi<N;gi++){const g=await p.evaluate(i=>{const t=window.__dbg.GROT[i];return {cave:t.cave,lock:t.lock,p0:t.pts[0],p1:t.pts[1],pp:t.pp,open:t.open}},gi);if(g.cave)continue;
    const kind=['open','door (gold key)','veil (cyan key)','jellies (no key)'][[0,2,1,3].indexOf(g.lock)]||g.lock;const yaw=Math.atan2(g.p1[0]-g.p0[0],g.p1[2]-g.p0[2]);
    const tryIn=async()=>{await fly(g.p0[0],g.p0[1],g.p0[2],yaw);await p.waitForTimeout(4500);return p.evaluate(i=>{const t=window.__dbg.GROT[i];return t.open},gi);};
    const without=g.lock===3?null:await tryIn();
    await p.screenshot({path:`${process.env.OUT}/grotto_d${d+1}_${gi}_${g.lock}.png`});
    let gotKey=null;if(g.lock===1||g.lock===2){const want=g.lock===2?2:0;const k=await p.evaluate(w=>{const K=window.__dbg.KEYS.find(k=>k.t===w&&!k.taken);return K&&[K.x,K.y,K.z]},want);
      if(k){await fly(k[0]-6,k[1],k[2],Math.PI/2);await p.waitForTimeout(1500);gotKey=await p.evaluate(w=>window.__dbg.KEYS.some(k=>k.t===w&&k.taken===1),want);}}
    const opened=await tryIn();
    // swim to the secret pearl
    const s0=await p.evaluate(()=>window.gameState().secrets);await fly(g.pp[0]-2,g.pp[1],g.pp[2],Math.PI/2);await p.waitForTimeout(700);const s1=await p.evaluate(()=>window.gameState().secrets);
    console.log(`dive ${d+1} mesa grotto ${gi}: ${kind} | without key: ${without===null?'n/a':without?'OPEN (wrong)':'stays shut'} | key picked up: ${gotKey===null?'n/a':gotKey} | after: ${opened?'open':'SHUT'} | secret pearl: ${s0} -> ${s1}`);}}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
