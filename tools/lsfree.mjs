import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:480,height:270}});
p.on('console',m=>{const t=m.text();if(!/PROG/.test(t)||/Grow|Survey/.test(t))console.log('[c]',m.type(),t.slice(0,300))});
p.on('pageerror',e=>console.log('[pe]',e.message,(e.stack||'').slice(0,400)));
await p.goto('file:///home/claude/dist/stream.html?compat&lite');
await p.waitForFunction(()=>window.__ready,null,{timeout:400000,polling:1000});
console.log('menu ready');
await p.click('#mfree');
const t0=Date.now();
for(let i=0;i<60;i++){await p.waitForTimeout(5000);const s=await p.evaluate(()=>({ld:document.querySelector('#ldt')&&document.querySelector('#ldt').textContent,card:!document.querySelector('#card').classList.contains('hide'),perf:window.__perf}));console.log((Date.now()-t0)/1000,JSON.stringify(s).slice(0,300));if(s.card)break;}
await p.screenshot({path:'/tmp/ls_free.png'});
await b.close();
