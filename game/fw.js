// FATHOMWAKE — hear the whale's melody, choose where it sits in the water, and swim it across the dark.
// Game layer over the shared WebGPU reef renderer (index.src.html). Builds its own purpose-made map.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem('fw_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('fw_' + k, JSON.stringify(v)); } catch (e) {} } };
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto');
const SPEED = Math.max(.25, Math.min(16, +(Q.get('speed') || 1)));
const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch');
const ST = Object.assign({ q: TOUCH ? 0 : 2, music: .7, sfx: .8, sens: 1, inv: 0 }, LS.get('set', {}));
const QP = [{ lod: 2, dens: 1.55, scale: .6, parts: 12000 }, { lod: 1.5, dens: 1.2, scale: .8, parts: 20000 }, { lod: 1, dens: 1, scale: 1, parts: 30000 }];
window.__QUAL = QP[ST.q] || QP[0];
const PROG = LS.get('prog', { unlocked: 1, stars: [0, 0, 0, 0, 0] });

// ------------------------------------------------------------------ musical staff
const NB = 5, BASE = -31, BSP = 3.4;                 // five depth bands, lowest first
const SYM = ['◆', '●', '▲', '■', '✦'];
const BCOL = [[.62, .35, 1], [.3, .55, 1], [.2, .95, .85], [1, .8, .25], [1, 1, 1]];
const BHEX = BCOL.map(c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
const PENT = [0, 2, 4, 7, 9];                        // band pitches (major pentatonic)
const bandY = (b, sh) => BASE + (b + (sh || 0)) * BSP;

// ------------------------------------------------------------------ level builder (purpose-built map)
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647; const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const Z0 = -165, XS = [-140, -70, 0, 70, 140];
const CFG = [
  { n: 'Kelp Cathedral', d: `<p class=lead>Answer the whale by swimming its tune. <b>Higher in the water = higher note.</b></p><ol class=steps><li><b>LISTEN</b> Swim to the glowing ring and press <b>SING</b>. The whale sings a short tune; it appears as notes on the panel at the top right.</li><li><b>PLACE IT</b> The tune is laid out in the water ahead of you. Slide it <b>up or down</b> (W/S, or drag). Its shape never changes. Keep its notes off red <b class=x>✕</b>.</li><li><b>SWIM IT</b> Press <b>Swim it!</b> You glide forward on the beat by yourself. Your only job: move <b>up/down</b> so you pass <b>through each glowing note</b>. A note you pass through becomes a bright <b>current</b> (+light). A note you miss becomes a <b class=x>gap</b>: a broken red stretch (−light).</li></ol><p class=small>Your <b>light</b> is the bar at the bottom: if it empties, the dive is lost. Cross all 3 dark gulfs; the last tune must have no gaps.</p>`, gulfs: [3, 3, 3], notes: [3, 4], span: 2, bpm: 64, nl: 4, haz: 0, key: 0, silent: 'fluke' },
  { n: 'The Rift', d: '<p class=lead><b>New: gloom jellies.</b> A jelly sits on some notes. Slide the tune up or down until no note shows a red ✕, then swim it. Touching a jelly stings.</p><p class=small>The last gulf has stone arches across it: they block depths the same way.</p>', gulfs: [2, 2, 2, 2], notes: [4, 4], span: 3, bpm: 68, nl: 4, haz: 1, key: 2, silent: 'arch' },
  { n: 'Wreck of the Lumen', d: '<p class=lead><b>New: cross-currents.</b> Mid-tune, a current can lift every lane up one step. The glowing notes move with it, so keep following them.</p><p class=small>Some tunes cannot avoid every ✕: choose the placement that loses the fewest notes. Wreck ribs block depths like jellies do.</p>', gulfs: [3, 3, 3], notes: [4, 5], span: 3, bpm: 72, nl: 3.7, haz: 2, key: 5, silent: 'wreck' },
  { n: 'Sky Isles', d: '<p class=lead><b>New: echo calls.</b> Some tunes are only shown while the whale sings. After that only the first note is visible, so remember the shape (up, down, same) before you place and swim it.</p>', gulfs: [2, 2, 2, 2], notes: [5, 5], span: 3, bpm: 74, nl: 3.7, haz: 3, key: 7, silent: 'isle' },
  { n: 'Fathomwake', d: '<p class=lead><b>New: drifting jellies.</b> At night jellies drift toward the depth they will hold as you approach. Plan for where they end up, not where they start.</p><p class=small>Longer, faster tunes. Wake the whale itself.</p>', gulfs: [3, 3, 4], notes: [5, 6], span: 4, bpm: 78, nl: 3.5, haz: 4, key: 9, silent: 'whale' }
];
const LV = [], GMAP = { reg: [], gul: [], prm: [], ship: { p: [0, -30.6, 0], yaw: 0 }, sculpt: { p: [0, -34.3, 0], yaw: 1.5708 } };
function prim(kind, x, y, z, sx, sy, sz, yaw) { GMAP.prm.push(x, y, z, kind, sx, sy, sz, yaw); }
function shape(n, span) { // random-walk melody contour, normalized to start at band offset 0..span
  for (;;) { const o = [0]; for (let k = 1; k < n; k++) o.push(o[k - 1] + [-2, -1, -1, 0, 1, 1, 2][ri(0, 6)]);
    const mn = Math.min(...o), mx = Math.max(...o); if (mx - mn <= span && mx - mn >= 1) return o.map(v => v - mn); }
}
CFG.forEach((c, li) => {
  rs = 7919 + li * 104729;
  const x0 = XS[li], L = { ...c, i: li, x0, gulfs: [], tide: 0 };
  let s = 26, phr = 0, tExp = 30;
  c.gulfs.forEach((np, gi) => {
    const last = gi === c.gulfs.length - 1, g = { s0: s, phrases: [], gi };
    for (let j = 0; j < np; j++) {
      const n = ri(c.notes[0], c.notes[1]), o = shape(n, c.span), span = Math.max(...o), starts = [];
      for (let a = 0; a <= NB - 1 - span; a++) starts.push(a);
      const ph = { o, n, s0: s + 3, blk: [], echo: false, forced: false, cross: -1, drift: c.haz >= 4 };
      ph.s1 = ph.s0 + n * c.nl; s = ph.s1;
      if (c.haz >= 1 && !(c.haz === 1 && gi === 0 && j === 0)) {
        const best = starts[ri(0, starts.length - 1)];
        const gateKind = c.haz === 1 && last ? 1 : c.haz === 2 && gi === 1 ? 3 : c.haz === 3 ? 2 : 0;
        for (const a of starts) if (a !== best) { const k = ri(0, n - 1); ph.blk.push({ k, b: a + o[k], g: gateKind }); }
        if (!last && ((c.haz === 2 && gi === 0 && j === 1) || (c.haz === 3 && gi === 2 && j === 0) || (c.haz === 4 && gi < 2 && j === 1))) {
          ph.forced = true; const k = ri(0, n - 1); ph.blk.push({ k, b: best + o[k], g: gateKind });
        }
        if (c.haz === 3 && !last && j === 0) ph.echo = true;
        if (c.haz === 2 && gi >= 1 && !last) ph.cross = ri(1, n - 1);
        // decoys that block nothing but make the water feel inhabited
        if (c.haz >= 2) for (let d = 0; d < 2; d++) { const k = ri(0, n - 1), b = ri(0, NB - 1); if (!starts.some(a => a + o[k] === b)) ph.blk.push({ k, b, g: 0 }); }
      }
      // geometry gates become part of the generated map
      for (const bl of ph.blk) if (bl.g) {
        const z = Z0 + ph.s0 + (bl.k + .5) * c.nl, y = bandY(bl.b);
        if (bl.g === 1) prim(1, x0, y, z, 22, 1.25, 0, 0);
        else if (bl.g === 3) prim(1, x0, y, z, 22, .6, 0, 0);
        else prim(2, x0 + ri(-1, 1), y, z, 2.6, 1.15, 1.8, rnd() * 3);
      }
      g.phrases.push(ph); phr++; tExp += n * 120 / c.bpm + 9;
    }
    s += 3; g.s1 = s; L.gulfs.push(g);
    GMAP.gul.push([li, g.s0, g.s1, 0]);
    if (!last) { s += 22; tExp += 8; }
  });
  L.end = s + 14; L.len = s + 30; L.tide = Math.round(tExp + 120); L.phr = phr;
  GMAP.reg.push([x0, Z0, 0, L.len]);
  if (c.silent === 'fluke') GMAP.sculpt = { p: [x0, -34.3, Z0 + L.end], yaw: 1.5708 };
  if (c.silent === 'wreck') GMAP.ship = { p: [x0 + 2, -30.4, Z0 + L.end + 4], yaw: 0 };
  if (c.silent === 'arch') prim(4, x0, -34, Z0 + L.end, 12, 2.2, 0, 0);
  if (c.silent === 'isle') prim(2, x0, -22, Z0 + L.end + 2, 6, 2.4, 5, .6);
  LV.push(L);
});
window.__GAMEMAP = GMAP;

// ------------------------------------------------------------------ UI
const ui = document.createElement('div'); ui.id = 'ui';
ui.innerHTML = `
<div id=hud class=hide>
 <div id=hl><b id=lvn></b><span id=tmr>5:00</span></div>
 <div id=hr><button id=bp aria-label=Pause>❚❚</button></div>
 <div id=cmp><div id=arw><svg width=40 height=40 viewBox='-20 -20 40 40'><path d='M0-18L11 14L0 6L-11 14Z' fill=currentColor stroke=#003 stroke-width=1.5 /></svg></div><small id=cdist></small></div>
 <div id=tgt></div>
 <canvas id=staff width=220 height=172></canvas>
 <div id=ebar><i id=efill></i></div>
 <div id=stage class=hide><b id=stN></b><span id=stT></span></div><div id=cue class=hide></div><div id=fb></div>
 <div id=prompt></div><div id=msg></div><div id=flash></div>
 <div id=tc class=${TOUCH ? '' : 'hide'}><div id=joy><i id=knob></i></div><button id=bboost>BOOST</button><button id=bsing>SING</button></div>
 <div id=pbt class=hide><button id=bre>↻ Hear again</button><button id=bgo>Swim it! ➜</button></div>
</div>
<div id=menu class=scr>
 <h1>FATHOMWAKE</h1><h2>sing back to the whale</h2>
 <p id=ld>Growing the reef…</p>
 <div class=col id=mm><button id=mplay disabled>Play</button><button id=mlev>Dives</button><button id=mhow>How to play</button><button id=mset>Settings</button></div>
</div>
<div id=levels class="scr hide"><h2>Choose a dive</h2><div id=lvl></div><button class=back>Back</button></div>
<div id=how class="scr hide"><h2>How to play</h2><div class=txt>
<p class=lead>The whale sings a tune. You answer by swimming it. <b>Your depth is the pitch: higher in the water = higher note.</b></p>
<ol class=steps><li><b>LISTEN</b> Swim to the glowing ring and press <b>SING</b>. The whale sings a short tune; it appears as notes on the panel at the top right.</li><li><b>PLACE IT</b> The tune is laid out in the water ahead of you. Slide it <b>up or down</b> (W/S, or drag). Its shape never changes. Keep its notes off red <b class=x>✕</b>.</li><li><b>SWIM IT</b> Press <b>Swim it!</b> You glide forward on the beat by yourself. Your only job: move <b>up/down</b> so you pass <b>through each glowing note</b>. A note you pass through becomes a bright <b>current</b> (+light). A note you miss becomes a <b class=x>gap</b>: a broken red stretch (−light).</li></ol>
<p><b>Win a dive:</b> cross every dark gulf, and swim the <b>last tune</b> of the last gulf perfectly.<br><b>Lose:</b> your light bar empties, or the tide timer (top left) runs out.<br><b>Missed notes?</b> Swim back to the end of that gulf and press SING to try it again (costs 20 s of tide).</p>
<p class=small>${TOUCH ? '<b>Touch:</b> left stick swims, drag on the right to look, SING button to sing. During a tune: drag anywhere up/down.' : '<b>Keys:</b> WASD swim, mouse look (click the game first), Q/E up/down, Shift boost, Space = SING. During a tune: W/S or ↑/↓ move up/down, Space = Swim it!, R = hear again. Esc/P pause.'}</p></div><button class=back>Back</button></div>
<div id=sets class="scr hide"><h2>Settings</h2><div class=txt>
<label>Graphics <select id=sq><option value=0>Low (phones)</option><option value=1>Medium</option><option value=2>High</option></select></label>
<label>Music <input id=smu type=range min=0 max=1 step=.05></label>
<label>Effects <input id=ssf type=range min=0 max=1 step=.05></label>
<label>Look speed <input id=sse type=range min=.4 max=2 step=.1></label>
<label>Invert vertical look <input id=sin type=checkbox></label>
<small id=sqn></small></div><button class=back>Back</button></div>
<div id=card class="scr hide"><h2 id=ct></h2><p id=cs></p><div id=cst></div><div class=col id=cb></div></div>`;
document.body.appendChild(ui);
const css = document.createElement('style');
css.textContent = `#ui{position:fixed;inset:0;font:15px/1.4 system-ui,sans-serif;color:#dff;user-select:none;-webkit-user-select:none;touch-action:none}
#ui button{font:inherit;color:#eff;background:#0a3a4ccc;border:1px solid #7ee8ff66;border-radius:22px;padding:10px 22px;margin:5px;min-width:170px;cursor:pointer;backdrop-filter:blur(6px)}
#ui button:hover:not(:disabled){background:#12607acc}#ui button:disabled{opacity:.45}
.scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;background:radial-gradient(#0000,#001018b0);text-align:center;padding:16px;box-sizing:border-box;overflow:auto}
#ui .scr>:first-child{margin-top:auto}#ui .scr>:last-child{margin-bottom:auto}
.hide{display:none!important}.col{display:flex;flex-direction:column;align-items:center}
h1{font:300 clamp(30px,8vw,70px)/1 Georgia,serif;letter-spacing:.16em;margin:0;color:#bff8ff;text-shadow:0 0 24px #4df}h2{font:300 clamp(17px,3.4vw,26px) Georgia,serif;letter-spacing:.1em;margin:8px 0 18px;color:#9fe}
.txt{max-width:600px;text-align:left;background:#00202ccc;border-radius:14px;padding:6px 18px}.txt label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0;min-width:min(420px,80vw)}
#ui select{font:inherit;color:#eff;background:#0a3a4c;border:1px solid #7ee8ff66;border-radius:10px;padding:6px 8px;width:55%}#ui input[type=range]{width:55%;accent-color:#6ef0ff}#ui input[type=checkbox]{width:22px;height:22px;accent-color:#6ef0ff}
#lvl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;max-width:820px;width:100%}#lvl button{min-width:0;border-radius:14px;padding:14px}
#hud div,#hud canvas{position:absolute}#hl{left:12px;top:10px;font-size:14px;text-shadow:0 0 6px #000,0 0 2px #000}#hl b{display:block;font:400 17px Georgia,serif;color:#e8ffff}#tmr{font-variant-numeric:tabular-nums;font-size:22px}
#hr{z-index:2;right:10px;top:8px}#hr button{min-width:0;padding:6px 12px}
#cmp{left:50%;top:8px;transform:translateX(-50%);text-align:center}#arw{position:static!important;color:#9ff;filter:drop-shadow(0 0 6px #4ef);height:40px}#cdist{font-size:15px;text-shadow:0 0 6px #000;background:#00182570;border-radius:8px;padding:1px 8px}
#tgt{z-index:3;pointer-events:none;width:54px;height:54px;margin:-27px 0 0 -27px;border:2px solid #fff9;border-radius:50%;box-shadow:0 0 12px #8ff;display:none;left:0;top:0}
#staff{right:10px;top:54px;width:220px;height:172px;border-radius:12px;background:#00141ccc;border:1px solid #7ee8ff44}
#ebar{left:50%;bottom:18px;transform:translateX(-50%);width:min(46vw,360px);height:10px;border-radius:6px;background:#0008;border:1px solid #9ef5}#efill{display:block;height:100%;width:100%;border-radius:6px;background:linear-gradient(90deg,#4cf,#bfe,#fff8c0)}
#prompt{left:50%;bottom:42px;transform:translateX(-50%);font:400 clamp(15px,2.6vw,20px) Georgia,serif;text-align:center;color:#e8ffff;text-shadow:0 0 10px #000,0 0 3px #000;width:80%}
#msg{left:50%;top:30%;transform:translateX(-50%);font:400 clamp(18px,3.4vw,28px) Georgia,serif;color:#dff;text-shadow:0 0 14px #2cf,0 0 3px #000;opacity:0;transition:opacity .5s;text-align:center;width:90%}
#flash{inset:0;background:radial-gradient(#0000 40%,#a030ff80);opacity:0;pointer-events:none;transition:opacity .4s}
#tc{inset:0}#joy{left:6vw;bottom:9vh;width:130px;height:130px;border-radius:50%;border:2px solid #9ef5;background:#0a304044}#knob{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:#9effffaa}
#bsing,#bboost{position:absolute!important;right:5vw;min-width:0!important;width:84px;height:84px;border-radius:50%!important;padding:0!important}#bsing{bottom:10vh}#bboost{bottom:calc(10vh + 98px)}
#bsing:active,#bboost:active,#pbt button:active{background:#2a9ab8cc!important;transform:scale(.94)}
#hud.dim #cmp,#hud.dim #tgt,#hud.dim #hr,#hud.dim #tc,#hud.dim #msg,#hud.dim #ebar,#hud.dim #staff,#hud.dim #prompt,#hud.dim #pbt,#hud.dim #stage,#hud.dim #cue{display:none!important}
#hud.duet #joy,#hud.duet #bboost{display:none}
#stage{left:50%;top:8px;transform:translateX(-50%);text-align:center;background:#00202cdd;border:1px solid #7ee8ff66;border-radius:14px;padding:6px 18px 8px;width:max-content;max-width:min(60vw,560px);font-size:15px;line-height:1.35}#stN{display:block;font:700 13px system-ui;letter-spacing:.22em;color:#8ff}
#cue{left:22%;top:46%;transform:translate(-50%,-50%);font:700 clamp(22px,4vw,34px) system-ui;color:#fff;text-shadow:0 0 10px #000,0 0 18px #2cf;text-align:center;line-height:1.1}#fb{left:22%;top:calc(46% + 62px);transform:translateX(-50%);font:700 16px system-ui;text-shadow:0 0 8px #000;opacity:0;transition:opacity .4s;white-space:nowrap}#cue small{display:block;font:500 13px system-ui;opacity:.85}#cue.ok{color:#9fffc0;text-shadow:0 0 10px #000,0 0 18px #3f8}
#pbt{left:50%;bottom:calc(64px + 4.2em);transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap}#pbt button{min-width:0!important;padding:11px 22px!important}#bgo{font-size:19px!important;background:#126a80ee!important;box-shadow:0 0 18px #4df}
.steps{padding-left:0;list-style:none;counter-reset:s;text-align:left;margin:8px 0}.steps li{counter-increment:s;margin:8px 0;padding-left:34px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;top:0;width:24px;height:24px;border-radius:50%;background:#1a8aa8;text-align:center;font-weight:700;line-height:24px}.steps b:first-child{display:block;letter-spacing:.15em;color:#8ff;font-size:13px}.lead{font-size:17px}.small{font-size:13px;opacity:.9}.x{color:#ff6a6a}#cs{text-align:left;max-width:600px}#cs .steps,#cs p{margin:6px 0}
#cst{font-size:34px;letter-spacing:6px;color:#ffe680;text-shadow:0 0 12px #fd5}#cs{max-width:560px}
@media (max-height:430px){h1{font-size:30px}h2{margin:4px 0 8px;font-size:17px}#ui button{padding:7px 16px;margin:3px}#ui .scr{padding:8px}#staff{width:160px;height:125px;top:50px}#pbt{bottom:92px}#stage{max-width:52vw;font-size:13px;padding:4px 12px}}`;
document.head.appendChild(css);

// ------------------------------------------------------------------ audio (all synthesized)
const AU = { ctx: null, mus: null, sfx: null, on: false, t: 0, step: 0, chord: 0, voices: null };
const hz = n => 146.83 * Math.pow(2, n / 12);
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const c = AU.ctx = new C(), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
  AU.mus = c.createGain(); AU.sfx = c.createGain(); AU.mus.connect(comp); AU.sfx.connect(comp);
  const len = c.sampleRate * 3.4, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = c.createConvolver(); rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .9; rev.connect(rg); rg.connect(comp); AU.mus.connect(rev); AU.sfx.connect(rev);
  setVol(); padStart(); AU.on = true;
}
function setVol() { if (!AU.ctx) return; AU.mus.gain.value = ST.music * .55; AU.sfx.gain.value = ST.sfx * .8; }
const CHORDS = [[0, 7, 11, 14, 16], [-3, 4, 7, 11, 14], [-7, 0, 4, 9, 11], [-5, 2, 7, 9, 14]];
function padStart() {
  const c = AU.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = .7;
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .045; lg.gain.value = 500; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.15, c.currentTime, 4); f.connect(g); g.connect(AU.mus); AU.padG = g;
  AU.voices = [];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) { const o = c.createOscillator(); o.type = k ? 'triangle' : 'sawtooth'; o.detune.value = (k ? 7 : -7) + i * 1.3;
    const vg = c.createGain(); vg.gain.value = k ? .09 : .035; o.connect(vg); vg.connect(f); o.start(); AU.voices.push(o); }
  const sub = c.createOscillator(); sub.frequency.value = hz(-12); const sg = c.createGain(); sg.gain.value = .12; sub.connect(sg); sg.connect(g); sub.start();
  setChord(0);
}
function setChord(i) { const c = AU.ctx, ch = CHORDS[i % 4], k = G.lv ? G.lv.key : 0; for (let v = 0; v < AU.voices.length; v++) AU.voices[v].frequency.setTargetAtTime(hz(ch[v >> 1] + k) * (v & 1 ? 2 : 1), c.currentTime, 1.6); }
function bell(n, when, vol, dur, oct) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime + (when || 0), f = hz(n) * (oct || 2), g = c.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  for (let i = 0; i < 4; i++) { const o = c.createOscillator(); o.frequency.value = f * [1, 2.01, 3.98, 5.43][i]; const og = c.createGain(); og.gain.value = [1, .35, .12, .06][i]; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .05); }
  g.connect(AU.sfx);
}
function whaleNote(n, when, dur) { // low, sliding, breathy whale voice an octave below the band pitch
  const c = AU.ctx; if (!c) return; const t = c.currentTime + (when || 0), f = hz(n);
  for (let i = 0; i < 2; i++) { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .18);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5; vg.gain.value = f * .012; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + .3);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(i ? .05 : .22, t + .12); g.gain.setTargetAtTime(0, t + dur * .8, .18); o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + .6); }
}
function noise(dur, ff, vol) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.frequency.setValueAtTime(ff, t); f.frequency.exponentialRampToValueAtTime(ff * .2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t);
}
function tone(f0, f1, dur, vol, type) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + .05);
}
const bandPitch = b => PENT[b] + (G.lv ? G.lv.key : 0);
const SFX = {
  click() { tone(880, 660, .08, .12, 'triangle'); }, tick() { tone(1400, 1300, .05, .04, 'triangle'); },
  note(b) { bell(bandPitch(b), 0, .3, 2.4); }, gap() { tone(120, 60, .45, .3); noise(.4, 500, .25); },
  sting() { noise(.5, 900, .5); tone(200, 60, .5, .35); }, bump() { tone(90, 50, .3, .4, 'triangle'); noise(.25, 300, .3); },
  place() { tone(520, 600, .07, .07, 'triangle'); }, start() { tone(300, 1200, .6, .2); },
  phrase(ok) { if (ok) [0, 4, 7].forEach((n, i) => bell(bandPitch(2) + n, i * .08, .16, 3)); },
  win() { const L = G.lv; L.gulfs[L.gulfs.length - 1].phrases.forEach((p, j) => p.o.forEach((o, k) => bell(bandPitch(Math.min(4, o)), (j * 5 + k) * .2, .2, 3.5))); },
  lose() { [12, 9, 7, 4, 0].forEach((n, i) => bell(n - 12, i * .28, .2, 3, 1)); noise(2, 300, .3); },
  whale() { tone(80, 130, 2.2, .25); tone(130, 70, 2.8, .18, 'triangle'); }
};
function musicTick(dt) {
  if (!AU.on) return; AU.t -= dt;
  if (AU.t <= 0) { AU.t = 3 + Math.random() * 2.5; const ch = CHORDS[AU.chord % 4], n = ch[(Math.random() * 5) | 0] + (Math.random() < .5 ? 12 : 0) + (G.lv ? G.lv.key : 0);
    if (G.st !== 'cross' && G.st !== 'call') bell(n, 0, .06, 4.5, 1); if (++AU.step % 4 == 0) setChord(++AU.chord); }
}

