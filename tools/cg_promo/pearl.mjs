import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.goto(process.env.URL+'?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});
  console.log(process.env.TAG,'dive',d+1,JSON.stringify(await p.evaluate(()=>window.__dbg.GROT.filter(g=>!g.cave).map(g=>{const R=window.__dbg.RINGS.find(q=>q.grotto===g);return R?{lock:g.lock,pearlFromRingCentre:+Math.hypot(g.pp[0]-R.x,g.pp[1]-R.y,g.pp[2]-R.z).toFixed(2),ringR:R.rad}:{lock:g.lock,ring:'none'}}))));
  if(d===1){await p.addStyleTag({content:'#hint,#toast,#hud{display:none!important}'});
    await p.evaluate(()=>{const D=window.__dbg,G=D.G,g=D.GROT.find(t=>!t.cave&&t.lock===1),R=D.RINGS.find(q=>q.grotto===g);g.open=true;G.st='pause';G.x=R.x+R.nx*30;G.z=R.z+R.nz*30;G.y=R.y;const c=[R.x-R.nx*9,R.y+.5,R.z-R.nz*9],dx=R.x-c[0],dy=R.y-c[1],dz=R.z-c[2],l=Math.hypot(dx,dy,dz);window.__camOv={p:c,yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};document.querySelectorAll('.scr').forEach(e=>e.classList.add('hide'));});
    await p.waitForTimeout(1200);await p.screenshot({path:`${process.env.OUT}/pearl_${process.env.TAG}.png`});await p.evaluate(()=>{window.__camOv=null});}}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
