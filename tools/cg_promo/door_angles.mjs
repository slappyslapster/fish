import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
await p.evaluate(()=>window.__dbg.startDive(0));await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});await p.addStyleTag({content:'#hint,#toast,#hud{display:none!important}'});
for(const [tag,side,back,up] of [['front',0,16,2],['left',14,14,3],['right',-14,14,3],['far',0,40,6]]){
  await p.evaluate(([side,back,up])=>{const D=window.__dbg,G=D.G,g=D.GROT.find(t=>!t.cave&&t.lock===2),M=g.mouths[0];G.st='pause';G.x=M.p[0]-M.n[0]*60;G.z=M.p[2]-M.n[2]*60;G.y=M.p[1];const s=[M.n[2],0,-M.n[0]];
    const c=[M.p[0]-M.n[0]*back+s[0]*side,M.p[1]+up,M.p[2]-M.n[2]*back+s[2]*side],dx=M.p[0]-c[0],dy=M.p[1]-c[1],dz=M.p[2]-c[2],l=Math.hypot(dx,dy,dz);window.__camOv={p:c,yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};document.querySelectorAll('.scr').forEach(e=>e.classList.add('hide'));},[side,back,up]);
  await p.waitForTimeout(1100);await p.screenshot({path:`${process.env.OUT}/ang_${tag}.png`});}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
