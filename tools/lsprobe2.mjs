import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:640,height:360}});
await p.addInitScript(()=>{window.__errs=[];addEventListener('error',e=>window.__errs.push('E '+e.message+' '+(e.filename||'')+':'+e.lineno));addEventListener('unhandledrejection',e=>window.__errs.push('R '+(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));const ce=console.error;console.error=(...a)=>{window.__errs.push('C '+a.join(' '));ce(...a)};const cl=console.log;console.log=(...a)=>{window.__errs.push('L '+a.join(' ').slice(0,200));cl(...a)}});
await p.goto('file:///home/claude/dist/stream.html?compat&lite&debug');
for(let k=0;k<+(process.argv[2]||6);k++){await p.waitForTimeout(10000);console.log(await p.evaluate(()=>JSON.stringify({ld:(document.querySelector('#ld')||{}).textContent,ready:!!window.__ready,errs:window.__errs.slice(-12)})));}
await b.close();
