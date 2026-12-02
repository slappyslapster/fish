import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:854,height:480}});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug&auto&speed='+(process.argv[2]||4));
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
await p.evaluate(()=>__dbg.startDive(+(new URLSearchParams(location.search).get('d')||0)));
await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});
await p.click('#cb button');
for(let k=0;k<+(process.argv[3]||8);k++){await p.waitForTimeout(2000);
 console.log(await p.evaluate(()=>{const D=__dbg,G=D.G;return JSON.stringify({p:[G.x,G.y,G.z].map(v=>+v.toFixed(1)),v:+G.v.toFixed(1),yaw:+G.yaw.toFixed(2),stun:+G.stun.toFixed(2),t:+G.t.toFixed(1),sdf:+D.sdf(G.x,G.y,G.z).toFixed(2),hd:+D.hardDist(G.x,G.y,G.z).toFixed(2),gy:+D.gy(G.x,G.z).toFixed(1),n:G.n})}));}
await p.screenshot({path:'/tmp/probe.png'});
await b.close();
