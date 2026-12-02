// Fine-grained: terrain backlog every 100 ms from the PLAY click, and the game state, for old/new builds.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.addInitScript(()=>{localStorage.clear();localStorage.setItem('cs_set',JSON.stringify({q:0,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));});
await p.goto(process.env.URL);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(3000);
console.log('menu:',JSON.stringify(await p.evaluate(()=>{const f=window.__perf;return {chunks:f.chunks,want:f.want,pend:f.pend}})));
await p.click('#mplay');let line=[];
for(let i=0;i<(+process.env.NN||40);i++){await p.waitForTimeout(100);line.push(await p.evaluate(()=>{const f=window.__perf;return window.gameState().state[0]+':'+(f.want-f.chunks)+'/'+f.pend.reduce((a,b)=>a+b,0)}));}
console.log(process.env.TAG,line.join(' '));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
