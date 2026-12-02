import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
const SP=process.argv[2]||'3';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage({viewport:{width:854,height:480}});
await p.addInitScript(()=>localStorage.setItem('fw_prog',JSON.stringify({unlocked:5,stars:[0,0,0,0,0]})));
const seen=new Set();p.on('console',m=>{const t=m.text();if(seen.has(t.slice(0,60)))return;seen.add(t.slice(0,60));console.log('[c]',t.slice(0,300))});
p.on('pageerror',e=>console.log('[pe]',e.message,e.stack&&e.stack.slice(0,300)));
await p.goto('file:///home/claude/dist/game.html?compat&lite&debug&auto&speed='+SP);
await p.waitForFunction(()=>window.__ready,null,{timeout:900000,polling:1000});
await p.screenshot({path:'/tmp/fw0.png'});
const LVS=(process.argv[3]||'0').split(',').map(Number);
// bot: walk to gulf edge, sing, place at a clean start, follow notes
await p.evaluate(()=>{const {G,cam}=__dbg;window.__log=[];
 const clean=ph=>{for(let a=0;a<=4-Math.max(...ph.o);a++){let ok=1;for(let k=0;k<ph.n;k++)for(const bl of ph.blk)if(bl.k===k&&bl.b===a+ph.o[k])ok=0;if(ok)return a;}return 0;};
 setInterval(()=>{const L=G.lv;
  if(G.st==='swim'){ if(G.gi<L.gulfs.length){const g=L.gulfs[G.gi];const lf=G.gi===L.gulfs.length-1&&G.res[G.gi][0][0]!==-1;cam.p[0]=L.x0;cam.p[1]=-24;cam.p[2]=-165+(lf?g.s1+2:g.s0-2);} 
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));}
  if(G.st==='place'){const ph=L.gulfs[G.gi].phrases[G.pi];G.start=clean(ph);const m='place g'+G.gi+'p'+G.pi+' start '+G.start+' forced '+ph.forced+' t'+G.t.toFixed(1);if(window.__log[window.__log.length-1]!==m)window.__log.push(m);window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));}
  
 },50);});

for(const LVI of LVS){
 if(await p.locator('#card:not(.hide)').count()){await p.locator('#cb button',{hasText:'Main menu'}).click();await p.waitForTimeout(500);}
 await p.click('#mlev');await p.waitForTimeout(300);
 await p.locator('#lvl button').nth(LVI).click();await p.waitForTimeout(500);
 await p.screenshot({path:'/tmp/fw_intro'+LVI+'.png'});
 await p.click('#cb button');
 const t0=Date.now();let shots=0;
 for(let i=0;i<400;i++){await p.waitForTimeout(3000);const st=await p.evaluate(()=>gameState());
  if(i%5==0)console.log(JSON.stringify(st));
  if(st.state==='place'&&shots<2){await p.screenshot({path:'/tmp/fw_place'+LVI+'_'+shots+'.png'});shots++;}
  if(st.state==='cross'&&shots>=2&&shots<4){await p.screenshot({path:'/tmp/fw_cross'+LVI+'_'+shots+'.png'});shots++;}
  if(st.state==='win'||st.state==='lose'){console.log('END',LVI,JSON.stringify(st),'real s',(Date.now()-t0)/1000);await p.waitForTimeout(1500);await p.screenshot({path:'/tmp/fw_end'+LVI+'.png'});break;}}
}
console.log((await p.evaluate(()=>window.__log)).join('\n'));
await b.close();
