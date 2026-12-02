// Deterministic recording: ?compat&rec=24&auto -> one frame per __go tick at 1/24 s; grab from compat canvas c2.
import {chromium} from 'playwright';import fs from 'fs';
const [NAME,W,H,N,DIVE]=[process.env.NAME,+process.env.W,+process.env.H,+process.env.N,+(process.env.DIVE||0)];
const OUT=process.env.OUT+'/'+NAME;fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.addInitScript(()=>{localStorage.setItem('cs_set',JSON.stringify({q:2,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0}));localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:1,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));window.__go=1e9;});
await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html?compat&rec=24&auto&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:300000});
await p.evaluate(d=>window.__dbg.startDive(d),DIVE);
await p.waitForFunction(()=>window.__dbg.G.st==='intro',null,{timeout:300000});
const hide=()=>p.evaluate(()=>{for(const id of ['#card','#hud','#hint','#tc','#pops','#lbls','#toast'])document.querySelectorAll(id).forEach(e=>e.style.visibility='hidden');document.body.style.cursor='none';});
await p.evaluate(()=>{window.__dbg.G.st='play'});await hide();
const grab=async()=>{const n0=await p.evaluate(()=>window.__bn);await p.evaluate(()=>{window.__go=1});await p.waitForFunction(n=>window.__bn>n,n0,{timeout:60000,polling:5});
  return p.evaluate(()=>document.getElementById('c2').toDataURL('image/png'))};
await p.evaluate(()=>{window.__go=0});
for(let i=0;i<10;i++)await grab();
const log=[];
for(let i=0;i<N;i++){const d=await grab();fs.writeFileSync(`${OUT}/${String(i).padStart(4,'0')}.png`,Buffer.from(d.split(',')[1],'base64'));
  if(i%12==0){const s=await p.evaluate(()=>{const G=window.__dbg.G;return {i:0,n:G.n,sc:G.score,y:+G.y.toFixed(1),st:G.st}});s.i=i;log.push(s);if(i%96==0)console.log(JSON.stringify(s));await hide();}}
fs.writeFileSync(OUT+'.log.json',JSON.stringify(log));
console.log('done',NAME);await Promise.race([b.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(0);