// ------------------------------------------------------------------ state
const G = { st: 'load', li: 0, lv: LV[0], wt: 0, t: 0, tm: 300, en: 100, gi: 0, pi: 0, start: 2, sel: 2, ni: -1, nt: 0, inBand: 0, cs: 0, sh: 0,
  res: [], gres: [], v: [0, 0, 0], prompt: '', msgT: 0, hurtT: 0, ride: 0, resing: -1, woke: false, stats: null, callT: 0, wp: [0, -12, 0], wd: [0, 0, 1], fdt: .016, wakeT: 0, vk: 0 };
let A = null; const cam = { p: [0, -30, 0], yaw: 0, pitch: 0 };
const K = Object.create(null); let joyX = 0, joyY = 0, joyId = -1, lookId = -1, lx = 0, ly = 0, dragAcc = 0, singReq = false, goReq = false, boostTouch = false;
function sdf(x, y, z) {
  const S = A.SDG; if (!S) return 99;
  let gx = (x + 288) / 2, gy = (y + 64) / 2, gz = (z + 288) / 2; gx = Math.min(Math.max(gx, 0), 287.999); gy = Math.min(Math.max(gy, 0), 31.999); gz = Math.min(Math.max(gz, 0), 287.999);
  const ix = gx | 0, iy = gy | 0, iz = gz | 0, fx = gx - ix, fy = gy - iy, fz = gz - iz, i = ix + 289 * (iy + 33 * iz), sz = 289 * 33;
  const a = S[i] * (1 - fx) + S[i + 1] * fx, b = S[i + 289] * (1 - fx) + S[i + 290] * fx, c = S[i + sz] * (1 - fx) + S[i + sz + 1] * fx, d = S[i + sz + 289] * (1 - fx) + S[i + sz + 290] * fx;
  return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
}
const gul = () => G.lv.gulfs[G.gi], phr = () => gul().phrases[G.pi];
const zOf = s => Z0 + s;
// blocked band for phrase note k (with jelly drift)
function blocked(ph, k, b) { for (const bl of ph.blk) if (bl.k === k && bl.b === b) return bl.g ? 2 : 1; return 0; }

