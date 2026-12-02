import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug&auto&speed=1');
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
await p.click('#mplay');await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});await p.click('#cb button');
await p.waitForTimeout(6000);
for(let i=0;i<6;i++){await p.screenshot({path:`/tmp/mt_${i}.png`,clip:{x:320,y:300,width:640,height:360}});await p.waitForTimeout(900);}
await b.close();
