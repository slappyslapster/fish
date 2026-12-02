import {chromium} from 'playwright';import fs from 'fs';
const jobs=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const lil=fs.readFileSync('/Users/andrei/Documents/claudestuff/lumentide_project/game/lil.woff2').toString('base64');
const b=await chromium.launch({channel:'chrome'});
for(const j of jobs){const p=await b.newPage({viewport:{width:j.w,height:j.h},deviceScaleFactor:1});
 const img='data:image/png;base64,'+fs.readFileSync(j.src).toString('base64');const fs_=j.fs;
 await p.setContent(`<html><head><style>@font-face{font-family:Lil;src:url(data:font/woff2;base64,${lil}) format('woff2')}
 .t{position:absolute;${j.tpos};text-align:${j.align||'center'};font:400 ${fs_}px/.92 Lil;letter-spacing:.04em;background:linear-gradient(#fffbe6,#ffe38a 45%,#ffad3a 80%);-webkit-background-clip:text;background-clip:text;color:transparent;
 filter:drop-shadow(0 ${fs_*.06}px 0 #04202c) drop-shadow(0 0 ${fs_*.3}px #ffb84aaa)}</style></head>
 <body style="margin:0;width:${j.w}px;height:${j.h}px;overflow:hidden;background:#022">
 <div style="position:absolute;inset:0;background:url(${img}) ${j.pos||'center'}/cover no-repeat;filter:saturate(1.1) contrast(1.05)"></div>
 <div style="position:absolute;inset:0;background:radial-gradient(ellipse at ${j.vig||'50% 50%'},transparent 50%,rgba(0,14,26,.5) 100%)"></div>
 <div class=t>${j.title}</div></body></html>`,{waitUntil:'load'});
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
 await p.screenshot({path:j.out});await p.close();console.log('wrote',j.out)}
await b.close();