// ------------------------------------------------------------------ flow
function startLevel(i) {
  G.li = i; const L = G.lv = LV[i]; G.tm = L.tide; G.en = 100; G.gi = 0; G.pi = 0; G.woke = false; G.resing = -1; G.t = 0; G.hurtT = 0; G.msgT = 0;
  G.res = L.gulfs.map(g => g.phrases.map(p => new Int8Array(p.n).fill(-1)));   // -1 unsung, 0 gap, 1 current
  G.stats = { notes: 0, hit: 0, stings: 0, resings: 0 };
  cam.p[0] = L.x0; cam.p[1] = -27; cam.p[2] = zOf(6); cam.yaw = 0; cam.pitch = 0; G.v.fill(0);
  whaleTo(0); if (AU.ctx) setChord(AU.chord);
  hudShow(true); G.st = 'intro'; $('#msg').style.opacity = 0;
  card(L.n, L.d, '', [['Begin dive', () => { G.st = 'swim'; lockPointer(); }]], 'Dive ' + (i + 1) + ' of 5 · tide ' + fmt(L.tide));
  updHud(true);
}
function whaleTo(gi) { const L = G.lv, g = L.gulfs[Math.min(gi, L.gulfs.length - 1)]; G.wtg = [L.x0 - 6, -12, zOf(g.s0 - 1)]; }
function beginDuet(gi) {
  G.gi = gi; G.pi = 0; SFX.start(); setDuet(true); call();
}
function call() {
  const ph = phr(); G.st = 'call'; G.callT = 0; G.ni = -1; G.sh = 0;
  const beat = 60 / G.lv.bpm;
  G.callLen = .3 + ph.n * beat + .6;
  G.start = Math.max(0, Math.min(G.sel, NB - 1 - Math.max(...ph.o)));
  ph.o.forEach((o, k) => whaleNote(bandPitch(G.start + o) - 12, .3 + k * beat, beat * .9)); SFX.whale();
  setPrompt(''); $('#pbt').classList.add('hide');
  setStage('1 · LISTEN', ph.echo ? 'ECHO TUNE: remember its shape now. It will be hidden after this.' : 'The whale sings ' + ph.n + ' notes. Watch them appear on the panel →');
}
function place() {
  const ph = phr(); G.st = 'place'; $('#pbt').classList.remove('hide'); $('#bre').classList.toggle('hide', ph.echo);
  setStage('2 · PLACE IT', (ph.forced ? 'Every position hits a ✕ here: pick the one that loses the fewest notes. ' : 'Slide the tune up or down until no note shows a red ✕. ') + (TOUCH ? 'Drag up/down, then tap Swim it!' : 'Use W/S (or ↑/↓), then press Space.'));
}
function cross() {
  G.st = 'cross'; $('#pbt').classList.add('hide'); G.ni = -1; G.sel = G.start + phr().o[0]; G.cs = 0; G.inBand = 0; G.nt = 0;
  setStage('3 · SWIM IT', 'You move forward by yourself. ' + (TOUCH ? 'Drag up/down' : 'Press W/S') + ' to pass through each glowing note.'); SFX.start();
}
function setDuet(v) { $('#hud').classList.toggle('duet', v); if (!v) { $('#pbt').classList.add('hide'); setPrompt(''); setStage('', ''); $('#cue').classList.add('hide'); } }
function hearAgain() { if (G.st !== 'place' || phr().echo) return; G.sel = G.start; call(); }
function phraseDone() {
  const ph = phr(), r = G.res[G.gi][G.pi]; let ok = 1; for (let k = 0; k < ph.n; k++) if (r[k] !== 1) ok = 0; SFX.phrase(ok);
  const L = G.lv, lastG = G.gi === L.gulfs.length - 1, lastP = G.pi === gul().phrases.length - 1;
  if (lastG && lastP) {
    setDuet(false);
    if (ok) { G.woke = true; G.st = 'wake'; G.wakeT = 0; SFX.win(); toast(WAKE[L.silent], 4.5); return; }
    G.st = 'swim'; toast('The silence holds: the final call needs every note. Press ' + (TOUCH ? 'SING' : 'Space') + ' to sing it again.', 4.5); return;
  }
  if (!lastP) { G.pi++; toast(ok ? 'Flawless!' : 'Next call', 1.2); call(); return; }
  setDuet(false); G.st = 'swim'; whaleTo(G.gi + 1);
  const gaps = countGaps(G.gi); toast(gaps ? gaps + (gaps > 1 ? ' gaps' : ' gap') + ' left in the dark. You can re-sing here, or swim on.' : 'The gulf sings back. Swim on!', 3);
  G.gi++; G.pi = 0;
}
function countGaps(gi) { let n = 0; for (const r of G.res[gi]) for (const v of r) if (v !== 1) n++; return n; }
function resing(gi) {
  const L = G.lv, last = gi === L.gulfs.length - 1, g = L.gulfs[gi];
  G.tm -= 20; G.stats.resings++; G.st = 'ride'; G.ride = 0; G.gi = gi; G.pi = last ? g.phrases.length - 1 : 0;
  for (let j = G.pi; j < g.phrases.length; j++) G.res[gi][j].fill(-1);
  setDuet(true); setPrompt('Riding your current back…'); SFX.start();
}
function finish(win) {
  setDuet(false); if (document.exitPointerLock) document.exitPointerLock(); $('#tgt').style.display = 'none';
  const L = G.lv;
  if (win) {
    const acc = G.stats.notes ? G.stats.hit / G.stats.notes : 0, stars = 1 + (acc >= .85 ? 1 : 0) + (G.en >= 50 ? 1 : 0);
    PROG.stars[G.li] = Math.max(PROG.stars[G.li], stars); PROG.unlocked = Math.max(PROG.unlocked, Math.min(5, G.li + 2)); LS.set('prog', PROG);
    G.st = 'win'; const last = G.li === 4;
    card(last ? 'The whale listens' : 'The silent place wakes', `${L.n}: ${Math.round(acc * 100)}% of notes sung into current, ${Math.round(G.en)}% light, ${fmt(G.tm)} of tide to spare${G.stats.resings ? ', ' + G.stats.resings + ' re-sing' + (G.stats.resings > 1 ? 's' : '') : ''}.` + (last ? '<br><br>Your song circles the reef, and the whale answers it.' : ''),
      '★'.repeat(stars) + '☆'.repeat(3 - stars), last ? [['Replay', () => startLevel(4)], ['Main menu', menu]] : [['Next dive', () => startLevel(G.li + 1)], ['Replay', () => startLevel(G.li)], ['Main menu', menu]]);
  } else {
    G.st = 'lose'; SFX.lose();
    card(G.en <= 0 ? 'Your light goes out' : 'The tide turns', G.en <= 0 ? 'Too much of the crossing was cold dark water. Place each phrase where nothing blocks it, and re-sing gulfs that went badly.' : 'The tide ran out. Re-sings cost tide, so use them where they matter most: the last gulf.', '', [['Try again', () => startLevel(G.li)], ['Main menu', menu]]);
  }
}
const DUET_ST = ['call', 'place', 'cross', 'ride'];
const WAKE = { fluke: 'The stone fluke remembers its song', arch: 'The great arch rings', wreck: 'The Lumen\'s lanterns kindle', isle: 'The sky isle hums awake', whale: 'The whale turns to listen' };
const fmt = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------ input
addEventListener('keydown', e => { auInit(); K[e.code] = 1;
  if (e.code === 'Space' || e.code === 'Enter') { if (G.st === 'place') goReq = true; else singReq = true; e.preventDefault(); }
  if (e.code === 'KeyR' && G.st === 'place') hearAgain();
  if ((G.st === 'place' || G.st === 'cross') && !e.repeat) { if (e.code === 'KeyW' || e.code === 'ArrowUp') step(1); if (e.code === 'KeyS' || e.code === 'ArrowDown') step(-1); }
  if ((e.code === 'Escape' && !document.pointerLockElement) || e.code === 'KeyP') togglePause(); });
