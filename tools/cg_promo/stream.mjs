// Player-style start of dive 1 (PLAY, and Swim! on builds with the briefing card); samples the renderer's terrain backlog for 25 s.
import {chromium} from 'playwright';import fs from 'fs';
const [URL,Q,TAG]=[process.env.URL,+process.env.QQ,process.env.TAG];
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.addInitScript(q=>{localStorage.clear();localStorage.setItem('cs_set',JSON.stringify({q,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));},Q);
await p.goto(URL);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(3000);
await p.click(process.env.BTN||'#mplay');const t0=Date.now();
// old builds: dismiss the briefing card like a player would after reading it (~3 s)
for(let i=0;i<80;i++){const st=await p.evaluate(()=>window.gameState().state);if(st==='play')break;if(st==='intro'&&await p.evaluate(()=>!document.querySelector('#card').classList.contains('hide'))){await p.waitForTimeout(3000);await p.click('#cb button');break;}await p.waitForTimeout(250);}
const tp=Date.now();if(process.env.CAVE){await p.keyboard.press('Control+Shift+KeyC');}await p.keyboard.down('KeyA');const rows=[];
for(let i=0;i<50;i++){await p.waitForTimeout(500);if(i===20){await p.keyboard.up('KeyA');await p.keyboard.down('KeyD');}
  const r=await p.evaluate(()=>{const f=window.__perf||{};return {st:window.gameState().state,chunks:f.chunks,want:f.want,pend:f.pend,fps:f.fps&&+f.fps.toFixed(0)}});rows.push(r);
  if([3,10,30].includes(i))await p.screenshot({path:`${process.env.OUT}/strm_${TAG}_${i}.png`});}
await p.keyboard.up('KeyD');
const lag=rows.map(r=>(r.want||0)-(r.chunks||0)),pd=rows.map(r=>r.pend?r.pend.reduce((a,b)=>a+b,0):0);
console.log(TAG,'card/load wait before play',((tp-t0)/1000).toFixed(1)+'s','| missing chunks max',Math.max(...lag),'mean',(lag.reduce((a,b)=>a+b,0)/lag.length).toFixed(1),'| pending jobs max',Math.max(...pd),'mean',(pd.reduce((a,b)=>a+b,0)/pd.length).toFixed(1),'| at 0.5s/2s/5s/10s missing',[0,3,9,19].map(i=>lag[i]).join('/'),'pending',[0,3,9,19].map(i=>pd[i]).join('/'),'| fps',rows[25].fps);
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
