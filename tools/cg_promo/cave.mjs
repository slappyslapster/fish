// Into the first cave system at a given quality (debug jump once play has started); terrain backlog + screenshots inside.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.addInitScript(q=>{localStorage.clear();localStorage.setItem('cs_set',JSON.stringify({q,music:0,sfx:0,sens:1,inv:0,gs:1,ft:0,free:1,tc:0,qUser:1}));localStorage.setItem('cs_setv','2');localStorage.setItem('cs_profAuto',JSON.stringify({pick:'pc',ms:8,was:'pc'}));localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));},+process.env.QQ);
await p.goto(process.env.URL);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(2500);
await p.click('#mplay');for(let i=0;i<80;i++){const st=await p.evaluate(()=>window.gameState().state);if(st==='play')break;if(st==='intro'&&await p.evaluate(()=>!document.querySelector('#card').classList.contains('hide'))){await p.waitForTimeout(2000);await p.click('#cb button');}await p.waitForTimeout(250);}
await p.waitForTimeout(1500);await p.keyboard.press('Control+Shift+KeyC');const line=[];
for(let i=0;i<16;i++){await p.waitForTimeout(250);line.push(await p.evaluate(()=>{const f=window.__perf;return (f.want-f.chunks)+'/'+f.pend.reduce((a,b)=>a+b,0)}));if(i===3||i===12)await p.screenshot({path:`${process.env.OUT}/cave_${process.env.TAG}_${i}.png`});}
console.log(process.env.TAG,'in cave, missing/pending every 0.25 s:',line.join(' '));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
