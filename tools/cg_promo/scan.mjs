// Scan a dive for hero-shot spots: terrain rising behind the camera's view, camera and manta in open water. Then render the top candidates.
import {chromium} from 'playwright';import fs from 'fs';
const DIVE=+process.env.DIVE, OUT=process.env.OUT, TOP=+(process.env.TOP||24), H=+(process.env.H||9);
const CAM=[5,-3,-2.5], LOOK=[-3,0,1.2];
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(d=>window.__dbg.startDive(d),DIVE);
await p.waitForFunction(()=>['intro','play'].includes(window.__dbg.G.st),null,{timeout:300000});
const cands=await p.evaluate(({CAM,LOOK,H})=>{const D=window.__dbg,hS=(x,z)=>D.A.hS(x,z,1),sdf=D.sdf,hd=D.hardDist,res=[];
 const geo=(x,z,yaw)=>{const sy=Math.sin(yaw),cy=Math.cos(yaw),my=hS(x,z)+H;const P=([f,r,u])=>[x+sy*f+cy*r,my+u,z+cy*f-sy*r];return {m:[x,my,z],c:P(CAM),t:P(LOOK)}};
 for(let x=-420;x<=420;x+=24)for(let z=-420;z<=420;z+=24){if(Math.hypot(x,z)>400)continue;for(let k=0;k<8;k++){const yaw=k/8*Math.PI*2,g=geo(x,z,yaw),[cx,cyy,cz]=g.c;
  if(cyy>-4||g.m[1]>-4)continue; if(hS(cx,cz)>cyy-2)continue; if(sdf(cx,cyy,cz)<2.5||hd(cx,cyy,cz)<2.5)continue;
  let blocked=false;for(let u=0;u<=1;u+=.2){const q=[cx+(g.m[0]-cx)*u,cyy+(g.m[1]-cyy)*u,cz+(g.m[2]-cz)*u];if(sdf(...q)<1.2||hd(...q)<1.2||hS(q[0],q[2])>q[1]-1)blocked=true;}if(blocked)continue;
  const dx=g.t[0]-cx,dz=g.t[2]-cz,az=Math.atan2(dx,dz);let sc=0,mx=0,near=0;
  for(let a=-6;a<=6;a++){const aa=az+a*.09;let best=-1;for(let d=12;d<=170;d+=6){const px=cx+Math.sin(aa)*d,pz=cz+Math.cos(aa)*d;let h=hS(px,pz);
     if(sdf(px,h+6,pz)<3)h+=8; const e=Math.atan2(h-cyy,d);if(e>best)best=e;if(d<40&&h-cyy>-1)near++;}
   const deg=best*57.3;sc+=Math.max(0,Math.min(deg,22))-Math.max(0,deg-30)*2;mx=Math.max(mx,deg);}
  res.push({x,z,yaw,sc:sc/13,mx,near});}}
 return res.sort((a,b)=>b.sc-a.sc);},{CAM,LOOK,H});
console.log('cands',cands.length,JSON.stringify(cands.slice(0,5)));
const pick=[];for(const c of cands){if(pick.length>=TOP)break;if(pick.every(q=>Math.hypot(q.x-c.x,q.z-c.z)>60))pick.push(c);}
fs.writeFileSync(OUT+'/cands_'+DIVE+'.json',JSON.stringify(pick));
let i=0;for(const c of pick){
 await p.evaluate(c=>{const D=window.__dbg,G=D.G;window.__camOv=null;G.st='play';G.x=c.x;G.z=c.z;G.y=D.A.hS(c.x,c.z,1)+9;G.yaw=c.yaw;},c);
 await p.waitForTimeout(900);
 await p.evaluate(({c,CAM,LOOK,H})=>{const D=window.__dbg,G=D.G;G.x=c.x;G.z=c.z;G.y=D.A.hS(c.x,c.z,1)+H;G.yaw=c.yaw;D.tailPose(34,1.4);G.st='pause';G.flapPh=1.2;
  const sy=Math.sin(G.yaw),cy=Math.cos(G.yaw),[f,r,u]=CAM,cx=G.x+sy*f+cy*r,cyy=G.y+u,cz=G.z+cy*f-sy*r;const [lf,lr,lu]=LOOK,tx=G.x+sy*lf+cy*lr,ty=G.y+lu,tz=G.z+cy*lf-sy*lr;
  const dx=tx-cx,dy=ty-cyy,dz=tz-cz,l=Math.hypot(dx,dy,dz);window.__camOv={p:[cx,cyy,cz],yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};
  document.querySelectorAll('#card,#hud,#hint,#tc,#pops,#lbls,#toast,#pause,.scr').forEach(e=>e.style.visibility='hidden');},{c,CAM,LOOK,H});
 await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/d${DIVE}_${String(i).padStart(2,'0')}.png`});i++;}
console.log('done');await Promise.race([b.close(),new Promise(r=>setTimeout(r,4000))]);process.exit(0);
