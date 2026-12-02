// Hold the left button and drag the mouse slowly downward (as a player aiming down); log aim, actual pitch, lift and height.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await p.addInitScript(()=>{localStorage.setItem('cs_prog',JSON.stringify({unlocked:3,pearls:[0,0,0,0],best:[0,0,0,0],rings:[0,0,0],secrets:[0,0,0],rtot:[0,0,0],tutDone:1}));});
await p.goto(process.env.URL);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(2000);
await p.click('#mplay');for(let i=0;i<80;i++){const st=await p.evaluate(()=>window.gameState().state);if(st==='play')break;if(st==='intro'&&await p.evaluate(()=>!document.querySelector('#card').classList.contains('hide'))){await p.waitForTimeout(500);await p.click('#cb button');}await p.waitForTimeout(200);}
await p.waitForTimeout(1500);
if(process.env.LOW)await p.evaluate(h=>{const D=window.__dbg,G=D.G;G.y=D.A.hS(G.x,G.z,1)+h;G.vy=0;G.climb=0;},+process.env.LOW);await p.waitForTimeout(400);
await p.mouse.move(640,300);await p.mouse.down();const rows=[];
for(let i=0;i<60;i++){await p.mouse.move(640,300+Math.min(i,30)*4,{steps:2});await p.waitForTimeout(50);
  rows.push(await p.evaluate(()=>{const G=window.__dbg.G;return [+(G.aimP||0).toFixed(2),+(Math.atan2(G.vy,Math.max(G.v,1))).toFixed(2),+(G.lift||0).toFixed(2),+G.y.toFixed(1),+(G.y-window.__dbg.A.hS(G.x,G.z,1)).toFixed(1)]}));}
await p.mouse.up();
console.log(process.env.TAG+'  [aim pitch, actual pitch, lift, height above seabed] every 50 ms while dragging down:');
console.log(rows.map(r=>`${r[0]}/${r[1]}/${r[2]}/${r[4]}`).join('  '));
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
