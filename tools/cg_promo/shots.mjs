// Promo stills: pause the dive, pose a long glowfish tail, fixed camera relative to the swimmer.
import {chromium} from 'playwright';import fs from 'fs';
const SHOTS=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),OUT=process.argv[3],DIVE=+(process.env.DIVE||0),SWIM=+(process.env.SWIM||0);
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:1,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(d=>window.__dbg.startDive(d),DIVE);
await p.waitForFunction(()=>['intro','play'].includes(window.__dbg.G.st),null,{timeout:300000});
let last=null;for(const s of SHOTS){if(s.same&&last)s.pos=[last.x,last.y,last.z],s.yaw=last.yaw;
  await p.setViewportSize({width:s.w,height:s.h});
  await p.evaluate(s=>{const G=window.__dbg.G;window.__camOv=null;G.st='play';if(s.pos){G.x=s.pos[0];G.y=s.pos[1];G.z=s.pos[2];}if(s.yaw!=null)G.yaw=s.yaw;},s);
  if(s.lm){await p.evaluate(()=>{window.__dbg.G.st='play'});for(let k=0;k<s.lm;k++){await p.keyboard.press('Control+Shift+KeyL');await p.waitForTimeout(150);}
    const q=await p.evaluate(()=>{const G=window.__dbg.G;return [G.x,G.y,G.z]});s.pos=[q[0]+(s.dx||0),q[1],q[2]+(s.dz||0)];s.yaw=s.yawSet??-Math.PI/2;}
  await p.waitForTimeout(s.settle||2500);
  const info=await p.evaluate(s=>{const D=window.__dbg,G=D.G;if(s.pos){G.x=s.pos[0];G.y=s.pos[1];G.z=s.pos[2];G.yaw=s.yaw;}G.y=s.dy!=null?D.A.hS(G.x,G.z,1)+s.dy:G.y;D.tailPose(s.n??34,s.bend??1);G.st='pause';G.flapPh=s.flap??1.2;
    const sy=Math.sin(G.yaw),cy=Math.cos(G.yaw),[f,r,u]=s.cam,cx=G.x+sy*f+cy*r,cyy=G.y+u,cz=G.z+cy*f-sy*r;const [lf,lr,lu]=s.look,tx=G.x+sy*lf+cy*lr,ty=G.y+lu,tz=G.z+cy*lf-sy*lr;
    const dx=tx-cx,dy=ty-cyy,dz=tz-cz,l=Math.hypot(dx,dy,dz);window.__camOv={p:[cx,cyy,cz],yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};
    if(s.hide){G.x+=3000;G.z+=3000;G.n=0;}document.querySelectorAll('#card,#hud,#hint,#tc,#pops,#lbls,#toast,#pause,.scr').forEach(e=>e.style.visibility='hidden');return {x:G.x,y:G.y,z:G.z,yaw:G.yaw,ground:D.A.hS(G.x,G.z,1)}},s);
  await p.waitForTimeout(1200);
  await p.screenshot({path:OUT+'/'+s.name+'.png'});last=info;console.log(s.name,JSON.stringify(info));
}
await b.close();
