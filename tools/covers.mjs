// Promo captures from the real game: Kelp Plains, manta with a glowing tail, fixed cameras per aspect.
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const CMD='/tmp/cov_cmd.json';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-features=WebGPUWatchdog']});
const p=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
p.on('console',m=>{const t=m.text();if(/error|GPU|WGSL/i.test(t))console.log('[c]',t.slice(0,200))});
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,prof:'pc',music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));});
const t0=Date.now();
await p.goto('file:///home/claude/dist/stream.html?compat&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});console.log('menu',(Date.now()-t0)/1000);
await p.evaluate(()=>window.__dbg.startDive(3));
await p.waitForFunction(()=>window.__dbg.G.st==='intro',null,{timeout:1800000,polling:2000});console.log('dive',(Date.now()-t0)/1000);
const fr=()=>p.evaluate(()=>window.__fr());
const waitFrames=async n=>{const f0=await fr();while((await fr())<f0+n)await p.waitForTimeout(500)};
while(true){if(!fs.existsSync(CMD)){await p.waitForTimeout(1000);continue}const shots=JSON.parse(fs.readFileSync(CMD,'utf8'));fs.unlinkSync(CMD);if(shots==='quit')break;
for(const s of shots){
  await p.setViewportSize({width:s.w,height:s.h});
  await p.evaluate(s=>{const D=window.__dbg,G=D.G;G.st='play';if(s.pos){G.x=s.pos[0];G.z=s.pos[2];G.y=s.pos[1];}if(s.yaw!=null)G.yaw=s.yaw;},s);
  await waitFrames(3);
  await p.evaluate(s=>{const D=window.__dbg,G=D.G;D.tailPose(s.n||34,s.bend||1);G.st='pause';G.flapPh=s.flap||1.2;
    const sy=Math.sin(G.yaw),cy=Math.cos(G.yaw),[f,r,u]=s.cam,cx=G.x+sy*f+cy*r,cyy=G.y+u,cz=G.z+cy*f-sy*r;const [lf,lr,lu]=s.look,tx=G.x+sy*lf+cy*lr,ty=G.y+lu,tz=G.z+cy*lf-sy*lr;
    const dx=tx-cx,dy=ty-cyy,dz=tz-cz,l=Math.hypot(dx,dy,dz);window.__camOv={p:[cx,cyy,cz],yaw:Math.atan2(dx,dz),pitch:Math.asin(dy/l)};
    for(const id of ['#card','#hud','#hint'])document.querySelector(id)&&(document.querySelector(id).style.visibility='hidden');},s);
  await waitFrames(4);
  await p.screenshot({path:'/home/claude/covers/'+s.name+'.png'});console.log('shot',s.name,(Date.now()-t0)/1000);
}}
await b.close();
