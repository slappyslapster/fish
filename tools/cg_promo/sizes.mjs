// Menu, skin names and the in-dive HUD at the CrazyGames iframe sizes; reports any visible text under 12 px and any clipped text.
import {chromium} from 'playwright';
const OUT=process.env.OUT,BASE='file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const SZ=[[907,510],[1216,684],[1077,606],[821,462],[1366,768],[1920,1080],[1536,864],[1280,720],[800,450,1],[1080,607,1]];
const audit=p=>p.evaluate(()=>{const vis=e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden';
  const small=[...document.querySelectorAll('#ui *')].filter(e=>vis(e)&&[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())).filter(e=>parseFloat(getComputedStyle(e).fontSize)<12).map(e=>e.textContent.trim().slice(0,16));
  const clip=[...document.querySelectorAll('#ui *')].filter(e=>vis(e)&&e.textContent.trim()&&!e.children.length&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2)&&getComputedStyle(e).overflow!=='visible').map(e=>e.textContent.trim().slice(0,20));
  return {small,clip,hscroll:document.querySelector('#menu').scrollWidth>document.querySelector('#menu').clientWidth+1};});
for(const [w,h,t] of SZ){const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,...(t?{hasTouch:true,isMobile:true}:{})});const p=await ctx.newPage();
  await p.addInitScript(()=>{localStorage.setItem('cs_meta',JSON.stringify({v:1,sd:900,own:[1,1,1],skins:[[1,0,0],[1,0,0],[1,0,0]],ink:0,sel:1,skin:[0,0,0],ach:{},days:[],daily:{date:'',ids:[],prog:[0,0,0],done:[0,0,0],rr:0,bonus:0},hs:[[],[],[],[]],endSD:{date:'',n:0}}))});
  await p.goto(BASE);await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(2500);
  await p.screenshot({path:`${OUT}/s_${w}x${h}_menu.png`});const a=await audit(p);
  await p.click('#mplay');await p.waitForTimeout(3500);await p.screenshot({path:`${OUT}/s_${w}x${h}_hud.png`});const c=await audit(p);
  console.log(`${w}x${h}`,'menu',JSON.stringify(a),'hud',JSON.stringify({small:c.small,clip:c.clip}));await ctx.close();}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
