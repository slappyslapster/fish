// Ctrl+Shift+U (to the nearest locked grotto) and Ctrl+Shift+Y (all key fish), with and without ?debug.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
for(const q of ['?debug','']){const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});p.on('pageerror',e=>console.log('[pe]',e.message));
  await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html'+q);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(1500);
  await p.click('#mplay');await p.waitForFunction(()=>window.gameState().state==='play',null,{timeout:60000});await p.waitForTimeout(500);
  const pos0=await p.evaluate(()=>window.gameState().pos);await p.keyboard.press('Control+Shift+KeyU');await p.waitForTimeout(300);const pos1=await p.evaluate(()=>window.gameState().pos);
  await p.keyboard.press('Control+Shift+KeyY');await p.waitForTimeout(300);const keys=await p.evaluate(()=>window.gameState().keys);
  await p.waitForTimeout(3500);const st=await p.evaluate(()=>({secrets:window.gameState().secrets,pops:[...document.querySelectorAll('#pops i')].map(e=>e.textContent).filter(Boolean).slice(-3)}));
  await p.screenshot({path:`${process.env.OUT}/dbgkeys${q?'_debug':'_plain'}.png`});
  console.log(q||'(no ?debug)','moved:',Math.hypot(pos1[0]-pos0[0],pos1[2]-pos0[2]).toFixed(0)+' m','keys in tail:',JSON.stringify(keys),'after flying ahead 3.5 s:',JSON.stringify(st));await p.close();}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
