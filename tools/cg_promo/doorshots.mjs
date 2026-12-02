// Every gold door and cyan veil, both mouths, from 16 m out (screenshots only).
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
const files=[];
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});await p.addStyleTag({content:'#hint,#toast,#hud{display:none!important}'});
  const L=await p.evaluate(()=>window.__dbg.GROT.map((g,i)=>[i,g.cave,g.lock]).filter(x=>!x[1]&&(x[2]===1||x[2]===2)).map(x=>x[0]));
  for(const gi of L)for(const k of [0,1]){await p.evaluate(([gi,k])=>{const D=window.__dbg,G=D.G,M=D.GROT[gi].mouths[k];if(!M)return;G.st='pause';G.x=M.p[0]-M.n[0]*40;G.z=M.p[2]-M.n[2]*40;G.y=M.p[1];const c=[M.p[0]-M.n[0]*16,M.p[1]+2,M.p[2]-M.n[2]*16],dx=M.p[0]-c[0],dy=M.p[1]-c[1],dz=M.p[2]-c[2],l=Math.hypot(dx,dy,dz);window.__camOv={p:c,yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};document.querySelectorAll('.scr').forEach(e=>e.classList.add('hide'));},[gi,k]);
    await p.waitForTimeout(1100);const f=`${process.env.OUT}/ds_d${d+1}_${gi}_${k}.png`;await p.screenshot({path:f});files.push(f);}
  await p.evaluate(()=>{window.__camOv=null});}
console.log(files.join(' '));await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
