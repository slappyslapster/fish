import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:320,height:180}});
await p.goto('file:///home/claude/src/index.src.html?cap&w=320&h=180&lod=4');
await p.waitForFunction(()=>window.__ready,null,{timeout:300000,polling:1000});
const r=await p.evaluate(()=>({i:window.__inst,n:window.__info.inst}));fs.writeFileSync('/tmp/inst.json',JSON.stringify(r));await b.close();
