import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:854,height:480}});p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:900000,polling:1000});
await p.click('#mplay');await p.waitForTimeout(800);await p.click('#cb button');
for(const yaw of [0,1.2,2.5,-1.5]){await p.evaluate(y=>{__dbg.cam.yaw=y;__dbg.cam.pitch=0},yaw);await p.waitForTimeout(6000);
console.log(yaw,JSON.stringify(await p.evaluate(()=>({d:__dbg.G.dbg.map(v=>+v.toFixed(2)),arw:document.querySelector('#arw').style.transform,tgt:document.querySelector('#tgt').style.transform,yaw:__dbg.cam.yaw}))))}
await b.close();
