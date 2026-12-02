import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const DV=+(process.argv[2]||1);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});
p.on('pageerror',e=>console.log('[pe]',e.message));
await p.goto('file:///home/claude/dist/game.html?compat&debug&speed=.25');
await p.waitForFunction(()=>window.__ready,null,{timeout:1800000,polling:2000});
await p.evaluate(d=>__dbg.startDive(d),DV);
await p.waitForFunction(()=>gameState().state==='intro',null,{timeout:1800000,polling:2000});
await p.click('#cb button');
const gr=await p.evaluate(()=>__dbg.GROT.map(g=>({lock:g.lock,pts:g.pts.map(a=>a.map(v=>+v.toFixed(1)))})));
console.log(JSON.stringify(gr));
let n=0;
for(const [gi,g] of gr.entries()){
 for(const [lab,from,to,back] of [['out',g.pts[0],g.pts[1],14],['in',g.pts[1],g.pts[2],2]]){
  await p.evaluate(([from,to,back])=>{const G=__dbg.G;const dx=to[0]-from[0],dz=to[2]-from[2],l=Math.hypot(dx,dz)||1;G.yaw=Math.atan2(dx,dz);G.aimY=G.yaw;G.x=to[0]-dx/l*back;G.z=to[2]-dz/l*back;G.y=to[1]+(lab=>0)();G.y=to[1];G.v=.01;window.__hold=[G.x,G.y,G.z,G.yaw];
   if(!window.__hk){window.__hk=1;const f=()=>{const h=window.__hold;if(h){G.x=h[0];G.y=h[1];G.z=h[2];G.yaw=h[3];G.aimY=h[3];G.stun=1;}requestAnimationFrame(f)};f();}},[from,to,back]);
  await p.waitForTimeout(25000);
  await p.screenshot({path:`/tmp/grot_${DV}_${gi}_${lab}.png`});console.log('shot',gi,lab,g.lock);
 }
}
await b.close();
