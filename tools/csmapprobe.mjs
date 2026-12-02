import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:640,height:360}});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug');
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
for(const d of (process.argv[2]||'0').split(',').map(Number)){
await p.evaluate(d=>__dbg.startDive(d),d);
await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});
console.log(await p.evaluate(()=>{const D=__dbg;let s='';const H=[];for(let z=-440;z<=440;z+=40){let r='';for(let x=-440;x<=440;x+=20){const h=D.gy(x,z);H.push(h);r+=Math.hypot(x,z)>440?' ':h>-10?'#':h>-16?'+':h>-24?'-':'.';}s+=r+'\n';}
H.sort((a,b)=>a-b);const q=f=>H[Math.floor(f*(H.length-1))].toFixed(1);
return s+'gy quantiles 0,10,50,90,99,100: '+[0,.1,.5,.9,.99,1].map(q).join(' ')+'\nnear origin prims: '+JSON.stringify(D.PRM.filter(p=>Math.hypot(p.x,p.z)<40).map(p=>({k:p.k,x:p.x|0,z:p.z|0,y:p.y|0})))+'\nG.y '+D.G.y+' sdf '+D.sdf(D.G.x,D.G.y,D.G.z)}));
}
await b.close();