addEventListener('keyup', e => { K[e.code] = 0; });
addEventListener('wheel', e => { if (G.st === 'place' || G.st === 'cross') step(e.deltaY < 0 ? 1 : -1); }, { passive: true });
function step(d) {
  if (G.st === 'place') { const ph = phr(), mx = NB - 1 - Math.max(...ph.o), ns = Math.max(0, Math.min(mx, G.start + d)); if (ns !== G.start) { G.start = ns; SFX.place(); bell(bandPitch(ns + ph.o[0]), 0, .12, 1.2); } }
  else if (G.st === 'cross') { const ns = Math.max(0, Math.min(NB - 1, G.sel + d)); if (ns !== G.sel) { G.sel = ns; } }
}
function lockPointer() { if (!TOUCH && A && A.cv.requestPointerLock) { try { const r = A.cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } }
addEventListener('mousemove', e => { if (!A || document.pointerLockElement !== A.cv) return;
  if (G.st === 'swim') look(e.movementX, e.movementY, .0022);
  else if (G.st === 'place' || G.st === 'cross') { dragAcc -= e.movementY; while (dragAcc > 60) { dragAcc -= 60; step(1); } while (dragAcc < -60) { dragAcc += 60; step(-1); } } });
function look(dx, dy, k) { cam.yaw -= dx * k * ST.sens; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch - dy * k * ST.sens * (ST.inv ? -1 : 1))); }
const tc = $('#tc'), joy = $('#joy'), knob = $('#knob');
function joySet(cx, cy) { const r = joy.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2; let dx = (cx - mx) / 55, dy = (cy - my) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joyX = dx; joyY = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
tc.addEventListener('pointerdown', e => { auInit(); if (e.target.tagName === 'BUTTON') return;
  if (G.st === 'place' || G.st === 'cross') { lookId = e.pointerId; ly = e.clientY; dragAcc = 0; return; }
  if (e.clientX < innerWidth * .45 && joyId < 0) { joyId = e.pointerId; joySet(e.clientX, e.clientY); } else if (lookId < 0) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } });
addEventListener('pointermove', e => {
  if (e.pointerId === joyId) joySet(e.clientX, e.clientY);
  else if (e.pointerId === lookId) {
    if (G.st === 'place' || G.st === 'cross') { dragAcc -= e.clientY - ly; ly = e.clientY; const th = Math.max(26, innerHeight * .07); while (dragAcc > th) { dragAcc -= th; step(1); } while (dragAcc < -th) { dragAcc += th; step(-1); } }
    else if (G.st === 'swim') { look(e.clientX - lx, e.clientY - ly, .0045); lx = e.clientX; ly = e.clientY; } } });
const pend = e => { if (e.pointerId === joyId) { joyId = -1; joyX = joyY = 0; knob.style.transform = ''; } if (e.pointerId === lookId) lookId = -1; };
addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
$('#bsing').addEventListener('pointerdown', e => { if (G.st === 'place') goReq = true; else singReq = true; e.preventDefault(); });
$('#bboost').addEventListener('pointerdown', e => { boostTouch = true; e.preventDefault(); });
$('#bboost').addEventListener('pointerup', () => boostTouch = false); $('#bboost').addEventListener('pointerleave', () => boostTouch = false);
$('#bgo').addEventListener('click', () => { goReq = true; });
$('#bre').addEventListener('click', () => { SFX.click(); hearAgain(); });
if (!TOUCH) addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON' && A && G.st !== 'menu' && document.pointerLockElement !== A.cv && ['swim', 'place', 'cross', 'call'].includes(G.st)) lockPointer(); });
document.addEventListener('pointerlockchange', () => { if (!TOUCH && A && document.pointerLockElement !== A.cv && G.st === 'swim') togglePause(); });

