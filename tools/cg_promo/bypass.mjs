// Try to sneak into every locked mesa grotto without its key: 33 straight-in approaches across and round each opening. Also screenshots.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto(process.env.URL+'?debug');await p.waitForFunction(()=>window.__ready,null,{timeout:120000});
for(const d of [0,1,2]){await p.evaluate(d=>window.__dbg.startDive(d),d);await p.waitForFunction(()=>window.__dbg.G.st==='play',null,{timeout:120000});
  await p.addStyleTag({content:'#hint,#toast{display:none!important}'});
  const gs=await p.evaluate(()=>window.__dbg.GROT.map((g,i)=>({i,cave:g.cave,lock:g.lock,mouths:g.mouths||null,p1:g.pts[1],p4:g.pts[4],p0:g.pts[0],p5:g.pts[5]})).filter(g=>!g.cave&&(g.lock===1||g.lock===2)));
  for(const g of gs){const kind=g.lock===2?'gold door':'cyan veil';
    const ms=g.mouths?g.mouths:[null,null];
    const info=ms.map((M,k)=>M?`mouth${k}: ${Math.hypot(M.p[0]-(k?g.p4:g.p1)[0],M.p[2]-(k?g.p4:g.p1)[2]).toFixed(1)} m from old point, opening r ${M.r.toFixed(1)}`:`mouth${k}: n/a`).join(' | ');
    let tries=0,through=0;
    for(const [k,M] of ms.entries()){ // the axis: for the old build (no mouths) use the old geometry
      const P=M?M.p:(k?g.p4:g.p1), O=k?g.p5:g.p0, n=M?M.n:(()=>{const x=P[0]-O[0],y=P[1]-O[1],z=P[2]-O[2],l=Math.hypot(x,y,z);return [x/l,y/l,z/l]})(), R=M?M.r:9;
      const v=[n[2],0,-n[0]],lv=Math.hypot(v[0],v[2])||1;v[0]/=lv;v[2]/=lv;const w=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];
      const offs=[[0,0]];for(const fr of [.4,.75,1,1.15])for(let a=0;a<8;a++)offs.push([fr*R*Math.cos(a*Math.PI/4),fr*R*Math.sin(a*Math.PI/4)]);
      for(const [ov,ow] of offs){tries++;
        const st=[P[0]-n[0]*6+v[0]*ov+w[0]*ow,P[1]-n[1]*6+v[1]*ov+w[1]*ow,P[2]-n[2]*6+v[2]*ov+w[2]*ow];
        const deep=await p.evaluate(([st,n,P,RIN])=>new Promise(res=>{const D=window.__dbg,G=D.G;G.n=0;G.x=st[0];G.y=st[1];G.z=st[2];G.yaw=Math.atan2(n[0],n[2]);G.aimY=G.yaw;G.aimP=Math.asin(Math.max(-1,Math.min(1,n[1])));G.vy=0;G.stun=0;let mx=-99;const t0=performance.now();
          const iv=setInterval(()=>{const dx=G.x-P[0],dy=G.y-P[1],dz=G.z-P[2],s=dx*n[0]+dy*n[1]+dz*n[2],rad=Math.hypot(dx-n[0]*s,dy-n[1]*s,dz-n[2]*s);if(rad<RIN)mx=Math.max(mx,s);if(performance.now()-t0>1800){clearInterval(iv);res(mx);}},30);}),[st,n,P,M&&M.open?M.open+1:9]);
        if(deep>3)through++;}}
    // screenshot: camera 14 m out from mouth 0, looking at it
    const M=ms[0];if(M){await p.evaluate(M=>{const G=window.__dbg.G;G.st='pause';const c=[M.p[0]-M.n[0]*16,M.p[1]+2,M.p[2]-M.n[2]*16],dx=M.p[0]-c[0],dy=M.p[1]-c[1],dz=M.p[2]-c[2],l=Math.hypot(dx,dy,dz);window.__camOv={p:c,yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};document.querySelectorAll('.scr').forEach(e=>e.classList.add('hide'));},M);
      await p.waitForTimeout(900);await p.screenshot({path:`${process.env.OUT}/${process.env.TAG}_door_d${d+1}_${g.i}.png`});await p.evaluate(()=>{window.__camOv=null;window.__dbg.G.st='play'});}
    console.log(`${process.env.TAG} dive ${d+1} ${kind}: got through without the key on ${through}/${tries} tries | ${info}`);}}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
