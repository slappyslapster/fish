import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const SP=process.argv[2]||'3', DV=(process.argv[3]||'0').split(',').map(Number), DUR=+(process.argv[4]||60);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:854,height:480}});
await p.addInitScript(()=>localStorage.setItem('cs_prog',JSON.stringify({unlocked:5,best:[0,0,0,0,0],pearls:[0,0,0,0,0]})));
const seen=new Set();p.on('console',m=>{const t=m.text();if(seen.has(t.slice(0,50)))return;seen.add(t.slice(0,50));console.log('[c]',t.slice(0,300))});
p.on('pageerror',e=>console.log('[pe]',e.message,(e.stack||'').slice(0,400)));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug&auto&speed='+SP);
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
await p.screenshot({path:'/tmp/cs_menu.png'});
for(const d of DV){
 await p.evaluate(d=>{__dbg.startDive(d)},d);
 await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});
 await p.screenshot({path:'/tmp/cs_intro'+d+'.png'});
 await p.click('#cb button');
 for(let i=0;i<DUR/3;i++){await p.waitForTimeout(3000);const st=await p.evaluate(()=>gameState());if(i%1==0)console.log(JSON.stringify(st));
  if(i==2||i==6||i==12)await p.screenshot({path:`/tmp/cs_${d}_${i}.png`});if(st.state==='end')break;}
 await p.screenshot({path:'/tmp/cs_end'+d+'.png'});
}
await b.close();
