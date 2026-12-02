// Mouse capture: click to capture, lose it (pause), resume by button and by P, a refused request, then click again.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.addInitScript(()=>{window.__plog=[];const t0=performance.now();document.addEventListener('pointerlockchange',()=>window.__plog.push(((performance.now()-t0)/1000).toFixed(1)+'s '+(document.pointerLockElement?'CAPTURED':'released')));document.addEventListener('pointerlockerror',e=>window.__plog.push(((performance.now()-t0)/1000).toFixed(1)+'s '+(e.isTrusted?'browser REFUSED':'(simulated refusal)')));});
await p.goto(process.env.URL);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(1200);
await p.click('#mplay');await p.waitForFunction(()=>window.gameState().state==='play',null,{timeout:60000});await p.waitForTimeout(600);
const locked=()=>p.evaluate(()=>!!document.pointerLockElement),st=()=>p.evaluate(()=>window.gameState().state),log=[];
await p.mouse.click(640,400);await p.waitForTimeout(1200);log.push('click: '+(await locked()?'captured':'NOT captured'));
await p.waitForTimeout(1800);await p.evaluate(()=>document.exitPointerLock());await p.waitForTimeout(400);log.push('capture lost -> '+await st());
if(await st()==='pause')await p.click('#cb button');await p.waitForTimeout(600);log.push('Resume button -> '+await st()+', '+(await locked()?'captured':'not captured'));
await p.waitForTimeout(1800);await p.evaluate(()=>document.exitPointerLock());await p.waitForTimeout(400);log.push('capture lost again -> '+await st());
await p.keyboard.press('KeyP');await p.waitForTimeout(600);log.push('P key -> '+await st()+', '+(await locked()?'captured':'not captured'));
// the browser refuses a request (as Chrome does right after the player presses Esc): fire the error, then click a bit later
await p.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();});await p.waitForTimeout(300);if(await st()==='pause')await p.keyboard.press('KeyP');
await p.evaluate(()=>document.dispatchEvent(new Event('pointerlockerror')));await p.waitForTimeout(1500);
await p.mouse.click(640,400);await p.waitForTimeout(600);log.push('after a refused request, click -> '+(await locked()?'captured':'NOT captured (never comes back)'));
console.log(process.env.TAG+':\n  '+log.join('\n  ')+'\n  browser events: '+(await p.evaluate(()=>window.__plog.join(' | '))));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
