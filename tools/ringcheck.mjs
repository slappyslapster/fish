// Verifies every ring in the fixed dives sits wholly in open water: no part above the surface, in the ground or in rock.
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-features=WebGPUWatchdog']});
const p=await b.newPage({viewport:{width:480,height:270}});
p.on('pageerror',e=>console.log('[pe]',e.message));p.on('console',m=>{const t=m.text();if(/ring dropped|error/i.test(t))console.log('[c]',t.slice(0,200))});
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:0,prof:'pc',music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));});
const t0=Date.now();await p.goto('file:///home/claude/dist/stream.html?compat&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:3600000,polling:2000});console.log('menu',(Date.now()-t0)/1000);
for(const di of (process.env.DIVES||'0,1,2').split(',').map(Number)){
  await p.evaluate(di=>{window.__dbg.G.st='x';window.__dbg.startDive(di)},di);
  await p.waitForFunction(()=>window.__dbg.G.st==='intro',null,{timeout:3600000,polling:3000});
  const r=await p.evaluate(()=>{const D=window.__dbg,{sdf,hardDist,gy}=D,out=[];let n=0;
    for(const R of D.RINGS){if(R.grotto||R.m===3)continue;n++;const e=R.rad*1.05+.2,tb=.16+.05*R.rad,sx=-R.nz,sz=R.nx;let top=-1e9,worst=1e9,gr=1e9,hd=1e9;
      for(let k=0;k<96;k++){const a=k/96*6.2832;for(let j=0;j<8;j++){const bb=j/8*6.2832,rr=R.rad+Math.cos(bb)*tb,px=R.x+sx*Math.cos(a)*rr+R.nx*Math.sin(bb)*tb,py=R.y+Math.sin(a)*rr,pz=R.z+sz*Math.cos(a)*rr+R.nz*Math.sin(bb)*tb;
        top=Math.max(top,py);worst=Math.min(worst,sdf(px,py,pz));const h=hardDist(px,py,pz);hd=Math.min(hd,h);if(h>4)gr=Math.min(gr,py-gy(px,pz));}}
      if(top>-.5||worst<.2||hd<.1||gr<.2)out.push({x:R.x|0,z:R.z|0,y:+R.y.toFixed(1),rad:R.rad,m:R.m,top:+top.toFixed(2),sdf:+worst.toFixed(2),hard:+hd.toFixed(2),ground:+gr.toFixed(2)});}
    return {n,bad:out}});
  console.log('dive',di,'rings',r.n,'bad',r.bad.length,JSON.stringify(r.bad),(Date.now()-t0)/1000);
}
await b.close();