// ------------------------------------------------------------------ UI flow
const scr = id => { for (const s of ['#menu', '#levels', '#how', '#sets', '#card']) $(s).classList.toggle('hide', s !== id); $('#hud').classList.toggle('dim', !!id); };
function hudShow(v) { $('#hud').classList.toggle('hide', !v); }
function toast(t, d) { const m = $('#msg'); m.textContent = t; m.style.opacity = 1; G.msgT = d; }
let fbT = 0; function fb(t, ok) { const e = $('#fb'); e.textContent = t; e.style.color = ok ? '#9fffc0' : '#ff8a8a'; e.style.opacity = 1; fbT = 1.3; }
let lastStage = null; function setStage(n, t) { const k = n + '|' + t; if (k === lastStage) return; lastStage = k; $('#stage').classList.toggle('hide', !n); $('#stN').textContent = n; $('#stT').textContent = t; }
let lastPrompt = null; function setPrompt(t) { if (t !== lastPrompt) { lastPrompt = t; $('#prompt').textContent = t; } }
function card(title, text, stars, btns, sub) {
  scr('#card'); $('#ct').textContent = title; $('#cs').innerHTML = (sub ? '<small>' + sub + '</small><br>' : '') + text; $('#cst').textContent = stars;
  const cb = $('#cb'); cb.innerHTML = ''; for (const [l, f] of btns) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { SFX.click(); auInit(); scr(null); f(); }; cb.appendChild(b); }
}
function menu() { G.st = 'menu'; hudShow(false); setDuet(false); scr('#menu'); $('#mplay').textContent = PROG.unlocked > 1 ? 'Continue (dive ' + Math.min(PROG.unlocked, 5) + ')' : 'Play'; if (document.exitPointerLock) document.exitPointerLock(); }
function levels() {
  scr('#levels'); const el = $('#lvl'); el.innerHTML = '';
  LV.forEach((l, i) => { const b = document.createElement('button'), lock = i + 1 > PROG.unlocked; if (lock) b.style.opacity = .5;
    b.innerHTML = `<b>${i + 1}. ${l.n}</b><br><span style="color:#ffe680">${'★'.repeat(PROG.stars[i])}${'☆'.repeat(3 - PROG.stars[i])}</span><br><small>${lock ? 'locked' : l.phr + ' calls · ' + fmt(l.tide)}</small>`;
    b.onclick = () => { SFX.click(); auInit(); if (lock) { b.querySelector('small').textContent = 'Wake dive ' + i + ' first'; return; } startLevel(i); }; el.appendChild(b); });
}
let pausedFrom = 'swim';
function togglePause() {
  if (['swim', 'call', 'place', 'cross', 'ride'].includes(G.st)) { pausedFrom = G.st; G.st = 'pause'; if (document.exitPointerLock) document.exitPointerLock();
    card('Paused', G.lv.n, '', [['Resume', () => { G.st = pausedFrom; lockPointer(); }], ['Settings', () => scr('#sets')], ['Restart dive', () => startLevel(G.li)], ['Main menu', menu]]); }
  else if (G.st === 'pause') { scr(null); G.st = pausedFrom; }
}
$('#bp').onclick = () => { SFX.click(); togglePause(); };
$('#mplay').onclick = () => { SFX.click(); auInit(); startLevel(Math.min(PROG.unlocked, 5) - 1); };
$('#mlev').onclick = () => { SFX.click(); auInit(); levels(); };
$('#mhow').onclick = () => { SFX.click(); auInit(); scr('#how'); };
$('#mset').onclick = () => { SFX.click(); auInit(); scr('#sets'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { SFX.click(); if (G.st === 'pause') { G.st = pausedFrom; togglePause(); } else scr('#menu'); };
const sq = $('#sq'), smu = $('#smu'), ssf = $('#ssf'), sse = $('#sse'), sin = $('#sin');
sq.value = ST.q; smu.value = ST.music; ssf.value = ST.sfx; sse.value = ST.sens; sin.checked = !!ST.inv;
const save = () => { ST.q = +sq.value; ST.music = +smu.value; ST.sfx = +ssf.value; ST.sens = +sse.value; ST.inv = sin.checked ? 1 : 0; LS.set('set', ST); setVol(); };
sq.onchange = () => { save(); $('#sqn').textContent = 'Graphics change applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
smu.oninput = ssf.oninput = sse.oninput = sin.onchange = save;

// ------------------------------------------------------------------ simulation
const F = [0, 0, 1], RG = [-1, 0, 0];
function swimSim(dt) {
  const p = cam.p, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  F[0] = sy * cp; F[1] = sp; F[2] = cy * cp; RG[0] = -cy; RG[1] = 0; RG[2] = sy;
  let mz = joyY + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), mx = joyX + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), my = (K.KeyQ ? 1 : 0) - (K.KeyE ? 1 : 0);
  mz = Math.max(-1, Math.min(1, mz)); mx = Math.max(-1, Math.min(1, mx));
  const boost = (K.ShiftLeft || K.ShiftRight || boostTouch) && G.en > 10, spd = boost ? 10 : 5.5;
  const tx = (F[0] * mz + RG[0] * mx) * spd, ty = (F[1] * mz + my) * spd, tz = (F[2] * mz + RG[2] * mx) * spd, k = 1 - Math.exp(-dt * 3);
  G.v[0] += (tx - G.v[0]) * k; G.v[1] += (ty - G.v[1]) * k; G.v[2] += (tz - G.v[2]) * k;
  p[0] += G.v[0] * dt; p[1] += G.v[1] * dt; p[2] += G.v[2] * dt;
  const d = sdf(p[0], p[1], p[2]);
  if (d < 1.8) { const e = .6, gx = sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), gy = sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), gz = sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e), gl = Math.hypot(gx, gy, gz) || 1;
    p[0] += gx / gl * (1.8 - d); p[1] += gy / gl * (1.8 - d); p[2] += gz / gl * (1.8 - d); }
  const fl = A.hS(p[0], p[2], 0) + 1; if (p[1] < fl) p[1] = fl; if (p[1] > -1.5) p[1] = -1.5;
  const r = Math.hypot(p[0], p[2]); if (r > 225) { p[0] *= 225 / r; p[2] *= 225 / r; }
  if (boost) G.en -= dt * 2; else G.en = Math.min(100, G.en + dt * 1.2);
  // over an uncrossed gulf in free swim: cold water drains light
  const L = G.lv, s = p[2] - Z0; let inG = -1; for (let i = 0; i < L.gulfs.length; i++) if (i >= G.gi && s > L.gulfs[i].s0 + 2 && s < L.gulfs[i].s1 - 2 && Math.abs(p[0] - L.x0) < 26) inG = i;
  if (inG >= 0 && p[1] < -12) G.en -= dt * 4;
  G.dark = inG >= 0 ? 1 : 0;
  // interactions: start the next duet, or re-sing the previous gulf
  const ng = G.gi < L.gulfs.length ? L.gulfs[G.gi] : null; G.near = 0;
  if (ng && Math.abs(s - (ng.s0 - 1)) < 9 && Math.abs(p[0] - L.x0) < 12) G.near = 1;
  const pg = G.gi - 1, lastFail = G.gi === L.gulfs.length - 1 && G.res[G.gi][0][0] !== -1;
  let rg = -1; if (lastFail && s > L.gulfs[G.gi].s1 - 6) rg = G.gi; else if (pg >= 0 && countGaps(pg) && s > L.gulfs[pg].s1 - 4 && s < L.gulfs[pg].s1 + 14) rg = pg;
  if (G.near && !lastFail) setPrompt('Press ' + (TOUCH ? 'SING' : 'Space') + ' to call the whale');
  else if (rg >= 0) setPrompt('Press ' + (TOUCH ? 'SING' : 'Space') + ' to re-sing this gulf (−20 s tide)');
  else if (ng && !lastFail) setPrompt(TOUCH ? 'Use the left stick to swim to the glowing ring (follow the arrow)' : 'Swim to the glowing ring: follow the arrow (W to swim, mouse to look)');
  else setPrompt('');
  if (singReq) { singReq = false; if (G.near && !lastFail) beginDuet(G.gi); else if (rg >= 0) resing(rg); else toast('Swim to the glowing ring at the edge of the dark', 1.6); }
}
function duetSim(dt) {
  const L = G.lv, ph = phr(), g = gul(), beat = 60 / L.bpm, nd = beat * 2, vz = L.nl / nd;
  if (G.st === 'ride') { G.ride += dt / 1.8; const k = Math.min(1, dt * 3), tz = zOf(ph.s0 - 2.2);
    cam.p[0] += (L.x0 - cam.p[0]) * k; cam.p[1] += (bandY(2) - cam.p[1]) * k; cam.p[2] += (tz - cam.p[2]) * k; cam.yaw *= 1 - k; cam.pitch *= 1 - k;
    if (G.ride >= 1) call(); return; }
  const sz = ph.s0 - 2.2;
  if (G.st === 'call' || G.st === 'place') {   // hover at the phrase's start, level camera
    const k = 1 - Math.exp(-dt * 3); cam.p[0] += (L.x0 - cam.p[0]) * k; cam.p[2] += (zOf(sz) - cam.p[2]) * k; cam.p[1] += (bandY(G.st === 'place' ? G.start + ph.o[0] : 2) - cam.p[1]) * k;
    cam.yaw *= 1 - k; cam.pitch += (-.04 - cam.pitch) * k;
    if (G.st === 'call') { G.callT += dt; if (G.callT > G.callLen) place(); }
    if (goReq && G.st === 'place') { goReq = false; cross(); }
    return;
  }
  // crossing: forward at tempo, depth eased toward the selected band, notes graded against absolute bands
  goReq = false;
  const s = (cam.p[2] - Z0) + vz * dt; cam.p[2] = zOf(s); cam.p[0] += (L.x0 - cam.p[0]) * Math.min(1, dt * 4); cam.yaw *= 1 - Math.min(1, dt * 4); cam.pitch += (-.04 - cam.pitch) * Math.min(1, dt * 3);
  if (AUTO) { const kk = Math.max(0, Math.min(ph.n - 1, Math.floor((s - ph.s0 + .5) / L.nl))); G.sel = G.start + ph.o[kk]; }
  const ty = bandY(G.sel, G.sh); cam.p[1] += (ty - cam.p[1]) * (1 - Math.exp(-dt * 9));
  const k = Math.floor((s - ph.s0) / L.nl);
  if (k !== G.ni) {  // a note boundary
    if (G.ni >= 0 && G.ni < ph.n) gradeNote(ph, G.ni);
    G.ni = k; G.inBand = 0; G.nt = 0;
    if (k >= 0 && k < ph.n) { SFX.tick(); if (ph.cross === k) { G.sh += 1; toast('Cross-current! The staff lifts', 1.4); } }
    if (k >= ph.n) { phraseDone(); return; }
  }
  if (k >= 0 && k < ph.n) {
    G.nt += dt; const target = G.start + ph.o[k], cur = Math.round((cam.p[1] - BASE) / BSP - G.sh);
    if (cur === target && Math.abs(cam.p[1] - bandY(target, G.sh)) < BSP * .5) G.inBand += dt;
    const bk = blocked(ph, k, cur);
    if (bk && G.nt > nd * .3 && !G.hitThis) { G.hitThis = 1; if (bk === 1) { G.en -= 14; G.stats.stings++; SFX.sting(); G.hurtT = .6; toast('Stung! A jelly holds that depth', 1.3); } else { G.en -= 8; SFX.bump(); G.hurtT = .4; toast('Struck stone', 1); } }
  }
  G.en = Math.min(100, G.en);
}
function gradeNote(ph, k) {
  const L = G.lv, nd = 120 / L.bpm, target = G.start + ph.o[k], ok = G.inBand >= nd * .5 && !blocked(ph, k, target), r = G.res[G.gi][G.pi];
  G.stats.notes++; if (ok) G.stats.hit++;
  if (ok) { r[k] = 1; SFX.note(target); G.en = Math.min(100, G.en + 5); fb('✓ current  +light', 1); }
  else { if (r[k] !== 1) r[k] = 0; SFX.gap(); G.en -= 12; G.hurtT = Math.max(G.hurtT, .35); fb(blocked(ph, k, target) ? '✗ blocked: gap  −light' : '✗ missed: gap  −light', 0); }
  if (G.resing >= 0 && ok) r[k] = 1; G.hitThis = 0;
}

