import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:480,height:270}});
await p.addInitScript(()=>{window.__errs=[];addEventListener('error',e=>window.__errs.push('E '+e.message+' :'+e.lineno));addEventListener('unhandledrejection',e=>window.__errs.push('R '+(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));const ce=console.error;console.error=(...a)=>{window.__errs.push('C '+a.join(' '));ce(...a)};const cl=console.log;console.log=(...a)=>{window.__errs.push('L '+a.join(' ').slice(0,200));cl(...a)}});
await p.goto('file:///home/claude/dist/stream.html?compat&lite&debug&lod=4');
const t0=Date.now();const st=()=>p.evaluate(()=>JSON.stringify({ld:(document.querySelector('#ld')||{}).textContent,ldt:(document.querySelector('#ldt')||{}).textContent,ready:!!window.__ready,st:window.gameState&&gameState().state,errs:window.__errs.slice(-10)}));
while(!(await p.evaluate(()=>!!window.__ready))){await p.waitForTimeout(5000);if(Date.now()-t0>900000)break;}
console.log('ready',(Date.now()-t0)/1000,await st());
await p.evaluate(d=>window.__dbg.startDive(d),+(process.argv[2]||0));
for(let k=0;k<60;k++){await p.waitForTimeout(10000);const s=await st();console.log((Date.now()-t0)/1000|0,s);if(s.includes('"st":"intro"'))break;}
await p.screenshot({path:'/tmp/ls_intro.png'});
await b.close();
