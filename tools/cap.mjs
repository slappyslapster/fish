// usage: node cap.mjs <html> <outdir> <posesJSON> [w h]
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const [,,html,out,posesArg,W='2560',H='1440']=process.argv;
const poses=JSON.parse(fs.readFileSync(posesArg,'utf8'));
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-features=WebGPUWatchdog']});
const p=await b.newPage({viewport:{width:+W,height:+H},deviceScaleFactor:1});
const seen=new Set();p.on('console',m=>{const t=m.text();const k=t.slice(0,120);if(seen.has(k))return;seen.add(k);if(/error|WGSL|GPU|mesh|BENCH|PROG/i.test(t))console.log('[page]',t.slice(0,500))});
p.on('pageerror',e=>{console.log('[pageerror]',e.message);process.exit(2)});
const t0=Date.now();
await p.goto('file://'+html+'?cap&w='+W+'&h='+H+(process.env.LOD?'&lod='+process.env.LOD:'')+(process.env.EXTRA||'')+(process.env.DBG?'&dbg='+process.env.DBG:''));
await p.waitForFunction(()=>window.__ready||/WebGPU|lost/.test(document.getElementById('o').textContent),null,{timeout:3600000,polling:2000});
console.log('init s',(Date.now()-t0)/1000, JSON.stringify(await p.evaluate(()=>window.__info)));
for(const [i,ps] of poses.entries()){
  const t1=Date.now();

  await p.evaluate(a=>a.bench!==undefined?window.RB(a.bench,a.w,a.h):window.R(a.t,...a.p,a.yaw,a.pitch,a.w,a.h),{...ps,w:ps.w||+W,h:ps.h||+H});
  const name=ps.name||String(i).padStart(4,'0');
  const du=await p.evaluate(()=>window.SNAP());fs.writeFileSync(`${out}/${name}.png`,Buffer.from(du.split(',')[1],'base64'));
  console.log('frame',name,(Date.now()-t1)/1000+'s');
}
await b.close();
