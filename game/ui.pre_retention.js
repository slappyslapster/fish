function ctlHTML() { return TOUCH ? '<b class=k>Touch</b><span><kbd>drag</kbd> anywhere to steer toward the white reticle</span><span><kbd>HOVER</kbd> / <kbd>DASH</kbd> button, bottom right · <kbd>❚❚</kbd> pause</span><span>Prefer a stick? Settings → Touch controls</span>'
  : '<b class=k>Mouse</b><span><kbd>click</kbd>, then move the mouse to steer · <kbd>right button</kbd> hover / dash</span><b class=k>Keys</b><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows steer · <kbd>Space</kbd> / <kbd>Shift</kbd> hover / dash</span><span><kbd>P</kbd> pause · <kbd>R</kbd> restart</span>'; }
// ------------------------------------------------------------------ UI: markup, icons and the themed stylesheet
// glyphs: small inline SVGs; ◎ in any UI string becomes the sand-dollar coin, 🏆 the trophy
const SVG = (d, extra = '') => `<svg class=ic viewBox="0 0 24 24" aria-hidden=true ${extra}>${d}</svg>`;
const IC = {
  sd: `<svg class="ic sd" viewBox="0 0 24 24" aria-hidden=true><circle cx=12 cy=12 r=10.2 fill="#f6e2b4" stroke="#9a6a2c" stroke-width=1.6 /><g fill="#b98a4e">${[0, 72, 144, 216, 288].map(a => `<ellipse cx=12 cy=6.6 rx=1.35 ry=3 transform="rotate(${a} 12 12)"/>`).join('')}</g><circle cx=12 cy=12 r=1.3 fill="#9a6a2c"/></svg>`,
  trophy: SVG('<path d="M7 3.5h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5.5H4.2a3.2 3.2 0 0 0 3.4 4.4M17 5.5h2.8a3.2 3.2 0 0 1-3.4 4.4M12 13.5v3.5M8 20.5h8M9.5 17h5" fill=none stroke="currentColor" stroke-width=2 stroke-linecap=round />'),
  board: SVG('<path d="M3 20.5h18" stroke="currentColor" stroke-width=2 stroke-linecap=round /><path d="M4.5 20v-6.5h4.5V20zM9.8 20V8.5h4.4V20zM15 20v-9h4.5v9z" fill="currentColor"/><path d="M12 3.2l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 5.3l2-.3z" fill="currentColor"/>'),
  help: SVG('<circle cx=12 cy=12 r=9.5 fill=none stroke="currentColor" stroke-width=2.2 /><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.35-1.2.9-1.2 1.7v.6" fill=none stroke="currentColor" stroke-width=2.4 stroke-linecap=round /><circle cx=12 cy=17.4 r=1.4 fill="currentColor"/>'),
  gear: SVG('<path d="M10.3 2.5h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9-2.6-.5v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z" fill="currentColor"/><circle cx=12 cy=12 r=3.4 fill="#08303f"/>'),
  pause: SVG('<rect x=6 y=4.5 width=4.2 height=15 rx=1.4 fill="currentColor"/><rect x=13.8 y=4.5 width=4.2 height=15 rx=1.4 fill="currentColor"/>'),
  play: SVG('<path d="M7 4.2v15.6a1 1 0 0 0 1.5.86l12.6-7.8a1 1 0 0 0 0-1.72L8.5 3.34A1 1 0 0 0 7 4.2z" fill="currentColor"/>'),
  back: SVG('<path d="M15 4.5L7.5 12l7.5 7.5" fill=none stroke="currentColor" stroke-width=3.2 stroke-linecap=round stroke-linejoin=round />'),
  left: SVG('<path d="M15 4L7 12l8 8" fill=none stroke="currentColor" stroke-width=3.6 stroke-linecap=round stroke-linejoin=round />'),
  right: SVG('<path d="M9 4l8 8-8 8" fill=none stroke="currentColor" stroke-width=3.6 stroke-linecap=round stroke-linejoin=round />'),
  lock: SVG('<rect x=4.5 y=10.5 width=15 height=11 rx=2.6 fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill=none stroke="currentColor" stroke-width=2.4 /><circle cx=12 cy=15.6 r=1.6 fill="#08303f"/>'),
  check: SVG('<path d="M4.5 12.8l4.6 4.6L19.5 7" fill=none stroke="currentColor" stroke-width=3.4 stroke-linecap=round stroke-linejoin=round />'),
  swap: SVG('<path d="M19.5 10A7.5 7.5 0 0 0 6 6.6M4.5 14A7.5 7.5 0 0 0 18 17.4" fill=none stroke="currentColor" stroke-width=2.4 stroke-linecap=round /><path d="M6.6 2.6L5.6 7.2l4.6.6M17.4 21.4l1-4.6-4.6-.6" fill=none stroke="currentColor" stroke-width=2.4 stroke-linecap=round stroke-linejoin=round />'),
  fish: SVG('<path d="M2.5 12c3.2-4.6 9-5.6 13-2.6l5.5-3.2v11.6l-5.5-3.2c-4 3-9.8 2-13-2.6z" fill="currentColor"/><circle cx=7.4 cy=11.2 r=1.2 fill="#08303f"/>'),
  ring: SVG('<circle cx=12 cy=12 r=7.6 fill=none stroke="currentColor" stroke-width=3 /><circle cx=12 cy=12 r=10.4 fill=none stroke="currentColor" stroke-width=1 opacity=.5 />'),
  pearl: SVG('<circle cx=12 cy=12 r=8 fill="currentColor"/><circle cx=9.4 cy=9.2 r=2.6 fill="#fff" opacity=.85 />'),
  cal: SVG('<rect x=3.5 y=5 width=17 height=15.5 rx=2.6 fill=none stroke="currentColor" stroke-width=2.2 /><path d="M3.5 10h17M8 2.8v4.4M16 2.8v4.4" stroke="currentColor" stroke-width=2.2 stroke-linecap=round /><path d="M8.6 15l2.2 2.2 4.6-4.6" fill=none stroke="currentColor" stroke-width=2.2 stroke-linecap=round stroke-linejoin=round />'),
  shell: SVG('<path d="M3 16.5a9 9 0 0 1 18 0z" fill="currentColor"/><path d="M8 16.5L9 8.6M12 16.5V7.6M16 16.5l-1-7.9" stroke="#08303f" stroke-width=1.6 /><path d="M3 18.5h18" stroke="currentColor" stroke-width=2 stroke-linecap=round />'),
  bolt: SVG('<path d="M13.6 2L4.5 13.6h6.6L9.8 22l9.6-12.2h-6.8z" fill="currentColor"/>'),
  wing: SVG('<path d="M1.5 12.5c3.6-3.2 6.8-4 10.5-.4 3.7-3.6 6.9-2.8 10.5.4-3.4-.1-5.6 1.2-7.4 3.8L12 15.1l-3.1 1.2c-1.8-2.6-4-3.9-7.4-3.8z" fill="currentColor"/><path d="M12 15.5v6" stroke="currentColor" stroke-width=1.4 />'),
  star: SVG('<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="currentColor"/>'),
  scissors: SVG('<circle cx=6 cy=6.5 r=3 fill=none stroke="currentColor" stroke-width=2.2 /><circle cx=6 cy=17.5 r=3 fill=none stroke="currentColor" stroke-width=2.2 /><path d="M8.4 8.2L20.5 18M8.4 15.8L20.5 6" stroke="currentColor" stroke-width=2.2 stroke-linecap=round />'),
  map: SVG('<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z" fill=none stroke="currentColor" stroke-width=2 stroke-linejoin=round /><path d="M9 4v13.5M15 6.5V20" stroke="currentColor" stroke-width=2 />'),
  bulb: SVG('<path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7V17h6v-1c0-.7.3-1.3.8-1.7A6.5 6.5 0 0 0 12 2.5z" fill="currentColor"/><path d="M9.3 19.3h5.4M10.3 21.5h3.4" stroke="currentColor" stroke-width=1.8 stroke-linecap=round />'),
  wave: SVG('<path d="M2 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-1.8 5-1.2M2 15.5c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-1.8 5-1.2" fill=none stroke="currentColor" stroke-width=2.4 stroke-linecap=round />'),
  dive: SVG('<path d="M12 3v13M6.5 10.5L12 16l5.5-5.5" fill=none stroke="currentColor" stroke-width=3 stroke-linecap=round stroke-linejoin=round /><path d="M4 20.5h16" stroke="currentColor" stroke-width=2.4 stroke-linecap=round />'),
  close: SVG('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width=3.2 stroke-linecap=round />'),
  key: SVG('<circle cx=7.5 cy=12 r=4.2 fill=none stroke="currentColor" stroke-width=2.4 /><path d="M11.7 12H21M17.5 12v3.5M20.5 12v2.5" stroke="currentColor" stroke-width=2.4 stroke-linecap=round />')
};
const glyph = s => String(s).replace(/◎/g, IC.sd).replace(/🏆/g, IC.trophy);
const pearlRow = (n, of = 3, cls = '') => `<span class="pearls ${cls}">${Array.from({ length: of }, (_, k) => `<i class="pl${k < n ? ' got' : ''}"></i>`).join('')}</span>`;
const ui = document.createElement('div'); ui.id = 'ui'; ui.lang = 'en';
ui.innerHTML = `
<div id=hud class="hide${TOUCH ? ' touch' : ''}">
 <div id=sc class=plate><div class=scrow><b id=scv>0</b><small id=mtx></small></div><div id=mtr><i id=mfill></i><s style="left:var(--p1)"></s><s style="left:var(--p2)"></s><s style="left:100%"></s></div><b id=stk></b><div class=chips><small id=rgs></small><small id=sec></small></div></div>
 <div id=mapw><canvas id=mmap width=200 height=200></canvas></div><div id=mleg><span><b style=color:#ffd24a>●</b>fish</span><span><b>○</b>ring</span><span><b style=color:#7fffe0>◎</b>cave</span><span><b>⌂</b>landmark</span></div>
 <div id=sun class=plate><svg viewBox="0 0 120 44" width=120 height=44><path d="M8 40 A52 52 0 0 1 112 40" fill=none stroke="#ffffff2a" stroke-width=3 stroke-linecap=round /><path d="M2 41h116" stroke="#7fe9ff55" stroke-width=2 /><circle id=sund r=6 cx=8 cy=40 fill="#ffd27a"/></svg><small id=tmr>4:30</small></div>
 <div id=dst class=plate><b id=dstv>0 m</b><small id=dstb></small></div>
 <div id=hr><button id=bp class=ib aria-label=Pause>${IC.pause}</button></div>
 <div id=tail class=plate><span class=tico>${IC.fish}</span><b id=tln>0</b><span id=kys></span><small id=tsp>8 m/s</small></div>
 <div id=abl class=hide><i class=cdr></i><span class=aico></span><small></small></div>
 <div id=ret></div><div id=wrn>!</div><div id=nxr><i>➤</i><small></small></div><div id=lbls></div><div id=pops></div>
 <div id=hint></div><div id=flash></div>
 <div id=tc class=${TOUCH ? '' : 'hide'}><div id=joy class=hide><i id=knob></i></div><button id=bflare><i class=cdr></i><span class=aico>${IC.wing}</span><b>HOVER</b></button></div>
</div>
<div id=menu class=scr>
 <div id=logo><b class=l1>LUMEN TIDE</b><small>a shoal of light · a setting sun</small></div>
 <div id=mico><button id=mdly class="ib pill" aria-label="Daily objectives">${IC.cal}<b id=mdlyn>0/3</b></button><button id=mbest class=ib aria-label="Best dives" title="Best dives">${IC.board}</button><button id=mach class=ib aria-label=Achievements title=Achievements>${IC.trophy}<i id=machn></i></button><button id=mhow class=ib aria-label="How to play" title="How to play">${IC.help}</button><button id=mset class=ib aria-label=Settings title=Settings>${IC.gear}</button></div>
 <div id=dlyw><div id=dly class=pan></div></div>
 <div id=stage><button id=cprev class="ib arw" aria-label="Previous swimmer">${IC.left}</button><button id=cnext class="ib arw" aria-label="Next swimmer">${IC.right}</button></div>
 <div id=cinfo><div id=cdots></div><div id=cname></div><div id=cstat></div><div id=cskins></div><div id=cactw><button id=cact></button><small id=cnote></small></div></div>
 <div id=mplayw><button id=mplay class="gold big">${IC.play}<span>PLAY<small id=mplays></small></span></button>
  <div class=row2><button id=mfree>${IC.wave}<span>ENDLESS<small id=msea></small></span></button><button id=mlev>${IC.dive}<span>DIVES<small id=mlevs></small></span></button></div></div>
 <p id=ld>Shaping the seabed…</p>
</div>
<div id=sdb></div>
<div id=best class="scr hide"><header class=sh><button class="back ib" aria-label=Back>${IC.back}</button><h2>Best dives</h2></header><div class="pan wide"><div id=bstt class=seg></div><div class=fltr><span>Swimmer</span><select id=bsf><option value=-1>All swimmers</option><option value=0>Manta</option><option value=1>Shellback</option><option value=2>Sailfin</option></select></div><div id=bstl></div></div></div>
<div id=achs class="scr hide"><header class=sh><button class="back ib" aria-label=Back>${IC.back}</button><h2>Achievements</h2></header><div id=achn></div><div id=achl></div></div>
<div id=levels class="scr hide"><header class=sh><button class="back ib" aria-label=Back>${IC.back}</button><h2>Choose a dive</h2></header><div id=lvl></div><button id=lsw class=ghost><span></span></button></div>
<div id=how class="scr hide"><header class=sh><button class="back ib" aria-label=Back>${IC.back}</button><h2>How to play</h2></header><div class=howg>
<div class="pan step"><i>1</i><span class=sico>${IC.fish}</span><b>GATHER</b><p>Steer into the glowing fish. They join your tail and <b>make you faster</b>.</p></div>
<div class="pan step"><i>2</i><span class=sico>${IC.ring}</span><b>CASH IN</b><p>Fly through a ring to cash in. <b>Longer tails pay far more</b>: 10 fish = 55, 40 fish = 820. Gold rings pay ×2.</p></div>
<div class="pan step"><i>3</i><span class=sico>${IC.scissors}</span><b>DON'T GET CUT</b><p>Rock, jellies and your own tail <b>cut</b> it. Grab the loose fish back quickly.</p></div></div>
<div class="pan txt">
<p><b class=k>Win</b> Reach the first pearl on the score bar before sunset (6:00).</p>
<p><b class=k>Streak</b> No cuts between cash-ins: up to ×3. <b class=k>Graze</b> Skim past rock for a free fish.</p>
<p><b class=k>Caves</b> Sinkholes (◎ on the map) lead to a gold ring and secret pearls (+500).</p>
<p><b class=k>Grottos</b> Some mesas hide a locked grotto. Find its key fish (gold for a sealed door, cyan for a veil), keep it in your tail and fly in. Jelly-guarded grottos need no key: slip past the jellies.</p>
<p><b class=k>Swimmers</b> Manta: HOVER for tight turns. Shellback: its shell blocks a cut. Sailfin: DASH. Unlock them with Sand Dollars ${IC.sd}.</p>
<div class=ctl id=howctl>${ctlHTML()}</div></div></div>
<div id=sets class="scr hide"><header class=sh><button class="back ib" aria-label=Back>${IC.back}</button><h2>Settings</h2></header><div class="pan txt sets">
<h3>Graphics</h3>
<label>Quality <select id=sq><option value=0>Low</option><option value=1>Medium</option><option value=2>High</option></select></label>
<label>Device profile <select id=spf><option value=auto>Auto</option><option value=phone>Phone (light)</option><option value=pc>PC</option></select></label>
<small id=spn></small>
<h3>Sound</h3>
<label>Music <span class=rg><input id=smu type=range min=0 max=1 step=.05><b class=pv></b></span></label>
<label>Effects <span class=rg><input id=ssf type=range min=0 max=1 step=.05><b class=pv></b></span></label>
<h3>Controls</h3>
<label>Aim sensitivity <span class=rg><input id=sse type=range min=.4 max=2 step=.1><b class=pv></b></span></label>
<label>Invert climb <span class=sw><input id=sin type=checkbox><i></i></span></label>
<label class=tch>Touch controls <select id=stc><option value=0>Drag to aim</option><option value=1>Joystick + drag</option></select></label>
<label class=tch>Hover / dash button <select id=sft><option value=0>Hold</option><option value=1>Toggle</option></select></label>
<h3>Comfort</h3>
<label>Game speed <select id=sgs><option value=1>100%</option><option value=0.75>75%</option><option value=0.5>50% (relaxed)</option><option value=0.25>25% (slow motion)</option></select></label>
<label>Ink skin animation <select id=sim><option value=0>Full</option><option value=1>Slow</option><option value=2>Still</option></select></label>
<small id=sqn></small></div></div>
<div id=card class="scr hide"><div class="pan modal"><h2 id=ct></h2><div id=cst></div><div id=cs></div><div id=cb></div></div></div>
<div id=nogpu class="scr hide"><div class="pan modal ngw"><h2 id=ngt></h2><p id=ngp></p><button class=gold onclick="location.reload()">Try again</button></div></div>
<div id=load class="scr hide"><div class=ldw><div class=spin><i></i><i></i><i></i><b></b></div><h2 id=ldt>Shaping the seabed…</h2><div class=bar><i></i></div></div></div><div id=toast></div>`;
document.body.appendChild(ui);
const css = document.createElement('style');
css.textContent = `@font-face{font-family:Lil;src:url(data:font/woff2;base64,__LIL__) format('woff2');font-display:block}@font-face{font-family:Nun;src:url(data:font/woff2;base64,__NUN__) format('woff2');font-weight:200 1000;font-display:swap}
#ui{--gold:#ffcf4a;--gold2:#ff9d22;--cy:#5ce8ff;--txt:#eafcff;--mut:#9fd0de;--pan:linear-gradient(180deg,#0c3d54f2,#062736f2);--edge:#62e6ff55;--deep:#021821;position:fixed;inset:0;font:700 15px/1.4 Nun,system-ui,sans-serif;color:var(--txt);user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent}
:where(#ui) .ic{width:1.35em;height:1.35em;flex:none;vertical-align:-.28em}:where(#ui) .ic.sd{width:1.15em;height:1.15em;vertical-align:-.2em;filter:drop-shadow(0 1px 0 #0006)}
#ui button{font:400 18px/1.1 Lil,system-ui;letter-spacing:.03em;color:var(--txt);text-shadow:0 2px 0 #0007;background:linear-gradient(#1f8199,#0c4a62);border:2px solid #8ef4ff99;border-radius:14px;padding:11px 20px;margin:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:inset 0 2px 0 #ffffff38,inset 0 -3px 0 #0004,0 4px 0 #02202c,0 7px 14px #0007;transition:transform .07s,filter .15s,box-shadow .07s;position:relative}
#ui button:hover:not(:disabled){filter:brightness(1.14)}#ui button:active:not(:disabled){transform:translateY(3px);box-shadow:inset 0 2px 0 #ffffff38,inset 0 -2px 0 #0004,0 1px 0 #02202c,0 3px 8px #0007}
#ui button:focus-visible{outline:3px solid #fff2b0;outline-offset:3px}#ui button:disabled{filter:grayscale(.7) brightness(.75);cursor:default}
#ui button.gold{background:linear-gradient(#ffe887,#ffbb37 52%,#f38d14);color:#4a2100;text-shadow:0 1px 0 #fff7;border-color:#fff3be;box-shadow:inset 0 2px 0 #fffc,inset 0 -3px 0 #b55c0066,0 4px 0 #874205,0 7px 18px #0007,0 0 22px #ffb43a55}
#ui button.gold:active:not(:disabled){box-shadow:inset 0 2px 0 #fffc,0 1px 0 #874205,0 0 16px #ffb43a55}
#ui button.ghost{background:#04202cb0;box-shadow:none;border-color:#62e6ff44;font:800 14px Nun,system-ui;text-shadow:none}
#ui button.ib{width:48px;height:48px;padding:0;border-radius:15px;flex:none}#ui button.ib .ic{width:26px;height:26px}
#ui button.pill{width:auto;padding:0 12px 0 10px;font:400 17px Lil}
#ui button small{display:block;font:800 12px/1.2 Nun,system-ui;letter-spacing:.02em;text-shadow:none;opacity:.86;margin-top:2px}
.pan{background:var(--pan);border:2px solid var(--edge);border-radius:20px;box-shadow:inset 0 1px 0 #ffffff26,0 0 0 3px #01141c99,0 12px 30px #000a;position:relative}
.pan:before{content:'';position:absolute;inset:0;border-radius:18px;pointer-events:none;background:radial-gradient(120% 60% at 20% -10%,#7ff3ff1c,#0000 60%),radial-gradient(80% 50% at 110% 110%,#ffcf4a10,#0000 60%)}
.plate{background:linear-gradient(#0a3a50d9,#04202ed9);border:2px solid #6fe9ff40;border-radius:14px;box-shadow:inset 0 1px 0 #ffffff1f,0 4px 12px #0007;padding:6px 12px}
.hide{display:none!important}
h1,h2,h3{font-weight:400;margin:0}
#ui h2{font:400 clamp(24px,4vw,34px)/1.05 Lil,system-ui;letter-spacing:.03em;color:#ffeec2;text-shadow:0 3px 0 #02151d,0 0 20px #ffb84a55}
#ui h3{font:400 15px Lil;letter-spacing:.12em;color:var(--cy);text-transform:uppercase;margin:16px 0 2px;opacity:.9}
.scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;background:radial-gradient(120% 90% at 50% 40%,#0000 30%,#00101acc);text-align:center;padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));box-sizing:border-box;overflow:auto;gap:12px}
.scr:not(#menu)>:last-child{margin-bottom:auto}
.sh{display:flex;align-items:center;gap:14px;width:100%;max-width:960px;flex:none}.sh h2{flex:1;text-align:left}
#sdb{position:absolute;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));height:48px;box-sizing:border-box;display:flex;align-items:center;gap:7px;padding:0 16px 0 10px;border-radius:24px;background:linear-gradient(#3a2a0ce6,#1c1406e6);border:2px solid #ffd76a99;box-shadow:inset 0 1px 0 #fff3,0 4px 0 #0a0702,0 6px 14px #0008;font:400 21px Lil;color:#ffe7a0;text-shadow:0 2px 0 #000a;pointer-events:none;z-index:4}#sdb .ic.sd{width:28px;height:28px}
#sdb.bump{animation:bump .5s}@keyframes bump{30%{transform:scale(1.18)}}

#toast{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translate(-50%,-200%);visibility:hidden;display:flex;align-items:center;gap:10px;padding:8px 18px 8px 10px;border-radius:16px;background:linear-gradient(#18465ef2,#0a2a3af2);border:2px solid #ffd76acc;box-shadow:0 6px 18px #000a,0 0 18px #ffcf4a44;color:#fff3cc;font:400 17px Lil;letter-spacing:.02em;transition:transform .35s cubic-bezier(.3,1.5,.5,1),visibility 0s .35s;pointer-events:none;z-index:6;white-space:nowrap;max-width:94vw}#toast.on{transform:translate(-50%,0);visibility:visible;transition-delay:0s}#hud:not(.hide)~#toast{top:calc(max(10px,env(safe-area-inset-top)) + 66px)}#toast .ic{width:28px;height:28px;color:var(--gold)}
/* ---------------- main menu */
#menu{display:grid;grid-template-columns:minmax(250px,1fr) minmax(300px,1.25fr) minmax(250px,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;grid-template-areas:"logo logo ico" "dly stage play" "dly info play" "ld ld ld";align-items:end;justify-items:center;gap:10px 22px;padding-top:max(16px,env(safe-area-inset-top));background:radial-gradient(70% 60% at 50% 45%,#0000 40%,#00101a99)}
#logo{grid-area:logo;justify-self:start;align-self:start;text-align:left;line-height:.9}
#logo .l1{display:block;font:400 clamp(40px,6.4vw,76px)/.95 Lil;letter-spacing:.04em;background:linear-gradient(#fffbe6,#ffe38a 45%,#ffad3a 80%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #04202c) drop-shadow(0 0 22px #ffb84a77)}
#logo small{display:block;margin:8px 0 0 4px;font:800 14px Nun;letter-spacing:.14em;text-transform:uppercase;color:#aef2ff;text-shadow:0 2px 6px #000}
#mico{grid-area:ico;justify-self:end;align-self:start;display:flex;gap:8px;margin-right:150px;flex-wrap:wrap;justify-content:flex-end}
#mach #machn{position:absolute;right:-6px;top:-7px;min-width:20px;height:20px;border-radius:10px;background:#ff5a6a;color:#fff;font:900 12px/20px Nun;font-style:normal;text-shadow:none;border:2px solid #fff;padding:0 3px;box-sizing:border-box}#mach #machn:empty{display:none}
#ui #mdly{display:none}#mdly b{font-weight:400}#mdly.all{border-color:#7fffe0}
#dlyw{grid-area:dly;justify-self:stretch;align-self:end;width:100%;max-width:340px}
#dly{text-align:left;padding:14px 16px 12px}#dly h4{padding-right:58px;display:flex;align-items:center;gap:8px;margin:0 0 6px;font:400 19px Lil;letter-spacing:.04em;color:#ffeec2;text-shadow:0 2px 0 #0008}#dly h4 .ic{color:var(--cy)}#dly h4 small{margin-left:auto;font:800 12px Nun;color:var(--mut);letter-spacing:0}
.dob{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"t t r" "b b r" "s s r";gap:2px 8px;padding:9px 0;border-top:1px solid #7ff3ff1c}.dob span{grid-area:t;font-weight:800;font-size:14px;line-height:1.25}.dob .bar{grid-area:b}.dob small{grid-area:s;font-size:12px;color:var(--mut);display:flex;align-items:center;gap:4px}.dob .rw{grid-area:r;align-self:center;display:flex;align-items:center;gap:6px}
.tier{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:1px;box-shadow:0 0 0 2px #0006}.t0{background:#c98a4b}.t1{background:#d8e3ea}.t2{background:#ffcf4a}
.bar{height:8px;border-radius:5px;background:#021620;box-shadow:inset 0 1px 2px #000a;overflow:hidden}.bar>i{display:block;height:100%;width:var(--f,0%);border-radius:5px;background:linear-gradient(90deg,#3cd8ff,#ffe28a);box-shadow:0 0 8px #5ce8ff88}
.dob.done span{color:#7fffe0}.dob.done .bar>i{background:#7fffe0}
#ui .dob .rr{width:36px;height:36px;border-radius:12px}#ui .dob .rr .ic{width:20px;height:20px}
.swl{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--mut);padding:4px 0 6px}.swl .ic{width:14px;height:14px}.dbon{display:flex;align-items:center;gap:6px;padding-top:9px;border-top:1px solid #7ff3ff1c;font-size:13px;color:#ffe7a0}.dbon.got{color:#7fffe0}
#dly .x{display:none}
#stage{grid-area:stage;align-self:stretch;justify-self:stretch;position:relative;display:flex;align-items:center;justify-content:space-between;min-height:150px;touch-action:pan-y}
#ui #stage .arw{width:56px;height:56px;border-radius:50%}#ui #stage .arw .ic{width:28px;height:28px}
#cdots{display:flex;gap:9px;padding:5px 10px;border-radius:12px;background:#02161fc0;box-shadow:inset 0 0 0 1px #62e6ff33}#cdots i{width:11px;height:11px;border-radius:50%;background:#cfefff88}#cdots i.lk{background:none;box-shadow:inset 0 0 0 2px #cfefff88}#cdots i.on{background:#ffe9a0;box-shadow:0 0 10px #ffcf4a}#cdots i.on.lk{background:none;box-shadow:inset 0 0 0 2.5px #ffe9a0,0 0 10px #ffcf4a}
#cinfo{grid-area:info;display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:440px}
#cname{display:flex;align-items:center;gap:10px}#cname b{font:400 30px/1 Lil;letter-spacing:.04em;color:#fff;text-shadow:0 3px 0 #02151d,0 0 16px #5ce8ff66}
.tag{font:900 12px Nun;letter-spacing:.1em;text-transform:uppercase;padding:3px 9px;border-radius:9px;display:inline-flex;align-items:center;gap:4px}.tag .ic{width:13px;height:13px}.tag.eq{background:#0d6a55;color:#b9ffe9;border:1px solid #7fffe066}.tag.lk{background:#3a2c10;color:#ffe7a0;border:1px solid #ffd76a66}.tag.pv{background:#2a2350;color:#d9c8ff;border:1px solid #b9a0ff66}
#cstat{display:flex;flex-direction:column;gap:6px;align-items:center;font-size:12.5px;color:var(--mut)}#cstat .strow{display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap}#cstat .st{display:flex;align-items:center;gap:6px}#cstat .pp{display:flex;gap:3px}#cstat .pp i{width:13px;height:7px;border-radius:3px;background:#ffffff22}#cstat .pp i.on{background:var(--cy);box-shadow:0 0 6px #5ce8ff99}
#cstat .ab{display:flex;align-items:center;gap:5px;color:#ffe7a0;background:#0008;border-radius:9px;padding:3px 9px}#cstat .ab .ic{width:16px;height:16px}
#cskins{display:flex;gap:8px}
#ui .sk{width:76px;height:72px;padding:0;border-radius:15px;border:3px solid #ffffff30;overflow:hidden;align-items:flex-end;box-shadow:0 3px 0 #02151d,0 5px 10px #0007}
#ui .sk>small{width:100%;margin:0;padding:3px 2px;white-space:normal;overflow:hidden;-webkit-hyphens:auto;hyphens:auto;display:block!important;text-align:center;box-sizing:border-box;background:#000b;font:800 12px/1.1 Nun;opacity:1;text-shadow:none;display:flex;align-items:center;justify-content:center;gap:2px}#ui .sk .ic{width:13px;height:13px}
#ui .sk.on{border-color:#fff;box-shadow:0 0 0 3px var(--gold),0 0 18px #ffcf4a99}#ui .sk.lk:after{content:'';position:absolute;inset:0;background:#00000052}#ui .sk .lki{position:absolute;top:5px;right:5px;width:20px;height:20px;border-radius:7px;background:#000a;display:flex;align-items:center;justify-content:center;z-index:1}#ui .sk .lki .ic{width:13px;height:13px;color:#ffe7a0}#ui .sk .eqi{position:absolute;top:5px;right:5px;width:20px;height:20px;border-radius:50%;background:#14b38a;display:flex;align-items:center;justify-content:center;z-index:1;box-shadow:0 0 0 2px #fff}#ui .sk .eqi .ic{width:13px;height:13px;color:#fff}
#cactw{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:52px}#ui #cact{min-width:220px;height:50px}#ui #cact.conf{animation:cf .6s infinite alternate}@keyframes cf{to{filter:brightness(1.25);transform:scale(1.04)}}#cnote{font-size:12px;color:var(--mut)}
#ui #cact.buy{background:linear-gradient(#4a3510,#22180a);border-color:#ffd76a;color:#ffe7a0;box-shadow:inset 0 1px 0 #fff3,0 4px 0 #0a0702,0 6px 14px #0008}#ui #cact.buy.conf{background:linear-gradient(#6a4c12,#3a2a0c);animation:cf2 .7s infinite alternate}@keyframes cf2{to{box-shadow:inset 0 1px 0 #fff3,0 4px 0 #0a0702,0 0 0 4px #ffcf4a99,0 0 22px #ffcf4acc}}#menu.buying #mplay{filter:grayscale(1) brightness(.5);opacity:.75}#ui #cact.eq{background:#0b3a48cc;border-color:#7fffe066;color:#b9ffe9;box-shadow:none;cursor:default}
#mplayw{grid-area:play;justify-self:end;display:flex;flex-direction:column;gap:12px;width:100%;max-width:330px}
#ui #mplay{width:100%;height:84px;font-size:36px;border-radius:20px;gap:14px}#ui #mplay .ic{width:38px;height:38px}#mplay span,#mfree span,#mlev span{display:flex;flex-direction:column;align-items:flex-start;text-align:left}#ui #mplay small{font-size:13px;color:#5a2a00;opacity:.85;white-space:nowrap;max-width:none}#mplay span{min-width:0}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}#ui .row2 button{height:62px;font-size:20px;justify-content:flex-start;padding:0 12px;gap:8px}#ui .row2 .ic{width:26px;height:26px}#ui .row2 small{white-space:nowrap}
#ld{grid-area:ld;margin:0;font-size:12.5px;color:#bfeeff;text-shadow:0 1px 4px #000;min-height:18px}#ui #ld button{font:800 12px Nun;padding:4px 10px;margin-left:6px;border-radius:9px}
.burst{position:absolute;pointer-events:none;width:12px;height:12px;border-radius:50%;background:var(--gold);box-shadow:0 0 10px var(--gold);z-index:9}
/* phones held sideways: logo + play on the left, the swimmer in the middle, the shop on the right */
@media (orientation:landscape) and (max-height:540px){
 #menu{grid-template-columns:minmax(200px,1fr) minmax(190px,1.15fr) minmax(220px,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"logo stage ico" "play stage info" "ld ld ld";gap:6px 14px;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left))}
 #logo .l1{font-size:clamp(30px,6.4vh,44px)}#logo small{display:none}
 #mico{margin-right:0;margin-top:0;gap:6px;flex-wrap:nowrap}#ui #mico .ib{width:42px;height:42px;border-radius:13px}#ui #mico .ib .ic{width:22px;height:22px}#ui #mico .pill{width:auto}
 #ui #mdly{display:inline-flex}#dlyw{grid-area:auto;align-self:stretch;justify-self:stretch;position:fixed;inset:0;max-width:none;z-index:8;display:none;align-items:center;justify-content:center;background:#000a}#dlyw.open{display:flex}#dly{width:min(380px,92vw);max-height:92vh;overflow:auto;box-sizing:border-box}#dly .x{display:inline-flex;position:absolute;right:10px;top:10px}
 #mplayw{justify-self:stretch;align-self:end;max-width:300px;gap:8px}#ui #mplay{height:62px;font-size:28px}#ui #mplay .ic{width:30px;height:30px}#ui .row2 button{height:50px;font-size:16px}#ui .row2 .ic{width:20px;height:20px}#ui .row2 small{font-size:12px}
 #cinfo{align-self:end;gap:4px}#cname b{font-size:23px}#cstat{gap:4px;font-size:12px}#cstat .strow{gap:4px 10px}#cstat .pp i{width:9px;height:6px}#cskins{gap:6px}#ui .sk{width:clamp(50px,6.6vw,64px);height:58px;border-radius:12px}#ui .sk>small{font-size:12px;line-height:1.05;letter-spacing:-.02em}#ui #cact{height:44px;min-width:180px;font-size:16px}#cactw{min-height:44px}
 #ui #stage .arw{width:46px;height:46px}#stage{min-height:0}
 #sdb{height:38px;font-size:17px;top:max(8px,env(safe-area-inset-top))}#menu:not(.hide)~#sdb{top:calc(max(10px,env(safe-area-inset-top)) + 46px);right:auto;left:max(12px,env(safe-area-inset-left))}#sdb .ic.sd{width:22px;height:22px}#ui #mplay small{font-size:12px}
}
/* phones held upright */
@media (orientation:portrait){
 #menu{grid-template-columns:1fr;grid-template-rows:auto auto minmax(0,1fr) auto auto auto;grid-template-areas:"ico" "logo" "stage" "info" "play" "ld";gap:8px;justify-items:center}
 #logo{justify-self:center;text-align:center}#logo .l1{font-size:clamp(36px,11vw,58px)}#logo small{font-size:11px}
 #mico{justify-self:start;margin:0;gap:5px;max-width:calc(100% - 124px);justify-content:flex-start;flex-wrap:nowrap}#ui #mico .ib{width:40px;height:40px;border-radius:13px}#ui #mico .ib .ic{width:22px;height:22px}#ui #mdly{display:inline-flex;padding:0}#mdly b{position:absolute;right:-7px;top:-8px;padding:0 4px;height:19px;border-radius:9px;background:#0d6a55;border:2px solid #fff;font:900 12px/15px Nun;box-sizing:border-box}
 #dlyw{grid-area:auto;align-self:stretch;justify-self:stretch;position:fixed;inset:0;max-width:none;z-index:8;display:none;align-items:center;justify-content:center;background:#000a}#dlyw.open{display:flex}#dly{width:min(380px,92vw)}#dly .x{display:inline-flex;position:absolute;right:10px;top:10px}
 #stage{width:100%;min-height:170px}#mplayw{justify-self:stretch;max-width:none}#ui #mplay{height:72px}
 #sdb{height:42px;font-size:18px}#sdb .ic.sd{width:24px;height:24px}
}
/* ---------------- sub-screens */
.wide{width:100%;max-width:760px;padding:14px;box-sizing:border-box}
.seg{display:flex;gap:6px;background:#02161fcc;border-radius:14px;padding:5px;flex-wrap:wrap;justify-content:center}#ui .seg button{flex:1;min-width:110px;height:40px;font-size:15px;background:none;border-color:transparent;box-shadow:none;border-radius:10px;padding:0 10px}#ui .seg button.on{background:linear-gradient(#1f8199,#0c4a62);border-color:#8ef4ff99;box-shadow:inset 0 1px 0 #ffffff38}
.fltr{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin:10px 4px 6px;font-size:13px;color:var(--mut)}
#ui select{font:800 14px Nun,system-ui;color:var(--txt);background:#062a3a;border:2px solid #62e6ff66;border-radius:11px;padding:8px 10px;width:190px;cursor:pointer}
.lb{display:flex;flex-direction:column;gap:6px}.lbr{display:grid;grid-template-columns:44px 1fr auto auto;align-items:center;gap:10px;padding:8px 12px;border-radius:13px;background:#02161f99;text-align:left}.lbr.me{background:#0d4256;box-shadow:inset 0 0 0 2px #ffcf4a88}
.rk{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:400 17px Lil;background:#ffffff14;color:#cfe}.rk.r1{background:linear-gradient(#ffe887,#f39b14);color:#4a2100}.rk.r2{background:linear-gradient(#f2f6f8,#9fb2bd);color:#223}.rk.r3{background:linear-gradient(#f4b47a,#a8622e);color:#2a1300}
.lbr .nm{font-weight:900;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lbr .nm small{display:block;font-weight:700;font-size:12px;color:var(--mut)}.lbr .vl{font:400 20px Lil;color:#fff}.lbr .pearls{margin-left:4px}
.empty{padding:26px 10px;color:var(--mut)}
#achn{width:100%;max-width:960px;display:flex;align-items:center;gap:12px;font:400 17px Lil;color:#ffe7a0}#achn .bar{flex:1;height:12px}
#achl{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;width:100%;max-width:960px}
.ach{display:grid;grid-template-columns:48px 1fr;grid-template-rows:auto 1fr;gap:2px 12px;align-items:start;text-align:left;padding:10px 12px;border-radius:16px;background:#04202ccc;border:2px solid #ffffff12}.ach .bd{grid-row:span 2;width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#ffffff10;color:#ffffff40}.ach .bd .ic{width:26px;height:26px}
.ach b{font:400 16px Lil;letter-spacing:.02em}.ach small{font-size:12px;color:var(--mut);display:flex;align-items:center;gap:6px;flex-wrap:wrap}.ach .rwp{color:#ffe7a0;white-space:nowrap}
.ach.got{border-color:#ffcf4a77;background:linear-gradient(#123f52,#082a38)}.ach.got .bd{background:radial-gradient(circle at 35% 30%,#ffe887,#f39b14);color:#4a2100;box-shadow:0 0 14px #ffcf4a66}
.ach:not(.got) b{color:#cfe3ea}
#lvl{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;max-width:1000px;width:100%}
#ui #lvl button.dv{flex-direction:column;align-items:stretch;justify-content:flex-start;text-align:left;gap:6px;padding:14px;min-height:200px;border-radius:20px;background:linear-gradient(180deg,#14607a,#0a3346);font:700 13px Nun;text-shadow:none}
#lvl .dvn{display:flex;align-items:center;gap:10px}#lvl .dvn i{width:38px;height:38px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font:400 20px Lil;font-style:normal;background:#02161f;border:2px solid #8ef4ff88;color:#fff}#lvl .dvn b{font:400 21px/1.05 Lil;letter-spacing:.02em;color:#fff;text-shadow:0 2px 0 #0008}
#ui #lvl button.nx{border-color:#ffe28a;box-shadow:inset 0 2px 0 #ffffff38,0 4px 0 #02202c,0 0 20px #ffcf4a77}.nxt{align-self:flex-start;font:400 12px Lil;letter-spacing:.08em;color:#4a2100;background:var(--gold);border-radius:8px;padding:2px 8px}#lvl .tg{color:var(--mut);font-size:12.5px}#lvl .pearls{margin:4px 0}#lvl .ln{display:flex;justify-content:space-between;font-size:12.5px;color:#d8f6ff;border-top:1px solid #ffffff14;padding-top:5px}
#ui #lvl button.lk{filter:saturate(.3) brightness(.7)}#lvl .lkm{display:flex;align-items:center;gap:6px;color:#ffe7a0;margin-top:auto}
#ui #lvl button.cpl{border-color:#7fffe0;box-shadow:inset 0 2px 0 #ffffff38,0 4px 0 #02202c,0 0 18px #7fffe066}.cpb{display:inline-flex;align-items:center;gap:4px;color:#7fffe0;font:400 13px Lil;letter-spacing:.06em}
#ui #lvl button.fr{background:linear-gradient(180deg,#2a4a8a,#13234a)}#lvl .sea{margin-top:auto;padding:8px 10px;border-radius:12px;background:#0006;color:#d9e8ff;font-size:12.5px}#lvl .sea b{display:block;font:400 16px Lil;color:#fff}
.pearls{display:inline-flex;gap:5px;vertical-align:middle}.pl{width:16px;height:16px;border-radius:50%;background:#01121a;box-shadow:inset 0 2px 3px #000,0 0 0 2px #ffffff30;display:inline-block}.pl.got{background:radial-gradient(circle at 35% 30%,#fff,#e9f6ff 35%,#9fc4d6 75%,#6d93a6);box-shadow:0 0 0 2px #fff6,0 0 10px #bff}
.pearls.big .pl{width:34px;height:34px}.pearls.big{gap:12px}
.howg{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;max-width:960px;width:100%}.step{padding:16px 14px 12px;text-align:left}.step>i{position:absolute;left:-8px;top:-10px;width:32px;height:32px;border-radius:50%;background:linear-gradient(#ffe887,#f39b14);color:#4a2100;font:400 18px/32px Lil;font-style:normal;text-align:center;box-shadow:0 3px 0 #874205}
.step .sico{display:block;color:var(--gold)}.step .sico .ic{width:34px;height:34px}.step>b{display:block;font:400 20px Lil;letter-spacing:.06em;color:#ffeec2;margin:4px 0}.step p{margin:0;font-weight:600;font-size:14px;color:#d8f2fa}
.txt{max-width:960px;width:100%;box-sizing:border-box;text-align:left;padding:8px 20px 14px;font-weight:600;color:#d8f2fa}.txt p{margin:10px 0}.k{font:400 14px Lil;letter-spacing:.1em;color:var(--gold);text-transform:uppercase;margin-right:6px}
.ctl{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:14px;background:#02161f99;font-size:13.5px}
kbd{display:inline-block;min-width:16px;padding:2px 7px;margin:0 2px;border-radius:7px;background:linear-gradient(#f2fbff,#b9d7e2);color:#062433;font:900 12px Nun;text-align:center;box-shadow:0 2px 0 #4f7686}
.sets{max-width:560px}.sets label{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:9px 0;font-size:15px}.sets label>select,.sets label>.rg,.sets label>.sw{flex:none;margin-left:auto}#ui .sets select{width:min(190px,46vw)}#ui .sets .rg{width:min(250px,46vw)}
#ui .rg{display:flex;align-items:center;gap:10px;width:58%}.pv{min-width:42px;text-align:right;font:400 14px Lil;color:#ffe7a0}#ui input[type=range]{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:10px;border-radius:6px;background:linear-gradient(90deg,#3cd8ff,#ffe28a);box-shadow:inset 0 1px 3px #000a;outline:none}#ui input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#cfeefa 50%,#7fb9cc);border:2px solid #fff;box-shadow:0 2px 6px #000a;cursor:pointer}#ui input[type=range]::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:#e9f9ff;border:2px solid #fff}
.sw{position:relative;width:54px;height:30px;flex:none}.sw input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer;z-index:1}.sw i{position:absolute;inset:0;border-radius:15px;background:#02161f;box-shadow:inset 0 1px 3px #000;transition:.2s}.sw i:after{content:'';position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#cfe3ea;transition:.2s}.sw input:checked+i{background:#16a3c4}.sw input:checked+i:after{transform:translateX(24px);background:#fff}
#spn,#sqn{display:block;font-size:12px;color:var(--mut)}#ui #spn button,#ui #sqn button{font:800 12px Nun;padding:4px 10px;margin-left:6px;border-radius:9px}
#card>.modal,#load>.ldw{margin:auto!important}.modal{width:min(560px,94vw);padding:0 22px 20px;box-sizing:border-box}
#ui #ct{display:inline-block;margin:-20px auto 4px;padding:9px 34px 11px;font-size:clamp(22px,3.6vw,30px);color:#4a2100;text-shadow:0 1px 0 #fff8;background:linear-gradient(#ffe887,#ffbb37 55%,#f38d14);clip-path:polygon(0 0,100% 0,96% 50%,100% 100%,0 100%,4% 50%);filter:drop-shadow(0 4px 0 #874205)}
#cst{margin:10px 0 2px}#cst:empty{display:none}#cs{font-weight:600;color:#d8f2fa}#cs p{margin:10px 0}
#cb{display:flex;flex-direction:column;align-items:stretch;gap:10px;margin-top:14px}#ui #cb button{height:52px;font-size:19px}#ui #cb button:first-child{height:60px;font-size:24px}
.sbig{font:400 54px/1 Lil;color:#fff;text-shadow:0 4px 0 #02151d,0 0 22px #5ce8ff77}.nb{display:inline-block;margin-left:8px;padding:3px 10px;border-radius:10px;background:var(--gold);color:#4a2100;font:400 14px Lil;vertical-align:14px;animation:bump 1s infinite}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.tiles div{padding:7px 4px;border-radius:12px;background:#02161fb0;font-size:12px;color:var(--mut)}.tiles b{display:block;font:400 21px Lil;color:#fff}
.earn{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:8px 0}.earn span{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:12px;background:#3a2a0ccc;border:1px solid #ffd76a77;color:#ffe7a0;font:400 17px Lil}.earn span.rk2{background:#0d4256;border-color:#62e6ff77;color:#cff6ff}
.cpl{color:#7fffe0}.todo{font-size:13px;color:var(--mut)}
.tg2{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:8px 0}.tg2 span{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:12px;background:#02161fb0;font-size:13px}.tg2 .pl{width:14px;height:14px}
#nogpu{z-index:20;background:radial-gradient(120% 90% at 50% 40%,#0a3a50,#011a24)}.ngw{margin:auto;padding:26px 24px 22px}#ngp{font-weight:600;color:#d8f2fa;line-height:1.5;margin:14px 0 18px}
.ldw{display:flex;flex-direction:column;align-items:center;gap:14px}.ldw h2{max-width:min(560px,90vw);font-size:clamp(18px,3vw,24px)!important}
.spin{position:relative;width:70px;height:70px}.spin i{position:absolute;inset:0;border-radius:50%;border:3px solid #7ff3ff;opacity:0;animation:rip 1.8s infinite}.spin b{position:absolute;left:23px;top:23px;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#e9f6ff 35%,#9fc4d6 75%,#6d93a6);box-shadow:0 0 18px #bff;animation:bump 1.8s infinite}.spin i:nth-child(2){animation-delay:.6s}.spin i:nth-child(3){animation-delay:1.2s}@keyframes rip{from{transform:scale(.2);opacity:1}to{transform:scale(1);opacity:0}}
.ldw .bar{width:220px}.ldw .bar>i{width:40%;animation:shim 1.4s ease-in-out infinite}@keyframes shim{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
/* ---------------- HUD */
#hud>div,#hud>button,#joy{position:absolute}
#sc{left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));min-width:200px}.scrow{display:flex;align-items:baseline;gap:10px}
#scv{font:400 32px/1 Lil;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 3px 0 #02151d}#mtx{font-size:12px;color:var(--mut)}
#mtr{position:relative!important;width:min(38vw,250px);height:12px;margin:8px 8px 4px 0;border-radius:6px;background:#01121a;box-shadow:inset 0 1px 3px #000;overflow:visible}#mfill{display:block;height:100%;width:0;border-radius:6px;background:linear-gradient(90deg,#3cd8ff,#ffe28a);box-shadow:0 0 10px #5ce8ff88;transition:width .25s}
#mtr s{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#01121a;box-shadow:inset 0 2px 3px #000,0 0 0 2px #ffffff55}#mtr s.got{background:radial-gradient(circle at 35% 30%,#fff,#e9f6ff 35%,#9fc4d6 75%,#6d93a6);box-shadow:0 0 0 2px #fff,0 0 12px #bff;animation:bump .5s}
#stk{display:block;font:400 15px Lil;letter-spacing:.03em;color:#8ff;text-shadow:0 2px 0 #000a}#stk:empty{display:none}
.chips{position:static!important;display:flex;gap:10px;margin-top:2px}.chips small{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;color:#e8f6ff}.chips small:empty{display:none}.chips .ic{width:15px;height:15px}
#sun{left:50%;top:max(6px,env(safe-area-inset-top));transform:translateX(-50%);text-align:center;padding:2px 14px 4px}#sun svg{display:block}#tmr{display:block;margin-top:-10px;font:400 20px Lil;font-variant-numeric:tabular-nums;text-shadow:0 2px 0 #000a}
#hr{z-index:2;right:max(12px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top))}
#mapw{right:max(12px,env(safe-area-inset-right));top:72px;width:190px;height:190px;border-radius:50%;padding:5px;background:conic-gradient(from 0deg,#8ef4ff55,#0a3a50 25%,#8ef4ff55 50%,#0a3a50 75%,#8ef4ff55);box-shadow:0 0 0 3px #02151d,0 6px 16px #000a}#mmap{width:190px;height:190px;border-radius:50%;display:block;opacity:.94}
#mleg{right:max(6px,env(safe-area-inset-right));top:274px;width:210px;font:800 12px Nun;color:#f0fbff;text-align:center;text-shadow:0 1px 3px #000}#mleg span{display:inline-block;margin:0 5px;white-space:nowrap}#mleg b{margin-right:2px}
#tail{left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:8px;padding:6px 14px 6px 8px}.tico{color:#ffd24a;filter:drop-shadow(0 0 6px #ffb43a)}.tico .ic{width:30px;height:30px}#tln{font:400 34px/1 Lil;color:#ffe9a0;text-shadow:0 3px 0 #02151d;min-width:1ch}#tsp{font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums}#kys{font-size:20px;letter-spacing:2px}#kys:empty{display:none}
#abl{left:max(14px,env(safe-area-inset-left));bottom:calc(max(14px,env(safe-area-inset-bottom)) + 66px);display:flex;align-items:center;gap:8px;padding:5px 12px 5px 5px;border-radius:24px;background:#04202ccc;border:2px solid #6fe9ff40}#abl .cdr{position:relative;width:38px;height:38px}#abl .aico{position:absolute;left:5px;top:5px;width:38px;height:38px;display:flex;align-items:center;justify-content:center;color:#8ff}#abl .aico .ic{width:22px;height:22px}#abl small{font:400 14px Lil;letter-spacing:.04em}#abl.rdy .aico{color:#fff}#abl.rdy{border-color:#8ff}#abl.wait{opacity:.8}
.cdr{border-radius:50%;background:conic-gradient(var(--cy) calc(var(--cd,1)*360deg),#ffffff1c 0);-webkit-mask:radial-gradient(circle,#0000 58%,#000 60%);mask:radial-gradient(circle,#0000 58%,#000 60%)}
#ret{left:0;top:0;width:28px;height:28px;box-sizing:border-box;margin:-14px 0 0 -14px;border:2.5px solid #fffc;border-radius:50%;box-shadow:0 0 10px #8ff,inset 0 0 6px #8ff8;pointer-events:none;display:none}#ret:after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:4px;height:4px;border-radius:50%;background:#fff}#ret.bad{border-color:#ff5060;box-shadow:0 0 12px #f33}
#wrn{left:0;top:0;margin:-18px 0 0 -10px;font:400 34px Lil;color:#ff4a5a;-webkit-text-stroke:2px #2a0006;paint-order:stroke fill;text-shadow:0 0 14px #f00;display:none;pointer-events:none}
#nxr{left:0;top:0;pointer-events:none;display:none;text-align:center;color:#ffe9a0;font:400 14px Lil;letter-spacing:.03em;-webkit-text-stroke:3px #02151d;paint-order:stroke fill}#nxr i{display:block;font-style:normal;font-size:28px;line-height:1}#nxr small{font-size:14px}
#pops{inset:0;pointer-events:none}#pops i{position:absolute;left:50%;top:38%;font:400 34px Lil;letter-spacing:.03em;font-style:normal;color:#ffe28a;-webkit-text-stroke:4px #02151d;paint-order:stroke fill;text-shadow:0 0 18px currentColor;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,0)}#pops i span{display:inline-block;animation:popin .35s cubic-bezier(.3,1.8,.5,1)}@keyframes popin{from{transform:scale(.3)}}
#lbls i{position:absolute;left:0;top:0;font:400 19px Lil;letter-spacing:.02em;font-style:normal;color:#fff;-webkit-text-stroke:4px #02151d;paint-order:stroke fill;white-space:nowrap;display:none;pointer-events:none}
#hint{left:50%;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 76px);transform:translateX(-50%);display:flex;align-items:center;gap:10px;font:700 clamp(14px,2.2vw,17px)/1.3 Nun;text-align:left;color:#fff;width:max-content;max-width:min(84vw,600px);opacity:0;transition:opacity .4s;background:linear-gradient(#0c3d54ee,#062736ee);border:2px solid #ffcf4a88;border-radius:16px;padding:8px 14px 8px 10px;box-shadow:0 6px 16px #0009;pointer-events:none}#hint:before{content:'';flex:none;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#fff6c8,#ffcf4a 55%,#f39b14);box-shadow:0 0 12px #ffcf4a99}#hint:empty{display:none}
@media (orientation:landscape) and (max-height:540px){#hud:not(.hide)~#toast{top:auto;bottom:max(12px,env(safe-area-inset-bottom));transform:translate(-50%,200%)}#hud:not(.hide)~#toast.on{transform:translate(-50%,0)}#hint{top:calc(max(8px,env(safe-area-inset-top)) + 58px);bottom:auto!important;max-width:calc(100vw - 440px);font-size:13px;padding:6px 10px 6px 8px}#hint:before{width:20px;height:20px}}#flash{inset:0;background:radial-gradient(#0000 45%,#c040ff70);opacity:0;pointer-events:none}
#tc{inset:0}#joy{width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;border:3px solid #9ef8;background:radial-gradient(#0a304066,#0a304022);left:0;top:0;pointer-events:none}#knob{position:absolute;left:34px;top:34px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#9effff 60%,#3cb8d0);box-shadow:0 3px 8px #0008}
#ui #bflare{position:absolute!important;right:max(5vw,env(safe-area-inset-right));bottom:max(9vh,env(safe-area-inset-bottom));width:100px;height:100px;border-radius:50%;padding:0;flex-direction:column;gap:0;font-size:15px;letter-spacing:.08em}#bflare>*{pointer-events:none}#bflare .cdr{position:absolute;inset:-7px;width:auto;height:auto}#bflare .aico .ic{width:34px;height:34px}#ui #bflare.on{filter:brightness(1.35);transform:scale(.94)}#bflare.cool{opacity:.55}#bflare.pulse{animation:pu 1s infinite}@keyframes pu{50%{box-shadow:0 0 30px #8ff}}
#hud.free #sc,#hud.free #sun{display:none!important}#hud:not(.free) #dst{display:none}#dst{left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));display:flex;flex-direction:column}#dstv{font:400 28px/1 Lil;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 3px 0 #02151d}#dstb{font-size:12px;color:var(--mut);margin-top:3px}#hud.dim #dst{display:none!important}#hud.dim #mapw,#hud.dim #mleg,#hud.dim #sc,#hud.dim #sun,#hud.dim #hr,#hud.dim #tail,#hud.dim #abl,#hud.dim #lbls,#hud.dim #tc,#hud.dim #hint,#hud.dim #ret,#hud.dim #nxr,#hud.dim #wrn{display:none!important}
@media (max-width:760px),(max-height:540px){#mapw{width:118px;height:118px;top:66px;padding:4px}#mmap{width:118px;height:118px}#mleg{display:none}#sc{min-width:0;padding:5px 10px}#scv{font-size:24px}#mtr{width:min(34vw,180px)}#tln{font-size:26px}.tico .ic{width:24px;height:24px}#sun svg{width:96px;height:36px}#tmr{font-size:17px;margin-top:-8px}#ui #bflare{width:86px;height:86px}#ui .ib{width:44px;height:44px}#hint{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 62px)}#abl{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 54px)}}
@media (max-width:760px) and (orientation:portrait){.howg{grid-template-columns:1fr}.tiles{grid-template-columns:repeat(2,1fr)}#sun{left:auto;right:calc(max(12px,env(safe-area-inset-right)) + 52px);transform:none;padding:0 8px 2px}#sun svg{width:78px;height:30px}#tmr{font-size:16px;margin-top:-7px}#mtr{width:min(30vw,130px)}#mapw{top:72px}#hud:not(.hide)~#toast{top:calc(max(10px,env(safe-area-inset-top)) + 196px)}#tc:not(.hide)~#hint,#hint{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 170px)}}
@media (orientation:landscape) and (max-height:540px){.howg{grid-template-columns:repeat(3,1fr)}.step p{font-size:13px}#ui #cb button,#ui #cb button:first-child{height:44px;font-size:17px}#cb{flex-direction:row;flex-wrap:wrap}#ui #cb button{flex:1;min-width:130px}.modal{padding-bottom:14px;width:min(640px,94vw)}.sbig{font-size:40px}.tiles{grid-template-columns:repeat(6,1fr);margin:8px 0}.tiles b{font-size:17px}#cs p{margin:6px 0}}
@media (prefers-reduced-motion:reduce){#ui *{animation:none!important;transition:none!important}}`;
document.head.appendChild(css);
if (!TOUCH) for (const e of ui.querySelectorAll('.tch')) e.classList.add('hide');
// switch between touch and mouse/keyboard UI (the CrazyGames SDK reports the device type after start-up)
function setTouch(v) { v = !!v; if (v === TOUCH) return; TOUCH = v; $('#hud').classList.toggle('touch', v); $('#tc').classList.toggle('hide', !v); for (const e of ui.querySelectorAll('.tch')) e.classList.toggle('hide', !v); $('#howctl').innerHTML = ctlHTML(); if (typeof carDraw === 'function' && G.st === 'menu') carDraw(); }
