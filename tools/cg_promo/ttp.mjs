import {chromium} from 'playwright';
const BASE='file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/lumentide_endless.html';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
for(const [label,thr,w,h,mob] of [['desktop',1,1366,768,0],['cpu x4',4,1366,768,0],['phone cpu x4',4,800,450,1]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,...(mob?{hasTouch:true,isMobile:true}:{})});
 const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:thr});
 const t0=Date.now();await p.goto(BASE);const tl=Date.now()-t0;
 await p.waitForFunction(()=>window.gameState&&window.gameState().state==='menu',null,{timeout:180000,polling:100});const tm=Date.now()-t0;
 await p.waitForTimeout(500);const t1=Date.now();await p.click('#mplay');
 await p.waitForFunction(()=>window.gameState().state==='play',null,{timeout:180000,polling:100});const tp=Date.now()-t1;
 await p.waitForTimeout(3000);const fps=await p.evaluate(()=>new Promise(r=>{let n=0,s=performance.now();const f=()=>{n++;if(performance.now()-s<3000)requestAnimationFrame(f);else r(n/3)};requestAnimationFrame(f)}));
 console.log(label,'| onload',tl,'ms | menu ready',tm,'ms | PLAY→swimming',tp,'ms | fps',fps.toFixed(0));
 await ctx.close();}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
