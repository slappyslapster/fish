import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage();await p.goto('file:///home/claude/probe/t.html');await p.waitForTimeout(3000);console.log(await p.title());await b.close();
