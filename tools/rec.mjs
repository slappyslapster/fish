// Deterministic gameplay recording for the CrazyGames preview video (landscape, then portrait, in one session).
// ?compat&rec=24&auto: the engine renders exactly one frame per __go tick at a fixed 1/24 s step; each finished blit is grabbed from the compat canvas.
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const FPS=24,N=+(process.env.N||432),PASSES=JSON.parse(process.env.PASSES||'[["L",1280,720],["P",720,1080]]'),EV=JSON.parse(fs.readFileSync('/tmp/ev.json','utf8'));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-features=WebGPUWatchdog']});
const p=await b.newPage({viewport:{width:PASSES[0][1],height:PASSES[0][2]},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
p.on('console',m=>{const t=m.text();if(/error|WGSL|lost/i.test(t))console.log('[c]',t.slice(0,200))});
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,prof:'pc',music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));window.__go=1e9;});
const t0=Date.now(),el=()=>((Date.now()-t0)/1000).toFixed(0);
const E=(f,a)=>Promise.race([p.evaluate(f,a),new Promise((_,r)=>setTimeout(()=>r(new Error('eval stall')),300000))]);
await p.goto(`file:///home/claude/dist/stream.html?compat&rec=${FPS}&auto&debug&dive=${process.env.DIVE||3}`);
await p.waitForFunction(()=>window.__ready,null,{timeout:3600000,polling:2000});console.log('menu',el());
await E(()=>{window.__dbg.startDive(+(new URLSearchParams(location.search).get('dive')||3))});
await p.waitForFunction(()=>window.__dbg.G.st==='intro',null,{timeout:3600000,polling:2000});console.log('dive',el());
await E(()=>{const G=window.__dbg.G;G.st='play';for(const id of ['#card','#hud','#hint','#tc','#pops','#lbls'])document.querySelector(id)&&(document.querySelector(id).style.visibility='hidden');});
const grab=async()=>{const n0=await E(()=>window.__bn);await E(()=>{window.__go=1});await p.waitForFunction(n=>window.__bn>n,n0,{timeout:900000,polling:200});
  return E(()=>document.getElementById('c2').toDataURL('image/png'))};
for(const [name,w,h] of PASSES){
  await p.setViewportSize({width:w,height:h});await E(()=>{window.__go=0});
  for(let i=0;i<8;i++)await grab();console.log('warm',name,el());   // settle the resize and the streamed world
  const OUT='/home/claude/vid/'+name;fs.mkdirSync(OUT,{recursive:true});
  for(let i=0;i<N;i++){ if(EV[i])await E(EV[i]);
    const d=await grab();fs.writeFileSync(`${OUT}/${String(i).padStart(4,'0')}.png`,Buffer.from(d.split(',')[1],'base64'));
    if(i%24==0)console.log(name,'frame',i,el(),await E(()=>{const G=window.__dbg.G;return JSON.stringify({n:G.n,v:+G.v.toFixed(1),y:+G.y.toFixed(1)})}));}
  console.log('pass done',name,el());}
await b.close();