// ------------------------------------------------------------------ HUD
const tmr = $('#tmr'), efill = $('#efill'), arw = $('#arw'), cdist = $('#cdist'), flash = $('#flash'), lvn = $('#lvn'), tgt = $('#tgt'), stc = $('#staff'), sx2 = stc.getContext('2d');
let lastSec = -1, lastEn = -1, lastArrow = -999, lastDist = -1, lastTg = -1, tgOn = false;
function updHud(force) {
  const s = Math.ceil(G.tm); if (s !== lastSec || force) { lastSec = s; tmr.textContent = fmt(s); tmr.style.color = s < 45 ? '#ff9a8a' : ''; lvn.textContent = G.lv.n; }
  const e = Math.round(G.en); if (e !== lastEn || force) { lastEn = e; efill.style.width = Math.max(0, e) + '%'; efill.style.filter = e < 25 ? 'hue-rotate(160deg)' : ''; }
  flash.style.opacity = G.hurtT > 0 ? G.hurtT * 1.5 : 0;
  // compass & ring: next gulf edge, re-sing point or silent place (free swim only)
  const show = G.st === 'swim';
  if (show) {
    const L = G.lv; let tx = L.x0, ty = bandY(2), tz;
    if (G.gi < L.gulfs.length && !(G.gi === L.gulfs.length - 1 && G.res[G.gi][0][0] !== -1)) tz = zOf(L.gulfs[G.gi].s0 - 1); else { tz = zOf(L.end); ty = -26; }
    const dx = tx - cam.p[0], dy = ty - cam.p[1], dz = tz - cam.p[2], dl = Math.hypot(dx, dy, dz);
    const ang = Math.atan2(dx * RG[0] + dz * RG[2], dx * F[0] + dy * F[1] + dz * F[2]), a = Math.round(ang * 30);
    if (a !== lastArrow) { lastArrow = a; arw.style.transform = 'rotate(' + (a / 30).toFixed(2) + 'rad)'; }
    const di = Math.round(dl) * 4 + (dy > 3 ? 1 : dy < -3 ? 2 : 0); if (di !== lastDist) { lastDist = di; cdist.textContent = Math.round(dl) + ' m' + (dy > 3 ? '  ▲' : dy < -3 ? '  ▼' : ''); }
    const ux = -RG[2] * F[1], uy = RG[2] * F[0] - RG[0] * F[2], uz = RG[0] * F[1], cz = dx * F[0] + dy * F[1] + dz * F[2], cx = dx * RG[0] + dz * RG[2], c2 = dx * ux + dy * uy + dz * uz;
    const W = innerWidth, H = innerHeight, t_ = .57735, tx_ = t_ * W / H, mL = 40, mR = TOUCH ? 150 : 250, mT = 118, mB = TOUCH ? 60 : 48;
    let nx = cx / tx_, ny = c2 / t_, edge = false; if (cz > .2) { nx /= cz; ny /= cz; } else { const l = Math.hypot(nx, ny) || 1; nx = nx / l * 3; ny = ny / l * 3; if (!nx && !ny) ny = -3; }
    let px = (nx * .5 + .5) * W, py = (.5 - ny * .5) * H;
    if (cz <= .2 || px < mL || px > W - mR || py < mT || py > H - mB) { edge = true; const ccx = (mL + W - mR) / 2, ccy = (mT + H - mB) / 2, ex = px - ccx, ey = py - ccy, k = Math.min((W - mR - mL) / 2 / (Math.abs(ex) || 1e-3), (H - mB - mT) / 2 / (Math.abs(ey) || 1e-3)); px = ccx + ex * k; py = ccy + ey * k; }
    px = Math.round(px); py = Math.round(py); const kk = px * 8192 + py + (edge ? 1e8 : 0);
    if (kk !== lastTg) { lastTg = kk; tgt.style.transform = 'translate(' + px + 'px,' + py + 'px) scale(' + (edge ? .55 : 1) + ')'; tgt.style.borderStyle = edge ? 'dashed' : 'solid'; }
    if (!tgOn) { tgOn = true; tgt.style.display = 'block'; $('#cmp').style.visibility = 'visible'; }
  } else if (tgOn || force) { tgOn = false; tgt.style.display = 'none'; $('#cmp').style.visibility = 'hidden'; }
  drawStaff();
}
function drawStaff() {  // the tune panel: whale's notes, your placement, your position
  const c = sx2, w = 220, h = 172, duet = G.st === 'call' || G.st === 'place' || G.st === 'cross';
  stc.style.display = duet ? 'block' : 'none'; if (!duet) { if (!$('#cue').classList.contains('hide')) $('#cue').classList.add('hide'); return; }
  const ph = phr(), r = G.res[G.gi][G.pi], n = ph.n, x0 = 34, dxn = (w - x0 - 12) / n, by = b => h - 22 - b * 27;
  c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '600 11px system-ui'; c.fillStyle = '#8ff'; c.fillText(G.st === 'call' ? 'THE WHALE SINGS' : G.st === 'place' ? 'YOUR PLACEMENT' : 'SWIM THROUGH THE NOTES', w / 2, 11);
  c.font = '9px system-ui'; c.fillStyle = '#9bb'; c.textAlign = 'left'; c.fillText('high', 3, 24); c.fillText('low', 3, h - 8); c.textAlign = 'center';
  c.font = '14px system-ui';
  for (let b = 0; b < NB; b++) { const y = by(b); c.fillStyle = BHEX[b]; c.globalAlpha = .9; c.fillText(SYM[b], 14, y + 2); c.globalAlpha = .25; c.fillRect(x0, y - 1, w - x0 - 8, 2); }
  c.globalAlpha = 1; const hide = ph.echo && G.st !== 'call';
  for (let k = 0; k < n; k++) {
    const x = x0 + (k + .5) * dxn, b = G.start + ph.o[k], y = by(b);
    if (G.st === 'call' && G.callT < .3 + k * 60 / G.lv.bpm) continue;
    if (hide && k > 0) { c.fillStyle = '#7aa'; c.fillText('?', x, by(2)); continue; }
    const bk = G.st !== 'call' && blocked(ph, k, b);
    c.fillStyle = bk ? '#ff5a5a' : BHEX[b]; c.font = (k === G.ni ? 22 : 16) + 'px system-ui'; c.fillText(bk ? '✕' : SYM[b], x, y); c.font = '14px system-ui';
    if (r[k] >= 0) { c.fillStyle = r[k] ? '#9ff' : '#ff8a8a'; c.fillRect(x - dxn * .45, h - 4, dxn * .9, 3); }
  }
  // your lumen, and a big up/down cue during the swim
  const cur = (cam.p[1] - BASE) / BSP - G.sh, cue = $('#cue');
  if (G.st === 'cross') {
    const xi = G.ni < 0 ? -.4 : Math.min(n - .5, G.ni + Math.min(1, Math.max(0, ((cam.p[2] - Z0) - phr().s0 - G.ni * G.lv.nl) / G.lv.nl)));
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x0 + xi * dxn, h - 22 - cur * 27, 5, 0, 6.2832); c.fill();
    const s = cam.p[2] - Z0, kk = Math.max(0, Math.min(n - 1, Math.floor((s - ph.s0 + G.lv.nl * .35) / G.lv.nl))), tb = G.start + ph.o[kk], d = tb - G.sel;
    const txt = d > 0 ? '▲'.repeat(d) + '<small>' + (TOUCH ? 'drag up' : 'W / ↑') + '</small>' : d < 0 ? '▼'.repeat(-d) + '<small>' + (TOUCH ? 'drag down' : 'S / ↓') + '</small>' : '✓<small>hold</small>';
    if (cue.dataset.t !== txt) { cue.dataset.t = txt; cue.innerHTML = txt; cue.classList.toggle('ok', d === 0); }
    cue.classList.remove('hide');
  } else if (!cue.classList.contains('hide')) cue.classList.add('hide');
}

