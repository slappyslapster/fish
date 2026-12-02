// Composes CrazyGames covers: game render + stylised title, rendered by Chrome at exact pixel size.
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const jobs=JSON.parse(process.argv[2]);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for(const j of jobs){const p=await b.newPage({viewport:{width:j.w,height:j.h},deviceScaleFactor:1});
 const img='data:image/png;base64,'+fs.readFileSync(j.src).toString('base64');
 await p.setContent(`<html><body style="margin:0;width:${j.w}px;height:${j.h}px;overflow:hidden;background:#022">
 <div style="position:absolute;inset:0;background:url(${img}) ${j.pos||'center'}/cover no-repeat;filter:saturate(1.12) contrast(1.06)"></div>
 <div style="position:absolute;inset:0;background:radial-gradient(ellipse at ${j.vig||'50% 55%'},transparent 45%,rgba(0,12,22,.55) 100%)"></div>
 <div style="position:absolute;inset:0;background:${j.grad||'none'}"></div>
 <div style="position:absolute;${j.tpos};text-align:${j.align||'center'};font-family:Lora,serif;font-weight:500;color:#fff3d6;line-height:.92;letter-spacing:${j.ls||'.1em'};font-size:${j.fs}px;
  text-shadow:0 0 ${j.fs*.18}px #ffcf6b,0 0 ${j.fs*.45}px rgba(255,190,90,.55),0 ${j.fs*.04}px ${j.fs*.08}px rgba(0,20,30,.8)">${j.title||'LUMEN<br>TIDE'}</div>
 </body></html>`,{waitUntil:'load'});
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
 await p.screenshot({path:j.out,type:j.out.endsWith('.jpg')?'jpeg':'png',quality:j.out.endsWith('.jpg')?92:undefined});await p.close();console.log('wrote',j.out)}
await b.close();
