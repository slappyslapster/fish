import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const sets={A:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader'],
B:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-webgpu-adapter=swiftshader','--use-angle=swiftshader'],
C:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--use-gl=angle','--use-angle=swiftshader-webgl'],
D:['--enable-unsafe-webgpu','--enable-features=Vulkan,WebGPUService','--use-vulkan=swiftshader','--use-angle=vulkan','--use-webgpu-adapter=swiftshader','--disable-vulkan-surface'],
E:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--disable-gpu-compositing'],
F:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--use-angle=swiftshader','--enable-features=SkiaGraphite'],
};
for(const k in sets){for(const hl of [true,false]){try{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:hl,args:sets[k]});const p=await b.newPage();await p.goto('file:///home/claude/tools/ct.html');await p.waitForTimeout(4000);
let px='';try{const buf=await p.screenshot({clip:{x:10,y:10,width:2,height:2}});px=buf.length}catch(e){px='shotfail'}
console.log(k,hl?'headless':'headful',await p.title(),px);await b.close()}catch(e){console.log(k,hl,'launchfail',e.message.slice(0,80))}}}