// ------------------------------------------------------------------ GPU entities: bands, glyphs, currents, jellies, rings
const NGL = 48, NCR = 128, MAXJ = 24, GL0 = 0, CR0 = NGL * 2, JB = CR0 + NCR * 2, BB = JB + MAXJ * 2, BP = BB + 3, ENT = new Float32Array((BP + 2) * 4);
const WG = `
@group(1) @binding(0) var<storage,read> ent:array<vec4f>;
struct EO{@builtin(position) cp:vec4f,@location(0) uv:vec2f,@location(1) col:vec4f,@location(2) wp:vec3f,@location(3) n:vec3f}
fn deadE()->EO{var o:EO;o.cp=vec4f(9.,9.,.5,1.);return o;}
fn sym(k:i32,p:vec2f)->f32{let a=abs(p);
if(k==0){return a.x+a.y-.75;}if(k==1){return length(p)-.62;}
if(k==2){return max(a.x*.866+p.y*.5,-p.y)-.42;}if(k==3){return max(a.x,a.y)-.55;}
if(k==6){return min(abs(p.x-p.y),abs(p.x+p.y))*.7-.12+max(max(a.x,a.y)-.62,0.);}
let an=atan2(p.y,p.x);let r=length(p);return r-(.38+.3*pow(abs(cos(an*2.5)),3.));}
@vertex fn vsGl(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${GL0}u+ii*2u];let b=ent[${GL0}u+ii*2u+1u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;let dist=distance(a.xyz,u.cam.xyz);let r=max(a.w,dist*u.misc.y*14.);
o.uv=c;o.col=b;o.cp=u.vp*vec4f(a.xyz+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*r,1.);o.wp=a.xyz;return o;}
@fragment fn fsGl(i:EO)->@location(0) vec4f{let k=i32(i.col.w);let p=i.uv*1.15;
let dr=abs(length(p)-.8);let ar=fwidth(dr);let k2=k%8;let d=sym(k2,p);let aa=fwidth(d)*1.2;
if(k==5){return vec4f(i.col.rgb*(1.-smoothstep(.04,.04+ar*1.5,dr))*1.6+i.col.rgb*exp(-dr*12.)*.3,0.);}
let fill=1.-smoothstep(-aa,aa,d);let edge=1.-smoothstep(0.,aa*2.+.03,abs(d+.04));
let gh=select(1.,.38,k>=8);let glow=exp(-max(d,0.)*7.)*.35;
return vec4f(i.col.rgb*(fill*.9*gh+edge*.8+glow*gh)*1.5,0.);}
@vertex fn vsCr(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${CR0}u+ii*2u];let b=ent[${CR0}u+ii*2u+1u];var o:EO;if(a.w==0.){return deadE();}
let c=cr(vi);let d=b.xyz-a.xyz;let dl=length(d);let t=d/max(dl,1e-3);
let mid=mix(a.xyz,b.xyz,c.y);let sd=normalize(cross(t,mid-u.cam.xyz)+vec3f(0.,0.,1e-4));let up=normalize(cross(sd,t));
let wv=mix(sd,vec3f(1.,0.,0.),.6);
o.wp=mid+normalize(wv)*(c.x*2.-1.)*abs(a.w);o.uv=vec2f(c.x*2.-1.,c.y*dl+b.w);o.col=select(vec4f(.55,.95,1.,1.),vec4f(1.,.22,.3,-1.),a.w<0.);o.cp=u.vp*vec4f(o.wp,1.);return o;}
@fragment fn fsCr(i:EO)->@location(0) vec4f{let t=u.cam.w;let x=abs(i.uv.x);
let fl=.55+.45*sin(i.uv.y*1.6-t*7.)*sin(i.uv.y*.37-t*2.3+x*3.);let core=exp(-x*x*5.);let dist=distance(i.wp,u.cam.xyz);
if(i.col.a<0.){let dash=step(.5,fract(i.uv.y*.9));let edge=exp(-pow((x-.8)*9.,2.));return vec4f(i.col.rgb*(dash*core*.45+edge*.5)*exp(-SV*dist*.35),0.);}
return vec4f(i.col.rgb*(core*1.1+fl*.35*(1.-x))*(1.-smoothstep(.75,1.,x))*exp(-SV*dist*.35)*1.3,0.);}
@vertex fn vsBa(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${BP}u];let b=ent[${BP + 1}u];var o:EO;if(b.y<=0.){return deadE();}
let c=cr(vi);let y=a.y+(f32(ii)+b.z)*b.x;let z=mix(a.z,a.w,c.y);let x=a.x+(c.x*2.-1.)*b.w;
o.wp=vec3f(x,y,z);o.uv=vec2f(c.x*2.-1.,z);o.col=vec4f(f32(ii),b.y,0.,0.);o.cp=u.vp*vec4f(o.wp,1.);return o;}
@fragment fn fsBa(i:EO)->@location(0) vec4f{let k=i32(i.col.x);
var cl=array<vec3f,5>(vec3f(.62,.35,1.),vec3f(.3,.55,1.),vec3f(.2,.95,.85),vec3f(1.,.8,.25),vec3f(1.,1.,1.));let c=cl[k];
let ex=abs(i.uv.x);let rail=exp(-pow((ex-.96)*30.,2.))*.45+exp(-ex*ex*400.)*.3;
let sp=vec2f(i.uv.x*3.2,(fract(i.uv.y/7.)-.5)*7./1.6);let d=sym(k,sp*1.6);let st=(1.-smoothstep(-.06,.06,d))*step(ex,.35);
let dist=distance(i.wp,u.cam.xyz);let fade=exp(-dist*.03);
return vec4f(c*(rail*.6+st*.5+.02)*i.col.y*fade,0.);}
const JR=8u;const JA=14u;const JT=7u;const JS=6u;
@vertex fn vsJe(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${JB}u+ii*2u];let b=ent[${JB}u+ii*2u+1u];var o:EO;if(b.w<=0.){return deadE();}
let t=u.cam.w;let q=vi/6u;let c=cr(vi);let pul=1.+.14*sin(t*2.3+a.w*3.);let R=.95*b.w*pul;let Hh=.85*b.w/pul;
var lp:vec3f;var n:vec3f;var uv:vec2f;
if(q<JR*JA){let rr=(f32(q/JA)+c.y)/f32(JR);let an=(f32(q%JA)+c.x)/f32(JA)*6.2832;let th=rr*1.65;
let rad=sin(th)*R*(1.+.07*sin(an*7.)*rr);lp=vec3f(cos(an)*rad,cos(th)*Hh,sin(an)*rad);n=normalize(vec3f(cos(an)*sin(th),cos(th)*1.2,sin(an)*sin(th)));uv=vec2f(rr,0.);}
else{let k=q-JR*JA;let tn=k/JS;if(tn>=JT){return deadE();}let l=(f32(k%JS)+c.y)/f32(JS);
let an=f32(tn)/f32(JT)*6.2832+a.w;let L=2.2*b.w;
lp=vec3f(cos(an)*R*.75,cos(1.65)*Hh,sin(an)*R*.75)+vec3f(0.,-l*L,0.)+vec3f(sin(t*1.6+l*4.+f32(tn)),0.,cos(t*1.3+l*3.5+f32(tn)))*.35*l+vec3f(-sin(an),0.,cos(an))*(c.x-.5)*.14*(1.-l*.7);
n=vec3f(cos(an),0.,sin(an));uv=vec2f(1.+l,0.);}
let wp=a.xyz+lp;o.wp=wp;o.n=n;o.uv=uv;o.col=vec4f(b.rgb,1.);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsJe(i:EO)->@location(0) vec4f{
let V=normalize(u.cam.xyz-i.wp);let fr=pow(1.-abs(dot(normalize(i.n),V)),2.);let dist=distance(i.wp,u.cam.xyz);let T=exp(-SV*dist*.6);
var c:vec3f;var al:f32;
if(i.uv.x<=1.){c=i.col.rgb*(.15+fr*2.2)+i.col.rgb*.9*smoothstep(.6,1.,i.uv.x);al=.35+.5*fr;}
else{c=i.col.rgb*1.4*(1.-(i.uv.x-1.)*.8);al=.45*(1.-(i.uv.x-1.)*.6);}
return vec4f(c*T*al,al*T.g);}
@vertex fn vsBe(@builtin(vertex_index) vi:u32)->EO{
let a=ent[${BB}u];let b=ent[${BB + 1}u];var o:EO;if(a.w<0.){return deadE();}let q=vi/6u;let c=cr(vi);let t=u.cam.w;
let an=(f32(q%40u)+c.x)/40.*6.2832;let bn=(f32(q/40u)+c.y)/8.*6.2832;
let R=b.w*(1.+.05*sin(t*2.));let r=.16+.12*a.w;
let ring=vec3f(cos(an),sin(an),0.);let lp=ring*(R+cos(bn)*r)+vec3f(0.,0.,sin(bn)*r);
let wp=a.xyz+lp;o.wp=wp;o.n=normalize(lp-ring*R);o.uv=vec2f(an,bn);o.col=vec4f(b.rgb,a.w);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsBe(i:EO)->@location(0) vec4f{let t=u.cam.w;let dist=distance(i.wp,u.cam.xyz);
let p=.6+.4*sin(i.uv.x*6.-t*3.);let k=mix(.5,3.,i.col.a)*p;return vec4f(i.col.rgb*k*exp(-SV*dist*.3),0.);}
`;
let P = null, entB = null, gE = null;
function initGfx() {
  const { dev, SM, RP, BL, BG, lC, DT, ADD, PRE, S_U, S_B, S_N, S_L } = A;
  const m = SM(S_U + S_B + S_N + S_L + WG), lE = BL('r');
  entB = dev.createBuffer({ size: ENT.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); gE = BG(lE, [entB]);
  P = { gl: RP(m, [lC, lE], 'vsGl', 'fsGl', { ds: DT, ms: 4, b: ADD }), cr: RP(m, [lC, lE], 'vsCr', 'fsCr', { ds: DT, ms: 4, b: ADD }), ba: RP(m, [lC, lE], 'vsBa', 'fsBa', { ds: DT, ms: 4, b: ADD }),
    je: RP(m, [lC, lE], 'vsJe', 'fsJe', { ds: DT, ms: 4, b: PRE }), be: RP(m, [lC, lE], 'vsBe', 'fsBe', { ds: DT, ms: 4, b: ADD }) };
}
let ngl = 0;
function glyph(x, y, z, size, rgb, kind) { if (ngl >= NGL) return; const e = (GL0 + ngl * 2) * 4; ENT[e] = x; ENT[e + 1] = y; ENT[e + 2] = z; ENT[e + 3] = size; ENT[e + 4] = rgb[0]; ENT[e + 5] = rgb[1]; ENT[e + 6] = rgb[2]; ENT[e + 7] = kind; ngl++; }
const AVA = [.9, 1, 1], RED = [1, .3, .3], WHITE = [.8, .95, 1], TMPC = [0, 0, 0];
function fillEnt() {
  const L = G.lv, act = ['intro', 'swim', 'call', 'place', 'cross', 'ride', 'pause', 'win', 'wake'].includes(G.st);
  ngl = 0; for (let i = 0; i < NGL; i++) ENT[(GL0 + i * 2) * 4 + 3] = 0;
  // currents: every sung note of this dive
  let nc = 0;
  if (act) for (let gi = 0; gi < L.gulfs.length; gi++) { const g = L.gulfs[gi]; for (let pj = 0; pj < g.phrases.length; pj++) { const ph = g.phrases[pj], r = G.res[gi][pj], st = G.placed && G.placed[gi] ? G.placed[gi][pj] : -1; if (st < 0) continue;
    for (let k = 0; k < ph.n && nc < NCR; k++) if (r[k] >= 0) { const e = (CR0 + nc * 2) * 4, y = bandY(st + ph.o[k]), z0 = zOf(ph.s0 + k * L.nl), z1 = z0 + L.nl;
      ENT[e] = L.x0; ENT[e + 1] = y; ENT[e + 2] = z0; ENT[e + 3] = r[k] ? 1.1 : -1.1; ENT[e + 4] = L.x0; ENT[e + 5] = y; ENT[e + 6] = z1; ENT[e + 7] = z0; nc++;
      if (r[k] === 1 && k + 1 < ph.n && r[k + 1] === 1 && nc < NCR) { const y2 = bandY(st + ph.o[k + 1]), e2 = (CR0 + nc * 2) * 4; if (y2 !== y) { ENT[e2] = L.x0; ENT[e2 + 1] = y; ENT[e2 + 2] = z1 - .6; ENT[e2 + 3] = .8; ENT[e2 + 4] = L.x0; ENT[e2 + 5] = y2; ENT[e2 + 6] = z1 + .6; ENT[e2 + 7] = z1; nc++; } } } } }
  for (let i = nc; i < NCR; i++) ENT[(CR0 + i * 2) * 4 + 3] = 0;
  // jellies of the current gulf (and stones/arches are real geometry)
  let nj = 0;
  if (act && G.gi < L.gulfs.length) { const g = L.gulfs[G.gi]; for (let pj = 0; pj < g.phrases.length; pj++) { const ph = g.phrases[pj];
    for (const bl of ph.blk) { if (bl.g || nj >= MAXJ) continue; const e = (JB + nj * 2) * 4; let yb = bandY(bl.b, pj === G.pi && G.st === 'cross' && ph.cross >= 0 && bl.k >= ph.cross ? G.sh : 0);
      if (ph.drift && pj === G.pi && G.st === 'cross') { const prog = Math.max(0, Math.min(1, ((cam.p[2] - Z0) - ph.s0) / ((bl.k + .5) * L.nl))); yb = bandY(Math.max(0, Math.min(4, bl.b + (bl.k & 1 ? 2 : -2) * (1 - prog)))); }
      ENT[e] = L.x0 + Math.sin(G.wt * .7 + nj) * .4; ENT[e + 1] = yb + Math.sin(G.wt * 1.3 + nj) * .25; ENT[e + 2] = zOf(ph.s0 + (bl.k + .5) * L.nl); ENT[e + 3] = nj;
      ENT[e + 4] = .7; ENT[e + 5] = .15; ENT[e + 6] = 1; ENT[e + 7] = .75; nj++; } } }
  for (let i = nj; i < MAXJ; i++) ENT[(JB + i * 2) * 4 + 7] = 0;
  // bands over the active gulf
  const bp = BP * 4, duet = G.st === 'call' || G.st === 'place' || G.st === 'cross';
  if (act && G.gi < L.gulfs.length) { const g = L.gulfs[G.gi]; ENT[bp] = L.x0; ENT[bp + 1] = BASE; ENT[bp + 2] = zOf(g.s0); ENT[bp + 3] = zOf(g.s1); ENT[bp + 4] = BSP; ENT[bp + 5] = duet ? 1 : .35; ENT[bp + 6] = duet ? G.sh : 0; ENT[bp + 7] = 3; } else ENT[bp + 5] = 0;
  // beacon ring: next gulf edge in free swim, the silent place at the end
  const b = BB * 4;
  if (act && !DUET_ST.includes(G.st) && !(G.st === 'pause' && DUET_ST.includes(pausedFrom))) { const atEnd = G.gi >= L.gulfs.length || (G.gi === L.gulfs.length - 1 && G.res[G.gi][0][0] !== -1);
    if (atEnd || L.silent === 'whale' && G.gi >= L.gulfs.length) { ENT[b] = L.x0; ENT[b + 1] = -26; ENT[b + 2] = zOf(L.end); ENT[b + 7] = 5; ENT[b + 3] = G.woke ? 1 : .2; }
    else { const g = L.gulfs[G.gi]; ENT[b] = L.x0; ENT[b + 1] = bandY(2); ENT[b + 2] = zOf(g.s0 - 1); ENT[b + 7] = 2.4; ENT[b + 3] = G.near ? 1 : .45; }
    ENT[b + 4] = .6; ENT[b + 5] = .95; ENT[b + 6] = 1; } else ENT[b + 3] = -1;
  // glyphs: call bubbles near the whale, placement ghosts, beat rings during the crossing
  if (G.st === 'call') { const ph = phr(), beat = 60 / L.bpm; for (let k = 0; k < ph.n; k++) { const tk = G.callT - (.3 + k * beat); if (tk < 0) continue; const bb = Math.min(4, ph.o[k] + 1);
      glyph(G.wp[0] - 4, G.wp[1] - 6 + bb * 1.1 + tk * .4, G.wp[2] - 4 + k * 1.4, .55, BCOL[bb], bb); } }
  if (G.st === 'place' || G.st === 'cross') { const ph = phr(), show = !ph.echo; for (let k = 0; k < ph.n; k++) { if (!show && k > 0 && G.st === 'place') continue; if (G.st === 'cross' && k < G.ni) continue;
      const bb = G.start + ph.o[k], z = zOf(ph.s0 + (k + .5) * L.nl), y = bandY(bb, G.st === 'cross' ? G.sh : 0), blk = blocked(ph, k, bb);
      if (show || k === 0) glyph(L.x0, y, z, .7, blk ? RED : BCOL[bb], blk ? 6 : bb + (G.st === 'cross' && k > G.ni ? 8 : 0));
      if (G.st === 'cross' && k === G.ni) glyph(L.x0, y, z, 1.6, BCOL[bb], 5); } }
  if (G.vk > .8) { glyph(cam.p[0], cam.p[1], cam.p[2], .42, AVA, 1); glyph(cam.p[0], cam.p[1], cam.p[2], .95 + .08 * Math.sin(G.wt * 5), AVA, 5); }
  // whale: idle at the gulf edge, swims beside you while you cross
  const tg = G.wtg || [L.x0 - 6, -12, zOf(10)];
  if (G.st === 'cross') { tg[0] = L.x0 + 10; tg[1] = -15; tg[2] = cam.p[2] + 10; }
  else if (G.st === 'call' || G.st === 'place') { tg[0] = L.x0 + 10; tg[1] = -15; tg[2] = cam.p[2] + 13; }
  else if (G.st === 'wake' || G.st === 'win') { tg[0] = L.x0 + (L.silent === 'whale' ? 0 : -8); tg[1] = -14; tg[2] = zOf(L.end) - 4; }
  for (let i = 0; i < 3; i++) TMPC[i] = tg[i] - G.wp[i];
  const dl = Math.hypot(TMPC[0], TMPC[1], TMPC[2]);
  const fd = G.fdt, tk = 1 - Math.exp(-fd * 2);
  if (dl > .05) { const sp = Math.min(dl, (G.st === 'cross' ? 3 + dl * 1.2 : 1 + dl * .6) * fd); for (let i = 0; i < 3; i++) G.wp[i] += TMPC[i] / dl * sp; if (dl > 1) { G.wd[0] += (TMPC[0] / dl - G.wd[0]) * tk; G.wd[2] += (TMPC[2] / dl - G.wd[2]) * tk; } }
  if (dl < 1) { G.wd[0] += (0 - G.wd[0]) * tk * .6; G.wd[2] += (1 - G.wd[2]) * tk * .6; }
  if (G.woke && L.silent === 'whale') { G.wd[0] += (cam.p[0] - G.wp[0]) * tk * .05; G.wd[2] += (cam.p[2] - G.wp[2]) * tk * .05; }
}

// ------------------------------------------------------------------ hooks for the renderer
let menuAng = 0;
window.__GAME = {
  prog(t) { const l = $('#ld'); if (l && G.st === 'load') l.textContent = t; },
  ready(api) {
    A = api; initGfx(); G.st = 'menu'; $('#ld').textContent = TOUCH ? 'Tap Play to dive. Headphones recommended.' : 'Headphones recommended.'; $('#mplay').disabled = false;
    $('#mplay').textContent = PROG.unlocked > 1 ? 'Continue (dive ' + Math.min(PROG.unlocked, 5) + ')' : 'Play';
    G.wp[0] = LV[0].x0 - 6; G.wp[1] = -13; G.wp[2] = zOf(40);
    window.gameState = () => ({ state: G.st, level: G.li + 1, levelName: G.lv.n, light: +G.en.toFixed(1), tideLeft: +G.tm.toFixed(1), gulf: G.gi + 1, gulfs: G.lv.gulfs.length, phrase: G.pi + 1,
      phrases: G.gi < G.lv.gulfs.length ? G.lv.gulfs[G.gi].phrases.length : 0, placementStartBand: G.start, depthBand: Math.round((cam.p[1] - BASE) / BSP - G.sh), notesSung: G.stats ? G.stats.notes : 0, notesHit: G.stats ? G.stats.hit : 0, woke: G.woke, pos: cam.p.map(v => +v.toFixed(1)), speed: SPEED });
    window.__ready = 1; if (Q.has('debug')) window.__dbg = { G, cam, LV };
  },
  frame(dt, c) {
    const sdt = Math.min(dt, .12) * SPEED; G.wt += sdt; G.fdt = sdt;   // below ~8 fps the game slows down rather than skipping beats
    if (['swim', 'call', 'place', 'cross', 'ride'].includes(G.st)) {
      let left = sdt; while (left > 0 && ['swim', 'call', 'place', 'cross', 'ride'].includes(G.st)) { const h = Math.min(left, 1 / 30); G.t += h; G.tm -= h; G.hurtT = Math.max(0, G.hurtT - h);
        if (G.st === 'swim') swimSim(h); else duetSim(h);
        if (G.st !== 'win' && G.st !== 'lose') { if (G.en <= 0) { G.en = 0; finish(false); } else if (G.tm <= 0) { G.tm = 0; finish(false); } }
        left -= h; }
      if (!G.placed || G.placed.lv !== G.li) { G.placed = G.lv.gulfs.map(g => g.phrases.map(() => -1)); G.placed.lv = G.li; }
      if (G.st === 'cross' || G.st === 'place') G.placed[G.gi][G.pi] = G.start;
      updHud(false);
    } else if (G.st === 'wake') {
      G.wakeT += sdt; const L = G.lv, tz = zOf(L.end) - 16, k = 1 - Math.exp(-sdt * .8);
      cam.p[0] += (L.x0 - cam.p[0]) * k; cam.p[1] += (-25 - cam.p[1]) * k; cam.p[2] += (tz - cam.p[2]) * k * .6; cam.yaw *= 1 - k; cam.pitch += (.05 - cam.pitch) * k;
      G.en = Math.min(100, G.en + sdt * 6); updHud(false);
      if (G.wakeT > 5.5) finish(true);
    } else if (G.st === 'menu' || G.st === 'load') { menuAng += sdt * .03; const L = LV[0]; cam.p[0] = L.x0 + Math.cos(menuAng) * 14; cam.p[2] = zOf(L.end) + Math.sin(menuAng) * 14 - 16; cam.p[1] = -27; cam.yaw = Math.atan2(L.x0 - cam.p[0], zOf(L.end) - cam.p[2]); cam.pitch = .12; }
    if (fbT > 0) { fbT -= dt; if (fbT <= 0) $('#fb').style.opacity = 0; }
    if (G.msgT > 0) { G.msgT -= dt; if (G.msgT <= 0) $('#msg').style.opacity = 0; }
    // duets are watched from a chase view beside and behind your lumen, so the staff reads as lanes seen at an angle
    const dv = DUET_ST.includes(G.st) || (G.st === 'pause' && DUET_ST.includes(pausedFrom)) ? 1 : 0;
    G.vk += (dv - G.vk) * (1 - Math.exp(-Math.min(dt, .1) * 2.5)); const vk = G.vk * G.vk * (3 - 2 * G.vk);
    c.p[0] = cam.p[0] - 8 * vk; c.p[1] = cam.p[1] + 2.6 * vk; c.p[2] = cam.p[2] - 7 * vk;
    c.yaw = cam.yaw + (.5 - cam.yaw) * vk; c.pitch = cam.pitch + (-.15 - cam.pitch) * vk;
    musicTick(dt); fillEnt(); A.dev.queue.writeBuffer(entB, 0, ENT);
    return G.wt;
  },
  uni(UF) { const L = G.lv, dk = G.st === 'menu' ? 0 : L.i === 4 ? .45 : 0; UF[74] = (1 - dk * .45) * (1 - (G.dark ? .3 : 0)) * (G.hurtT > 0 ? 1 - G.hurtT * .3 : 1);
    UF[108] = G.wp[0]; UF[109] = G.wp[1]; UF[110] = G.wp[2]; UF[111] = 0; const l = Math.hypot(G.wd[0], G.wd[2]) || 1; UF[112] = G.wd[0] / l; UF[113] = 0; UF[114] = G.wd[2] / l; UF[115] = 1; },
  draw(r) { if (!P) return; r.setBindGroup(1, gE); r.setPipeline(P.ba); r.draw(6, 5); r.setPipeline(P.cr); r.draw(6, NCR); r.setPipeline(P.je); r.draw((8 * 14 + 7 * 6) * 6, MAXJ); r.setPipeline(P.gl); r.draw(6, NGL); r.setPipeline(P.be); r.draw(40 * 8 * 6); }
};
scr('#menu');
})();
