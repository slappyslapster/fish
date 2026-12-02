import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});
p.on('pageerror',e=>console.log('[pe]',e.message,(e.stack||'').slice(0,300)));p.on('console',m=>{const t=m.text();if(/rror|mesh/.test(t))console.log('[c]',t.slice(0,200))});
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug&speed=1');
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
await p.click('#mplay');await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});await p.click('#cb button');
await p.waitForTimeout(4000);await p.screenshot({path:'/tmp/cv_0.png'});
// entrance view, inside view, landmark view
const shots=[[0,-8],[1,-6],[2,-4]];
for(const [j,back] of shots){await p.evaluate(([j,back])=>{const {G,CAVES}=__dbg;const c=CAVES[0],a=c[j],n=c[j+1];const dx=n[0]-a[0],dz=n[2]-a[2],l=Math.hypot(dx,dz);G.x=a[0]-dx/l*back;G.y=a[1];G.z=a[2]-dz/l*back;G.yaw=Math.atan2(dx,dz);G.aimY=G.yaw;G.v=3;},[j,back]);
 await p.waitForTimeout(5000);await p.screenshot({path:'/tmp/cv_'+(j+1)+'.png'});}
console.log(JSON.stringify(await p.evaluate(()=>gameState())));
await b.close();
