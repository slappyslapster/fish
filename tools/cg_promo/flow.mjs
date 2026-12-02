// Player-style checks on the built page: one click to play, hints, auto-pause on blur, Endless HUD, and the no-WebGPU screen.
import {chromium} from 'playwright';
const OUT=process.env.OUT,BASE='file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
async function page(w,h,opts={}){const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,...opts});const p=await ctx.newPage();p.errs=[];p.logs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>p.logs.push(m.type()+': '+m.text().slice(0,120)));if(opts.init)await p.addInitScript(opts.init);return p;}
// 1. fresh player: PLAY is one click into gameplay
{const p=await page(1280,720);await p.goto(BASE);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(1500);
 await p.screenshot({path:OUT+'/f1_menu.png'});await p.click('#mplay');await p.waitForTimeout(4000);
 console.log('after 1 click:',JSON.stringify(await p.evaluate(()=>window.gameState())).slice(0,120),'hint:',await p.evaluate(()=>document.querySelector('#hint').textContent),'loadVisible:',await p.evaluate(()=>!document.querySelector('#load').classList.contains('hide')));
 await p.keyboard.down('KeyD');await p.waitForTimeout(1500);await p.keyboard.up('KeyD');await p.screenshot({path:OUT+'/f1_play.png'});
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.waitForTimeout(500);console.log('after blur:',await p.evaluate(()=>window.gameState().state));
 await p.keyboard.press('KeyP');await p.waitForTimeout(500);console.log('after P:',await p.evaluate(()=>window.gameState().state));
 await p.click('#mfree').catch(()=>{});
 console.log('errors:',p.errs.length,p.errs.slice(0,3),'console:',p.logs.filter(l=>!/HTML5 SDK/.test(l)).slice(0,5));await p.context().close();}
// 2. Endless from a fresh start
{const p=await page(1280,720);await p.goto(BASE);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(800);await p.click('#mfree');await p.waitForTimeout(5000);
 await p.keyboard.down('KeyA');await p.waitForTimeout(3000);await p.keyboard.up('KeyA');await p.screenshot({path:OUT+'/f2_endless.png'});console.log('endless:',await p.evaluate(()=>window.gameState().state),await p.evaluate(()=>document.querySelector('#dst').innerText));await p.context().close();}
// 3. no WebGPU / no adapter
for(const [n,init] of [['nogpu',()=>{Object.defineProperty(navigator,'gpu',{value:undefined})}],['noadapter',()=>{const g=navigator.gpu;g.requestAdapter=async()=>null}]]){
 const p=await page(1216,684,{init});await p.goto(BASE);await p.waitForTimeout(4000);await p.screenshot({path:OUT+'/f3_'+n+'.png'});
 console.log(n,'visible:',await p.evaluate(()=>!document.querySelector('#nogpu').classList.contains('hide')),'errors:',p.errs);await p.context().close();}
// 4. small iframe sizes: menu
for(const [w,h,t] of [[821,462,0],[800,450,1],[907,510,0]]){const p=await page(w,h,t?{hasTouch:true,isMobile:true}:{});await p.goto(BASE);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(2500);await p.screenshot({path:OUT+`/f4_menu_${w}x${h}.png`});
 const small=await p.evaluate(()=>[...document.querySelectorAll('#ui *')].filter(e=>e.offsetParent&&e.childNodes.length&&[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())).map(e=>[e.tagName+'#'+e.id+'.'+e.className,parseFloat(getComputedStyle(e).fontSize),e.textContent.trim().slice(0,20)]).filter(x=>x[1]<12));
 const trunc=await p.evaluate(()=>[...document.querySelectorAll('#ui *')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible'&&e.textContent.trim()).map(e=>e.id+'.'+e.className+':'+e.textContent.trim().slice(0,24)));
 console.log(w,h,'small text:',JSON.stringify(small),'truncated:',JSON.stringify(trunc));await p.context().close();}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
