// Swimmer panel on the menu for each swimmer at several CrazyGames iframe sizes; reports the panel's height and the ability line's position.
import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:false,args:['--enable-unsafe-webgpu']});
const out=[];
for(const [w,h] of [[907,510],[821,462],[1216,684],[1280,720],[800,450]]){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
  await p.addInitScript(()=>{localStorage.setItem('cs_meta',JSON.stringify({v:1,sd:900,own:[1,1,1],skins:[[1,0,0],[1,0,0],[1,0,0]],ink:0,sel:0,skin:[0,0,0],ach:{},days:[],daily:{date:'',ids:[],prog:[0,0,0],done:[0,0,0],rr:0,bonus:0},hs:[[],[],[],[]],endSD:{date:'',n:0}}))});
  await p.goto('file:///Users/andrei/Documents/claudestuff/lumentide_project/dist/stream.html');await p.waitForFunction(()=>window.gameState,null,{timeout:120000});await p.waitForTimeout(1500);
  const row=[];for(let i=0;i<3;i++){if(i)await p.click('#cnext');await p.waitForTimeout(700);
    row.push(await p.evaluate(()=>{const c=document.querySelector('#cstat').getBoundingClientRect(),a=document.querySelector('#cstat .ab').getBoundingClientRect(),r=document.querySelector('#cstat .strow').getBoundingClientRect(),k=document.querySelector('#cskins').getBoundingClientRect();
      return {name:document.querySelector('#cname b').textContent,statH:Math.round(c.height),abBelow:a.top>=r.bottom-1,skinsTop:Math.round(k.top),abW:Math.round(a.width),panelW:Math.round(document.querySelector('#cinfo').getBoundingClientRect().width)}}));
    await p.locator('#cinfo').screenshot({path:`${process.env.OUT}/cinfo_${w}_${i}.png`});}
  console.log(w+'x'+h,JSON.stringify(row));await p.close();}
await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);process.exit(0);
