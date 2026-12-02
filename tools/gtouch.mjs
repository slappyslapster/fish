import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const c=await b.newContext({viewport:{width:740,height:360},hasTouch:true,isMobile:true});const p=await c.newPage();p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:900000,polling:1000});
await p.screenshot({path:'/tmp/gt0.png'});
await p.tap('#mplay');await p.waitForTimeout(800);await p.tap('#cb button');
for(const [i,y] of [[1,-1.4],[2,1.6],[3,3.0]].entries ? [[1,-1.4],[2,1.6],[3,3.0]] : []){await p.evaluate(v=>{__dbg.cam.yaw=v;__dbg.cam.pitch=0},y);await p.waitForTimeout(7000);await p.screenshot({path:'/tmp/gt'+i+'.png'});}
await b.close();
