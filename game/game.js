// Kelp Abyss: Song of the Deep — game layer over the shared WebGPU reef renderer.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem('kab_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kab_' + k, JSON.stringify(v)); } catch (e) {} } };
const Q = new URLSearchParams(location.search);
const SPEED = Math.max(.25, Math.min(16, +(Q.get('speed') || 1)));
const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch');
const ST = Object.assign({ q: TOUCH ? 0 : 2, music: .7, sfx: .8, sens: 1, inv: 0 }, LS.get('set', {}));
const QP = [{ lod: 2, dens: 1.55, scale: .6, parts: 12000 }, { lod: 1.5, dens: 1.2, scale: .8, parts: 20000 }, { lod: 1, dens: 1, scale: 1, parts: 30000 }];
window.__QUAL = QP[ST.q] || QP[0];
const PROG = LS.get('prog', { unlocked: 1, stars: [0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0] });

// ------------------------------------------------------------------ UI
const ui = document.createElement('div'); ui.id = 'ui';
ui.innerHTML = `
<div id=hud class=hide>
 <div id=hl><b id=lvn></b><span id=tmr>5:00</span></div>
 <div id=hr><span id=mot>0/0</span><button id=bp aria-label=Pause>❚❚</button></div>
 <div id=cmp><div id=arw><svg width=40 height=40 viewBox='-20 -20 40 40'><path d='M0-18L11 14L0 6L-11 14Z' fill=currentColor stroke=#003 stroke-width=1.5 /></svg></div><small id=cdist></small><div id=phr></div></div><div id=tgt></div>
 <div id=ebar><i id=efill></i></div>
 <div id=msg></div><div id=flash></div>
 <div id=tc class=${TOUCH ? '' : 'hide'}><div id=joy><i id=knob></i></div><button id=bboost>BOOST</button><button id=bsing>SING</button></div>
</div>
<div id=menu class=scr>
 <h1>KELP ABYSS</h1><h2>Song of the Deep</h2>
 <p id=ld>Growing the reef…</p>
 <div class=col id=mm><button id=mplay disabled>Play</button><button id=mlev>Levels</button><button id=mhow>How to play</button><button id=mset>Settings</button></div>
</div>
<div id=levels class="scr hide"><h2>Choose a dive</h2><div id=lvl></div><button class=back>Back</button></div>
<div id=how class="scr hide"><h2>How to play</h2><div class=txt>
<p>You are a <b>lumen</b>, a small spirit of light. The reef has lost its song. Each dive, gather the drifting <b>song motes</b>; every one you touch adds a note back to the music.</p>
<p>Each mote carries a note of the dive's melody, shown by its colour. The row of dots under the compass is the melody phrase; the large dot is the <b>next note</b>. Collect motes <b>in tune</b> (in phrase order) for extra light and time. Finish all eight notes to complete a <b>verse</b>: a burst of light that scatters nearby jellies. Out-of-order motes still count, but give less light.</p><p>Collect the required number of motes, then swim into the <b>beacon ring</b> to finish the dive. The compass and the on-screen ring point to the next in-tune mote, or to the beacon once it wakes.</p>
<p><b>Your light is your life.</b> It slowly dims and recovers with every mote. Three motes in quick succession make a <b>harmony</b> and restore extra light. <b>Gloom jellies</b> drain your light on contact.</p>
<p><b>Sing</b> to send out a pulse of sound that reveals hidden motes and scatters jellies. It costs light and needs a few seconds to recover. <b>Boost</b> burns light for speed. Swim in the <b>slipstream behind the great whale</b> to recover light and ride its wake.</p>
<p>You lose the dive if your light fades out or the 5:00 tide runs out.</p>
<p>${TOUCH ? '<b>Touch:</b> left thumb steers (push up to swim forward), drag on the right to look, buttons to Sing and Boost.' : '<b>Keyboard:</b> W/S swim forward/back along where you look, A/D strafe, Q/E rise/sink, mouse to look (click to capture), Space to sing, Shift to boost, Esc to pause.'}</p></div><button class=back>Back</button></div>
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
.hide{display:none!important}.col{display:flex;flex-direction:column;align-items:center}
h1{font:300 clamp(34px,8vw,72px)/1 Georgia,serif;letter-spacing:.18em;margin:0;color:#bff8ff;text-shadow:0 0 24px #4df}h2{font:300 clamp(18px,3.5vw,28px) Georgia,serif;letter-spacing:.1em;margin:8px 0 18px;color:#9fe}
.txt{max-width:560px;text-align:left;background:#00202ccc;border-radius:14px;padding:6px 18px}.txt label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0}
#lvl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;max-width:820px;width:100%}#lvl button{min-width:0;border-radius:14px;padding:14px}
#hud div{position:absolute}#hud.dim #cmp,#hud.dim #tgt,#hud.dim #hr,#hud.dim #tc,#hud.dim #msg,#hud.dim #ebar{display:none!important}#hl{left:12px;top:10px;font-size:14px;text-shadow:0 0 6px #000,0 0 2px #000}#hl b{display:block;font:400 17px Georgia,serif;color:#e8ffff}#tmr{font-variant-numeric:tabular-nums;font-size:22px}
#hr{z-index:2;right:10px;top:8px;display:flex;align-items:center;gap:6px}#mot{background:#00182580;border-radius:12px;padding:2px 10px;font-size:22px;font-variant-numeric:tabular-nums;text-shadow:0 0 10px #4df}#hr button{min-width:0;padding:6px 12px}
#cmp{left:50%;top:8px;transform:translateX(-50%);text-align:center}#arw{position:static!important;color:#9ff;filter:drop-shadow(0 0 6px #4ef);height:40px}#cdist{font-size:15px;text-shadow:0 0 6px #000}#phr{position:static!important;background:#00182570;border-radius:10px;padding:3px 6px;display:inline-flex!important;gap:6px;justify-content:center;margin-top:4px}#phr i{width:13px;height:13px;border-radius:50%;border:2px solid;opacity:.45;box-sizing:border-box}#phr i.on{opacity:1}#phr i.nx{opacity:1;transform:scale(1.35);box-shadow:0 0 10px currentColor}#tgt{z-index:3;pointer-events:none;width:54px;height:54px;margin:-27px 0 0 -27px;border:2px solid #fff9;border-radius:50%;box-shadow:0 0 12px #8ff;display:none;left:0;top:0}
#ebar{left:50%;bottom:18px;transform:translateX(-50%);width:min(46vw,360px);height:10px;border-radius:6px;background:#0008;border:1px solid #9ef5}#efill{display:block;height:100%;width:100%;border-radius:6px;background:linear-gradient(90deg,#4cf,#bfe,#fff8c0)}
#msg{left:50%;top:34%;transform:translateX(-50%);font:400 clamp(18px,3.4vw,28px) Georgia,serif;color:#dff;text-shadow:0 0 14px #2cf;opacity:0;transition:opacity .5s;text-align:center;width:90%}
#flash{inset:0;background:radial-gradient(#0000 40%,#a030ff80);opacity:0;pointer-events:none;transition:opacity .4s}
#tc{inset:0}#joy{left:6vw;bottom:9vh;width:130px;height:130px;border-radius:50%;border:2px solid #9ef5;background:#0a304044}#knob{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:#9effffaa}
#bsing,#bboost{position:absolute!important;right:5vw;min-width:0!important;width:84px;height:84px;border-radius:50%!important;padding:0!important}#bsing{bottom:10vh}#bboost{bottom:calc(10vh + 98px)}
#ui .scr>:first-child{margin-top:auto}#ui .scr>:last-child{margin-bottom:auto}.txt label{min-width:min(420px,80vw)}.txt label select,.txt label input[type=range]{width:55%}#ui select{font:inherit;color:#eff;background:#0a3a4c;border:1px solid #7ee8ff66;border-radius:10px;padding:6px 8px}#ui input[type=range],#ui input[type=checkbox]{accent-color:#6ef0ff}#ui input[type=checkbox]{width:22px;height:22px}#bsing:active,#bboost:active{background:#2a9ab8cc!important;transform:scale(.94)}@media (max-height:430px){h1{font-size:30px}h2{margin:4px 0 8px;font-size:17px}#ui button{padding:7px 16px;margin:3px}#ui .scr{padding:8px}#ld{margin:4px}}#cst{font-size:34px;letter-spacing:6px;color:#ffe680;text-shadow:0 0 12px #fd5}#cs{max-width:520px}`;
document.head.appendChild(css);

// ------------------------------------------------------------------ audio
const AU = { ctx: null, mus: null, sfx: null, rev: null, on: false, t: 0, step: 0, layers: 0, melody: null };
const SCALE = [0, 2, 3, 5, 7, 9, 10]; // dorian
const hz = n => 146.83 * Math.pow(2, n / 12); // D3 based
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const c = AU.ctx = new C();
  const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
  AU.mus = c.createGain(); AU.sfx = c.createGain(); AU.mus.connect(comp); AU.sfx.connect(comp);
  // generated reverb impulse
  const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  AU.rev = c.createConvolver(); AU.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .9; AU.rev.connect(rg); rg.connect(comp);
  AU.mus.connect(AU.rev); AU.sfx.connect(AU.rev);
  setVol(); padStart(); AU.on = true;
}
function setVol() { if (!AU.ctx) return; AU.mus.gain.value = ST.music * .55; AU.sfx.gain.value = ST.sfx * .8; }
// ethereal pad: slowly evolving chord of detuned voices through a breathing low-pass
const CHORDS = [[0, 7, 10, 14, 17], [-4, 3, 7, 10, 14], [-7, 0, 5, 9, 12], [-2, 5, 9, 12, 16]];
function padStart() {
  const c = AU.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = .7;
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .045; lg.gain.value = 500; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const g = c.createGain(); g.gain.value = .0; g.gain.setTargetAtTime(.16, c.currentTime, 4); f.connect(g); g.connect(AU.mus);
  AU.voices = [];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) {
    const o = c.createOscillator(); o.type = k ? 'triangle' : 'sawtooth'; o.detune.value = (k ? 7 : -7) + i * 1.3;
    const vg = c.createGain(); vg.gain.value = k ? .09 : .035; o.connect(vg); vg.connect(f); o.start(); AU.voices.push(o);
  }
  const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.value = hz(-12); const sg = c.createGain(); sg.gain.value = .12; sub.connect(sg); sg.connect(g); sub.start();
  AU.chord = 0; setChord(0);
}
function setChord(i) {
  const c = AU.ctx, ch = CHORDS[i % CHORDS.length];
  for (let v = 0; v < AU.voices.length; v++) AU.voices[v].frequency.setTargetAtTime(hz(ch[v >> 1]) * (v & 1 ? 2 : 1), c.currentTime, 1.6);
}
function bell(n, when, vol, dur, oct) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime + (when || 0), f = hz(n) * (oct || 2);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  [1, 2.01, 3.98, 5.43].forEach((m, i) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const og = c.createGain(); og.gain.value = [1, .35, .12, .06][i]; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .05); });
  g.connect(AU.sfx); return g;
}
function noise(dur, ff, vol, type) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(ff, t); f.frequency.exponentialRampToValueAtTime(ff * .2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t);
}
function tone(f0, f1, dur, vol, type) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + .05);
}
const SFX = {
  click() { tone(880, 660, .08, .12, 'triangle'); },
  mote(k) { bell(G.melody[k % 8], 0, .32, 2.6); },
  harmony() { const m = G.melody[(G.got + 1) % G.melody.length]; bell(m, 0, .2, 3); bell(m + 4, .12, .18, 3); bell(m + 7, .24, .18, 3.4); },
  hurt() { noise(.5, 900, .5); tone(180, 60, .5, .35, 'sine'); },
  sing() { tone(300, 1200, .6, .22, 'sine'); tone(600, 2400, .8, .08, 'sine'); bell(SCALE[4], .15, .12, 2, 1); },
  boost() { noise(.35, 2400, .12, 'bandpass'); },
  beacon() { [0, 4, 7, 12].forEach((n, i) => bell(n, i * .15, .2, 3.5)); },
  win() { G.melody.forEach((n, i) => bell(n, i * .22, .24, 4)); [0, 7, 12].forEach(n => bell(G.melody[0] + n - 12, G.melody.length * .22, .14, 6, 1)); },
  lose() { [12, 10, 7, 3, 0].forEach((n, i) => bell(n - 12, i * .28, .2, 3, 1)); noise(2, 300, .3); },
  whale() { tone(90, 140, 2.2, .25, 'sine'); tone(140, 70, 2.8, .18, 'triangle'); }
};
function musicTick(dt) { // generative bells, denser as the song is restored
  if (!AU.on) return; AU.t -= dt;
  if (AU.t <= 0) {
    const prog = G.st === 'play' ? G.got / Math.max(1, G.lv.need) : .2;
    AU.t = 3.6 - 2.2 * prog + Math.random() * 2;
    const ch = CHORDS[AU.chord % 4], n = ch[(Math.random() * ch.length) | 0] + (Math.random() < .5 ? 12 : 0);
    bell(n, 0, .05 + .06 * prog, 4.5, 1);
    if (++AU.step % 4 == 0) setChord(++AU.chord);
  }
}

// ------------------------------------------------------------------ levels
const cxz = z => 40 + 30 * Math.sin(z * .0105) + 10 * Math.sin(z * .031 + .8);
const LV = [
  { n: 'Kelp Cathedral', d: 'The kelp forest has fallen silent. Gather 15 song motes among the stalks, then swim through the beacon above the stone fluke.', k: 'circle', c: [0, 34], r: 68, m: 18, need: 15, hid: 3, j: 6, chase: 0, start: [3, -32, 5, -.42], beacon: 'fluke', dark: 0, col: [.55, .9, 1] },
  { n: 'The Rift', d: 'Follow the canyon northward. Motes hide along its walls and floor. The beacon waits beneath the great arch.', k: 'canyon', z0: -10, z1: 175, m: 24, need: 20, hid: 4, j: 8, chase: .7, start: [36, -34, 14, .5], beacon: 'arch', dark: .1, col: [.5, 1, .8] },
  { n: 'Wreck of the Lumen', d: 'An old ship rests in the rift. Gather 20 motes around and inside its broken hull. Gloom jellies guard it.', k: 'circle', c: [58, 148], r: 46, m: 24, need: 20, hid: 5, j: 12, chase: 1.4, start: [34, -30, 118, .7], beacon: 'ship', dark: .2, col: [1, .8, .5] },
  { n: 'Sky Isles', d: 'Stones float above the reef. Motes cling to them, some unseen until you sing. The beacon crowns the highest isle.', k: 'isles', c: [-6, 115], r: 42, m: 26, need: 22, hid: 9, j: 15, chase: 1.8, start: [-12, -30, 78, .1], beacon: 'isles', dark: .3, col: [.8, .6, 1] },
  { n: 'Song of the Deep', d: 'Night falls on the abyss. Gather 28 motes across the reef, then bring the song to the great whale itself.', k: 'circle', c: [10, 60], r: 115, m: 32, need: 28, hid: 10, j: 22, chase: 2.3, start: [3, -30, 5, -.42], beacon: 'whale', dark: .5, col: [1, .55, .9] }
];
const MEL = [[0, 2, 4, 7, 4, 2, 9, 7], [3, 5, 7, 10, 12, 10, 7, 5], [7, 9, 10, 14, 12, 10, 9, 5], [12, 10, 7, 9, 5, 7, 3, 2], [0, 7, 12, 10, 14, 12, 7, 9]];

// ------------------------------------------------------------------ state
const MAXM = 36, MAXJ = 24, NWK = 20, JB = MAXM * 2, BB = JB + MAXJ * 2, WK = BB + 3, ENT = new Float32Array((WK + NWK * 2) * 4);
const HUE = [[1, .45, .4], [1, .75, .3], [.85, 1, .35], [.35, 1, .55], [.3, .95, 1], [.4, .6, 1], [.75, .45, 1], [1, .45, .85]];
const G = { st: 'load', li: 0, lv: LV[0], t: 0, wt: 0, en: 100, got: 0, tm: 300, inv: 0, sc: 0, sonar: -1, sonT: 0, flee: new Float32Array(MAXJ), chs: new Uint8Array(MAXJ), jo: new Float32Array(MAXJ * 3),
  mo: new Float32Array(MAXM * 4), ms: new Uint8Array(MAXM), mn: new Uint8Array(MAXM), ph: 0, verses: 0, tgt: -1, jl: new Float32Array(MAXJ * 4), bpos: [0, 0, 0], awake: false, hist: new Float32Array(3), melody: MEL[0],
  v: [0, 0, 0], boost: false, slip: 0, msgT: 0, hurtT: 0, lastSec: -1, lastGot: -1, lastEn: -1, nearT: 0, whaleT: 0, stats: null };
let A = null; // renderer api
const cam = { p: [3, -32, 5], yaw: -.42, pitch: .1 };
let rnd = 1; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
function sdf(x, y, z) { // trilinear sample of the 4 m scene distance grid
  const S = A.SDG; if (!S) return 99;
  let gx = (x + 288) / 2, gy = (y + 64) / 2, gz = (z + 288) / 2;
  gx = Math.min(Math.max(gx, 0), 287.999); gy = Math.min(Math.max(gy, 0), 31.999); gz = Math.min(Math.max(gz, 0), 287.999);
  const ix = gx | 0, iy = gy | 0, iz = gz | 0, fx = gx - ix, fy = gy - iy, fz = gz - iz, i = ix + 289 * (iy + 33 * iz), sz = 289 * 33;
  const a = S[i] * (1 - fx) + S[i + 1] * fx, b = S[i + 289] * (1 - fx) + S[i + 290] * fx, c = S[i + sz] * (1 - fx) + S[i + sz + 1] * fx, d = S[i + sz + 289] * (1 - fx) + S[i + sz + 290] * fx;
  return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
}
const whale = (t, o) => { const th = 3.307 + .05 * t; o[0] = 15 + Math.cos(th) * 36; o[1] = -16 + Math.sin(t * .11) * 2; o[2] = 60 + Math.sin(th) * 36; return o; };
const WP = [0, 0, 0], WP2 = [0, 0, 0];
function spot(lv, o, hidden) { // find a free position for a mote / jelly in the level region
  for (let k = 0; k < 60; k++) {
    let x, z, y;
    if (lv.k === 'canyon') { z = lv.z0 + rand() * (lv.z1 - lv.z0); x = cxz(z) + (rand() - .5) * 22; y = A.hS(x, z, 0) + 2 + rand() * 14; }
    else if (lv.k === 'isles') { const a = rand() * 6.283, r = Math.sqrt(rand()) * lv.r; x = lv.c[0] + Math.cos(a) * r; z = lv.c[1] + Math.sin(a) * r; y = -36 + rand() * 26; }
    else { const a = rand() * 6.283, r = Math.sqrt(rand()) * lv.r; x = lv.c[0] + Math.cos(a) * r; z = lv.c[1] + Math.sin(a) * r; y = A.hS(x, z, 1) + 1.5 + rand() * (hidden ? 4 : 9); }
    if (y > -3 || Math.hypot(x, z) > 215) continue;
    const d = sdf(x, y, z); if (d < 2.2 || d > 14 && lv.k === 'isles' && rand() < .7) continue;
    if (y < A.hS(x, z, 0) + 1) continue;
    o[0] = x; o[1] = y; o[2] = z; return true;
  }
  o[0] = lv.c ? lv.c[0] : 40; o[1] = -20; o[2] = lv.c ? lv.c[1] : 60; return false;
}
const TMP = [0, 0, 0];
function startLevel(i) {
  G.li = i; const lv = G.lv = LV[i]; rnd = 1234 + i * 977; G.melody = MEL[i];
  G.en = 100; G.got = 0; G.tm = 300; G.inv = 0; G.sonar = -1; G.sonT = 0; G.awake = false; G.hist.fill(-99); G.v[0] = G.v[1] = G.v[2] = 0; G.slip = 0; G.hurtT = 0; G.nearT = 0;
  G.stats = { hits: 0, sings: 0, harm: 0, tune: 0 }; G.ph = 0; G.verses = 0; G.tgt = -1; phrHud();
  for (let m = 0; m < MAXM; m++) { G.ms[m] = 3; }
  for (let m = 0; m < lv.m; m++) { spot(lv, TMP, m < lv.hid); G.mo[m * 4] = TMP[0]; G.mo[m * 4 + 1] = TMP[1]; G.mo[m * 4 + 2] = TMP[2]; G.mo[m * 4 + 3] = rand() * 6.28; G.ms[m] = m < lv.hid ? 0 : 1; G.mn[m] = (m * 5 + 3) % 8; }
  for (let j = 0; j < MAXJ; j++) { G.jl[j * 4 + 3] = 0; G.flee[j] = 0; G.jo[j * 3] = G.jo[j * 3 + 1] = G.jo[j * 3 + 2] = 0; }
  for (let j = 0; j < lv.j; j++) { for (let k = 0; k < 8; k++) { spot(lv, TMP, false); if (Math.hypot(TMP[0] - lv.start[0], TMP[2] - lv.start[2]) > 28) break; } G.jl[j * 4] = TMP[0]; G.jl[j * 4 + 1] = Math.min(TMP[1] + 2, -4); G.jl[j * 4 + 2] = TMP[2]; G.jl[j * 4 + 3] = 1 + rand() * 6; }
  G.t = 0; for (let j = 0; j < lv.j; j++) jpos(j); singReq = false; G.msgT = 0; $('#msg').style.opacity = 0; G.hintT = 0; G.whaleHint = 0;
  const sx = lv.start; cam.p[0] = sx[0]; cam.p[1] = sx[1]; cam.p[2] = sx[2]; cam.yaw = sx[3]; cam.pitch = .05;
  beaconPos(0);
  hudShow(true); G.st = 'intro'; card(lv.n, lv.d, '', [['Begin dive', () => { G.st = 'play'; toast('Find the song motes', 3); lockPointer(); }]], 'Dive ' + (i + 1) + ' of 5');
  updHud(true);
}
function beaconPos(t) {
  const lv = G.lv, b = G.bpos;
  if (lv.beacon === 'fluke') { b[0] = -9; b[1] = A.hS(-9, 31, 1) + 15; b[2] = 31; }
  else if (lv.beacon === 'arch') { b[0] = cxz(72); b[1] = -46; b[2] = 72; }
  else if (lv.beacon === 'ship') { b[0] = cxz(150) + 2; b[1] = A.hS(cxz(150) + 2, 150, 0) + 13; b[2] = 150; }
  else if (lv.beacon === 'isles') { b[0] = -6; b[1] = -11; b[2] = 115; }
  else { whale(t, WP); whale(t + .5, WP2); b[0] = WP[0] - (WP2[0] - WP[0]) * 9; b[1] = WP[1] + 1; b[2] = WP[2] - (WP2[2] - WP[2]) * 9; }
}

// ------------------------------------------------------------------ input
const K = Object.create(null); let joyX = 0, joyY = 0, joyId = -1, lookId = -1, lx = 0, ly = 0, singReq = false, boostTouch = false;
addEventListener('keydown', e => { K[e.code] = 1; if (e.code === 'Space') { singReq = true; e.preventDefault(); } if ((e.code === 'Escape' && !document.pointerLockElement) || e.code === 'KeyP') togglePause(); auInit(); });
addEventListener('keyup', e => { K[e.code] = 0; });
function lockPointer() { if (!TOUCH && A && A.cv.requestPointerLock) { try { const r = A.cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } }
addEventListener('mousemove', e => { if (A && document.pointerLockElement === A.cv && G.st === 'play') look(e.movementX, e.movementY, .0022); });
function look(dx, dy, k) { cam.yaw -= dx * k * ST.sens; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch - dy * k * ST.sens * (ST.inv ? -1 : 1))); }
const tc = $('#tc'), joy = $('#joy'), knob = $('#knob');
function joySet(cx, cy) { const r = joy.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2; let dx = (cx - mx) / 55, dy = (cy - my) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joyX = dx; joyY = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
tc.addEventListener('pointerdown', e => { auInit(); if (e.target.tagName === 'BUTTON') return; if (e.clientX < innerWidth * .45 && joyId < 0) { joyId = e.pointerId; joySet(e.clientX, e.clientY); } else if (lookId < 0) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } });
addEventListener('pointermove', e => { if (e.pointerId === joyId) joySet(e.clientX, e.clientY); else if (e.pointerId === lookId && G.st === 'play') { look(e.clientX - lx, e.clientY - ly, .0045); lx = e.clientX; ly = e.clientY; } });
const pend = e => { if (e.pointerId === joyId) { joyId = -1; joyX = joyY = 0; knob.style.transform = ''; } if (e.pointerId === lookId) lookId = -1; };
addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
$('#bsing').addEventListener('pointerdown', e => { singReq = true; e.preventDefault(); });
$('#bboost').addEventListener('pointerdown', e => { boostTouch = true; e.preventDefault(); });
$('#bboost').addEventListener('pointerup', () => boostTouch = false); $('#bboost').addEventListener('pointerleave', () => boostTouch = false);
document.addEventListener('pointerlockchange', () => { if (!TOUCH && A && document.pointerLockElement !== A.cv && G.st === 'play') togglePause(); });
if (!TOUCH) addEventListener('mousedown', () => { if (G.st === 'play' && A && document.pointerLockElement !== A.cv) lockPointer(); });

// ------------------------------------------------------------------ UI flow
const scr = id => { for (const s of ['#menu', '#levels', '#how', '#sets', '#card']) $(s).classList.toggle('hide', s !== id); $('#hud').classList.toggle('dim', !!id); };
function hudShow(v) { $('#hud').classList.toggle('hide', !v); }
function toast(t, d) { const m = $('#msg'); m.textContent = t; m.style.opacity = 1; G.msgT = d; }
function card(title, text, stars, btns, sub) {
  scr('#card'); $('#ct').textContent = title; $('#cs').innerHTML = (sub ? '<small>' + sub + '</small><br>' : '') + text; $('#cst').textContent = stars;
  const cb = $('#cb'); cb.innerHTML = ''; for (const [l, f] of btns) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { SFX.click(); auInit(); scr(null); f(); }; cb.appendChild(b); }
}
function menu() { G.st = 'menu'; hudShow(false); scr('#menu'); $('#mplay').textContent = PROG.unlocked > 1 ? 'Continue (dive ' + Math.min(PROG.unlocked, 5) + ')' : 'Play'; if (document.exitPointerLock) document.exitPointerLock(); }
function levels() {
  scr('#levels'); const el = $('#lvl'); el.innerHTML = '';
  LV.forEach((l, i) => { const b = document.createElement('button'); const lock = i + 1 > PROG.unlocked; if (lock) b.style.opacity = .5;
    b.innerHTML = `<b>${i + 1}. ${l.n}</b><br><span style="color:#ffe680">${'★'.repeat(PROG.stars[i])}${'☆'.repeat(3 - PROG.stars[i])}</span>${lock ? '<br><small>locked</small>' : ''}`;
    b.onclick = () => { SFX.click(); auInit(); if (lock) { b.querySelector('small').textContent = 'Complete dive ' + i + ' to unlock'; return; } startLevel(i); }; el.appendChild(b); });
}
function togglePause() {
  if (G.st === 'play') { G.st = 'pause'; if (document.exitPointerLock) document.exitPointerLock(); card('Paused', G.lv.n, '', [['Resume', () => { G.st = 'play'; lockPointer(); }], ['Settings', () => scr('#sets')], ['Restart dive', () => startLevel(G.li)], ['Main menu', menu]]); }
  else if (G.st === 'pause') { scr(null); G.st = 'play'; }
}
$('#bp').onclick = () => { SFX.click(); togglePause(); };
$('#mplay').onclick = () => { SFX.click(); auInit(); startLevel(Math.min(PROG.unlocked, 5) - 1); };
$('#mlev').onclick = () => { SFX.click(); auInit(); levels(); };
$('#mhow').onclick = () => { SFX.click(); auInit(); scr('#how'); };
$('#mset').onclick = () => { SFX.click(); auInit(); scr('#sets'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { SFX.click(); if (G.st === 'pause') { G.st = 'play'; togglePause(); } else scr('#menu'); };
const sq = $('#sq'), smu = $('#smu'), ssf = $('#ssf'), sse = $('#sse'), sin = $('#sin');
sq.value = ST.q; smu.value = ST.music; ssf.value = ST.sfx; sse.value = ST.sens; sin.checked = !!ST.inv;
const save = () => { ST.q = +sq.value; ST.music = +smu.value; ST.sfx = +ssf.value; ST.sens = +sse.value; ST.inv = sin.checked ? 1 : 0; LS.set('set', ST); setVol(); };
sq.onchange = () => { save(); $('#sqn').textContent = 'Graphics change applies on reload.'; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
smu.oninput = ssf.oninput = sse.oninput = sin.onchange = save;

function finish(win) {
  const lv = G.lv;
  if (document.exitPointerLock) document.exitPointerLock(); updHud(true); $('#tgt').style.display = 'none';
  if (win) {
    const tUsed = G.t, stars = 1 + (G.en >= 45 ? 1 : 0) + (tUsed <= 240 ? 1 : 0);
    PROG.stars[G.li] = Math.max(PROG.stars[G.li], stars); PROG.unlocked = Math.max(PROG.unlocked, Math.min(5, G.li + 2)); LS.set('prog', PROG);
    G.st = 'win'; SFX.win();
    const last = G.li === 4;
    card(last ? 'The reef sings again' : 'Song restored', `${lv.n} complete: you swam ${fmt(tUsed)}, ${fmt(G.tm)} of tide to spare, with ${Math.round(G.en)}% light left. ${G.stats.tune} notes in tune, ${G.verses} ${G.verses === 1 ? 'verse' : 'verses'}, ${G.stats.harm} harmonies, ${G.stats.hits} jelly stings.` + (last ? '<br><br>Every dive is complete. The whale carries the song into the deep.' : ''),
      '★'.repeat(stars) + '☆'.repeat(3 - stars), last ? [['Replay final dive', () => startLevel(4)], ['Main menu', menu]] : [['Next dive', () => startLevel(G.li + 1)], ['Replay', () => startLevel(G.li)], ['Main menu', menu]]);
  } else {
    G.st = 'lose'; SFX.lose();
    card(G.en <= 0 ? 'Your light fades' : 'The tide of night', G.en <= 0 ? 'The gloom swallowed your light. Collect motes and harmonies to stay bright, and sing to scatter jellies.' : 'Time ran out before the song was restored. Follow the compass and ride the whale’s slipstream to move faster.',
      '', [['Try again', () => startLevel(G.li)], ['Main menu', menu]], `${G.got}/${lv.need} motes`);
  }
}
const fmt = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------ simulation
const F = [0, 0, 0], RG = [0, 0, 0], UP = [0, 0, 0];
function sim(dt) {
  const lv = G.lv, p = cam.p;
  G.tm -= dt; G.inv = Math.max(0, G.inv - dt); G.sonT = Math.max(0, G.sonT - dt); G.hurtT = Math.max(0, G.hurtT - dt);
  // basis
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  F[0] = sy * cp; F[1] = sp; F[2] = cy * cp; RG[0] = -cy; RG[1] = 0; RG[2] = sy;
  let mz = joyY + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), mx = joyX + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), my = (K.KeyQ ? 1 : 0) - (K.KeyE ? 1 : 0);
  mz = Math.max(-1, Math.min(1, mz)); mx = Math.max(-1, Math.min(1, mx));
  const boosting = (K.ShiftLeft || K.ShiftRight || boostTouch) && G.en > 5 && (mz || mx || my);
  if (boosting && !G.boost) SFX.boost(); G.boost = boosting;
  // whale slipstream
  whale(G.wt, WP); whale(G.wt + .5, WP2);
  const wdx = WP2[0] - WP[0], wdy = WP2[1] - WP[1], wdz = WP2[2] - WP[2], wl = Math.hypot(wdx, wdy, wdz) || 1;
  const rx = p[0] - (WP[0] - wdx / wl * 9), ry = p[1] - WP[1], rz = p[2] - (WP[2] - wdz / wl * 9), wd = Math.hypot(rx, ry, rz);
  const inSlip = wd < 9;
  if (inSlip && G.slip <= 0) { toast('Riding the whale’s slipstream', 2); SFX.whale(); }
  G.slip = inSlip ? 1 : Math.max(0, G.slip - dt);
  if (!G.whaleHint && Math.hypot(p[0] - WP[0], p[1] - WP[1], p[2] - WP[2]) < 38) { G.whaleHint = 1; toast('The great whale passes. Swim in its sparkling wake!', 3); SFX.whale(); }
  const spd = (boosting ? 10 : 5) * (inSlip ? 1.6 : 1);
  const tx = (F[0] * mz + RG[0] * mx) * spd, ty = (F[1] * mz + my) * spd, tz = (F[2] * mz + RG[2] * mx) * spd;
  const k = 1 - Math.exp(-dt * 3);
  G.v[0] += (tx - G.v[0]) * k; G.v[1] += (ty - G.v[1]) * k; G.v[2] += (tz - G.v[2]) * k;
  if (inSlip) { G.v[0] += wdx / wl * 4 * dt; G.v[2] += wdz / wl * 4 * dt; }
  p[0] += G.v[0] * dt; p[1] += G.v[1] * dt; p[2] += G.v[2] * dt;
  // collisions: SDF grid push-out, floor, surface, world edge
  const d = sdf(p[0], p[1], p[2]);
  if (d < 2) { const e = .6, gx = sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), gy = sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), gz = sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e), gl = Math.hypot(gx, gy, gz) || 1;
    const push = (2 - d); p[0] += gx / gl * push; p[1] += gy / gl * push; p[2] += gz / gl * push; const vn = (G.v[0] * gx + G.v[1] * gy + G.v[2] * gz) / gl; if (vn < 0) { G.v[0] -= vn * gx / gl; G.v[1] -= vn * gy / gl; G.v[2] -= vn * gz / gl; } }
  const fl = A.hS(p[0], p[2], 0) + 1; if (p[1] < fl) { p[1] = fl; if (G.v[1] < 0) G.v[1] = 0; }
  if (p[1] > -1.5) { p[1] = -1.5; if (G.v[1] > 0) G.v[1] = 0; }
  const r = Math.hypot(p[0], p[2]); if (r > 220) { p[0] *= 220 / r; p[2] *= 220 / r; if (G.nearT <= 0) { toast('The dark beyond is too cold', 2); G.nearT = 4; } } G.nearT -= dt;
  // light
  G.en -= dt * (.2 + (boosting ? 1.8 : 0)); if (inSlip) G.en = Math.min(100, G.en + dt * 3.5);
  // sing
  if (singReq) { singReq = false; if (G.sonT <= 0 && G.en > 5) { G.en -= 4; G.sonT = 3.5; G.sonar = 0; G.stats.sings++; SFX.sing();
      let rev = 0; for (let m = 0; m < lv.m; m++) if (G.ms[m] === 0 && dist2(m * 4, G.mo) < 38 * 38) { G.ms[m] = 1; rev++; }
      for (let j = 0; j < lv.j; j++) if (dj2(j) < 20 * 20) G.flee[j] = 6;
      if (rev) toast(rev + (rev > 1 ? ' hidden motes' : ' hidden mote') + ' revealed', 2.2);
    } else if (G.sonT > 0) toast('Your voice is recovering…', 1); }
  if (G.sonar >= 0) { G.sonar += dt * 26; if (G.sonar > 40) G.sonar = -1; }
  // motes
  for (let m = 0; m < lv.m; m++) {
    if (G.ms[m] !== 1) continue;
    if (dist2(m * 4, G.mo) < 2.6 * 2.6) {
      G.ms[m] = 2; G.got++; SFX.mote(G.mn[m]);
      if (G.mn[m] === G.ph) { G.en = Math.min(100, G.en + 7); G.tm += 6; G.stats.tune++; G.ph++;
        if (G.ph === 8) { G.ph = 0; G.verses++; G.en = Math.min(100, G.en + 15); G.tm += 10; for (let j = 0; j < lv.j; j++) if (dj2(j) < 30 * 30) G.flee[j] = 8; SFX.harmony(); toast('Verse complete! +10s, the gloom scatters', 2.5); }
        else toast('In tune  +6s', 1.1); phrHud(); }
      else G.en = Math.min(100, G.en + 3);
      G.hist[0] = G.hist[1]; G.hist[1] = G.hist[2]; G.hist[2] = G.t;
      if (G.hist[2] - G.hist[0] < 6) { G.en = Math.min(100, G.en + 10); G.sonT = 0; G.stats.harm++; SFX.harmony(); toast('Harmony! Light restored, voice refreshed', 1.8); G.hist.fill(-99); }
      if (G.got === lv.need) { G.awake = true; SFX.beacon(); toast(lv.beacon === 'whale' ? 'The whale is listening, swim to it!' : 'The beacon has awoken!', 3); }
    }
  }
  // jellies
  for (let j = 0; j < lv.j; j++) {
    const e0 = jpos(j), jx = ENT[e0], jy = ENT[e0 + 1], jz = ENT[e0 + 2];
    const dx = p[0] - jx, dy = p[1] - jy, dz = p[2] - jz, dd = Math.hypot(dx, dy, dz) || 1;
    G.flee[j] = Math.max(0, G.flee[j] - dt);
    let sgn = 0; G.chs[j] = 0; if (G.flee[j] > 0 && dd < 30) sgn = -2.5; else if (lv.chase && dd < 14 && G.inv <= 0) { sgn = lv.chase; G.chs[j] = 1; }
    if (sgn) { G.jo[j * 3] += dx / dd * sgn * dt; G.jo[j * 3 + 1] += dy / dd * sgn * dt * .6; G.jo[j * 3 + 2] += dz / dd * sgn * dt; }
    else { G.jo[j * 3] *= 1 - dt * .05; G.jo[j * 3 + 1] *= 1 - dt * .05; G.jo[j * 3 + 2] *= 1 - dt * .05; }
    if (dd < 1.9 && G.inv <= 0) { G.en -= 18; G.inv = 3; G.stats.hits++; G.v[0] += dx / dd * 9; G.v[1] += dy / dd * 9; G.v[2] += dz / dd * 9; SFX.hurt(); G.hurtT = .6; toast('Stung by a gloom jelly', 1.4); }
  }
  // beacon
  beaconPos(G.wt);
  if (G.awake) { const bx = p[0] - G.bpos[0], by = p[1] - G.bpos[1], bz = p[2] - G.bpos[2]; if (bx * bx + by * by + bz * bz < (lv.beacon === 'whale' ? 6.5 : 3.6) ** 2) return finish(true); }
  if (G.en <= 0) { G.en = 0; return finish(false); }
  if (G.tm <= 0) { G.tm = 0; return finish(false); }
}
function jpos(j) { const o = j * 4, ph = G.jl[o + 3], t = G.t, e = (JB + j * 2) * 4;
  ENT[e] = G.jl[o] + Math.sin(t * .21 + ph) * 6 + G.jo[j * 3]; ENT[e + 1] = Math.min(-2.5, G.jl[o + 1] + Math.sin(t * .33 + ph * 2) * 2 + G.jo[j * 3 + 1]); ENT[e + 2] = G.jl[o + 2] + Math.cos(t * .17 + ph) * 6 + G.jo[j * 3 + 2]; ENT[e + 3] = ph; return e; }
const dist2 = (o, a) => { const dx = cam.p[0] - a[o], dy = cam.p[1] - a[o + 1], dz = cam.p[2] - a[o + 2]; return dx * dx + dy * dy + dz * dz; };
const dj2 = j => { const e = (JB + j * 2) * 4, dx = cam.p[0] - ENT[e], dy = cam.p[1] - ENT[e + 1], dz = cam.p[2] - ENT[e + 2]; return dx * dx + dy * dy + dz * dz; };

// ------------------------------------------------------------------ HUD
const tmr = $('#tmr'), mot = $('#mot'), efill = $('#efill'), arw = $('#arw'), cdist = $('#cdist'), flash = $('#flash'), lvn = $('#lvn');
let lastArrow = -999, lastDist = -1, lastCol = '', lastTg = -1, tgOn = false, UFR = null; const tgt = $('#tgt');
const HEXC = HUE.map(c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
function phrHud() { const p = $('#phr'); if (!p.children.length) for (let i = 0; i < 8; i++) { const d = document.createElement('i'); d.style.color = HEXC[i]; d.style.background = HEXC[i]; p.appendChild(d); } for (let i = 0; i < 8; i++) p.children[i].className = i < G.ph ? 'on' : i === G.ph ? 'nx' : ''; }
function updHud(force) {
  const s = Math.ceil(G.tm); if (s !== G.lastSec || force) { G.lastSec = s; tmr.textContent = fmt(s); tmr.style.color = s < 45 ? '#ff9a8a' : ''; }
  if (G.got !== G.lastGot || force) { G.lastGot = G.got; mot.textContent = G.got + '/' + G.lv.need; lvn.textContent = G.lv.n; }
  const e = Math.round(G.en); if (e !== G.lastEn || force) { G.lastEn = e; efill.style.width = e + '%'; efill.style.filter = e < 25 ? 'hue-rotate(160deg)' : ''; }
  flash.style.opacity = G.hurtT > 0 ? G.hurtT * 1.5 : 0;
  // compass: nearest visible mote or beacon
  let tx = 0, ty = 0, tz = 0, best = 1e18;
  if (G.awake) { tx = G.bpos[0]; ty = G.bpos[1]; tz = G.bpos[2]; best = 0; }
  else { let bt = -1, bb = 1e18, ba = -1, bab = 1e18;
    for (let m = 0; m < G.lv.m; m++) if (G.ms[m] === 1) { const d2 = dist2(m * 4, G.mo); if (G.mn[m] === G.ph && d2 < bb) { bb = d2; bt = m; } if (d2 < bab) { bab = d2; ba = m; } }
    const m = bt >= 0 ? bt : ba; G.tgt = m; if (m >= 0) { best = 1; tx = G.mo[m * 4]; ty = G.mo[m * 4 + 1]; tz = G.mo[m * 4 + 2]; } }
  if (best < 1e18) {
    const dx = tx - cam.p[0], dy = ty - cam.p[1], dz = tz - cam.p[2], dl = Math.hypot(dx, dy, dz);
    const ang = Math.atan2(dx * RG[0] + dz * RG[2], dx * F[0] + dy * F[1] + dz * F[2]);
    const a = Math.round(ang * 30); if (a !== lastArrow) { lastArrow = a; arw.style.transform = `rotate(${(a / 30).toFixed(2)}rad)`; }
    const vt = dy > 2.5 ? 1 : dy < -2.5 ? 2 : 0, di = Math.round(dl) * 4 + vt;
    let hn = 0; for (let m = 0; m < G.lv.m; m++) if (G.ms[m] === 0 && dist2(m * 4, G.mo) < 22 * 22) { hn = 1; break; }
    if (hn && G.sonT <= 0 && !G.hintT) { G.hintT = 1; toast('You sense a hidden mote nearby. Sing!', 2.2); } if (!hn) G.hintT = 0;
    const di2 = di * 2 + hn; if (di2 !== lastDist) { lastDist = di2; cdist.textContent = Math.round(dl) + ' m' + (vt === 1 ? '  ▲ above' : vt === 2 ? '  ▼ below' : '') + (hn ? '  · sing!' : ''); }
    const cc = G.awake ? '#ffe680' : G.tgt >= 0 ? HEXC[G.mn[G.tgt]] : '#9ff'; if (cc !== lastCol) { lastCol = cc; arw.style.color = cc; tgt.style.borderColor = cc; }
    { const ux = -RG[2] * F[1], uy = RG[2] * F[0] - RG[0] * F[2], uz = RG[0] * F[1];
      const cz = dx * F[0] + dy * F[1] + dz * F[2], cx = dx * RG[0] + dz * RG[2], cy2 = dx * ux + dy * uy + dz * uz;
      const W = innerWidth, Hh = innerHeight, ty_ = .57735, tx_ = ty_ * W / Hh, mL = 40, mR = TOUCH ? 150 : 40, mT = 118, mB = TOUCH ? 60 : 48;
      let nx = cx / tx_, ny = cy2 / ty_, edge = false;
      if (cz > .2) { nx /= cz; ny /= cz; } else { const l = Math.hypot(nx, ny) || 1; nx = nx / l * 3; ny = ny / l * 3; if (!nx && !ny) ny = -3; }
      let sx = (nx * .5 + .5) * W, sy = (.5 - ny * .5) * Hh;
      if (cz <= .2 || sx < mL || sx > W - mR || sy < mT || sy > Hh - mB) { edge = true; const ccx = (mL + W - mR) / 2, ccy = (mT + Hh - mB) / 2, ex = sx - ccx, ey = sy - ccy, k = Math.min((W - mR - mL) / 2 / (Math.abs(ex) || 1e-3), (Hh - mB - mT) / 2 / (Math.abs(ey) || 1e-3)); sx = ccx + ex * k; sy = ccy + ey * k; }
      if (G.dbg) { G.dbg[0] = cx; G.dbg[1] = cy2; G.dbg[2] = cz; G.dbg[3] = sx; G.dbg[4] = sy; G.dbg[5] = ang; }
      sx = Math.round(sx); sy = Math.round(sy); const kk = sx * 8192 + sy + (edge ? 1e8 : 0);
      if (kk !== lastTg) { lastTg = kk; tgt.style.transform = 'translate(' + sx + 'px,' + sy + 'px) scale(' + (edge ? .55 : 1) + ')'; tgt.style.borderStyle = edge ? 'dashed' : 'solid'; }
      if (!tgOn) { tgOn = true; tgt.style.display = 'block'; } }
  } else if (lastDist !== -2) { lastDist = -2; cdist.textContent = 'sing to find hidden motes'; if (tgOn) { tgOn = false; tgt.style.display = 'none'; } }
}

// ------------------------------------------------------------------ rendering of game entities
const WG = `
@group(1) @binding(0) var<storage,read> ent:array<vec4f>;
struct EO{@builtin(position) cp:vec4f,@location(0) uv:vec2f,@location(1) col:vec4f,@location(2) wp:vec3f,@location(3) n:vec3f}
fn deadE()->EO{var o:EO;o.cp=vec4f(9.,9.,.5,1.);return o;}
@vertex fn vsMo(@builtin(vertex_index) vi:u32,@builtin(instance_index) i0:u32)->EO{
let wk=i0>=72u;let ii=select(i0%36u,${WK}u/2u+(i0-72u),wk);let bm=i0>=36u&&!wk;
let a=ent[ii*2u+select(0u,${WK}u%2u,wk)];let b=ent[ii*2u+1u+select(0u,${WK}u%2u,wk)];var o:EO;if(a.w>1.5||(bm&&a.w<.5)){return deadE();}
let c=cr(vi)*2.-1.;let t=u.cam.w;let p=a.xyz+vec3f(0.,sin(t*1.3+b.w)*.3,0.);
let dist=distance(p,u.cam.xyz);
if(bm){let up=vec3f(0.,1.,0.);let sd=normalize(cross(up,p-u.cam.xyz));let w=max(.12,dist*u.misc.y*2.);
o.uv=vec2f(c.x,9.+c.y);o.cp=u.vp*vec4f(p+sd*c.x*w+up*(c.y*.5+.5)*14.,1.);o.col=vec4f(b.rgb*.35*smoothstep(4.,14.,dist)*exp(-SV*dist*.3),c.y*.5+.5);return o;}
let r=select(max(1.6,dist*u.misc.y*9.),max(.45,dist*u.misc.y*3.),wk);
o.uv=c;o.cp=u.vp*vec4f(p+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*r,1.);
let vis=select(1.,.05,a.w<.5);let tw=.85+.15*sin(t*4.+b.w*9.);
o.col=vec4f(b.rgb*vis*tw*exp(-SV*dist*.45),r);return o;}
@fragment fn fsMo(i:EO)->@location(0) vec4f{if(i.uv.y>7.){let h=i.col.a;return vec4f(i.col.rgb*(1.-i.uv.x*i.uv.x)*(1.-h)*(1.-h),0.);}let d=length(i.uv);
let core=exp(-d*d*70.)*7.;let halo=exp(-d*d*7.)*1.1+exp(-d*3.)*.3;
let sp=pow(max(1.-abs(i.uv.x)*18.,0.),3.)*exp(-abs(i.uv.y)*3.)+pow(max(1.-abs(i.uv.y)*18.,0.),3.)*exp(-abs(i.uv.x)*3.);
return vec4f(i.col.rgb*(core+halo+sp*.5)*(1.-smoothstep(.75,1.,d)),0.);}
const JR=8u;const JA=14u;const JT=7u;const JS=6u;
@vertex fn vsJe(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${JB * 1}u+ii*2u];let b=ent[${JB * 1}u+ii*2u+1u];var o:EO;if(b.w<=0.){return deadE();}
let t=u.cam.w;let q=vi/6u;let c=cr(vi);let pul=1.+.14*sin(t*2.3+a.w*3.);let R=.95*b.w*pul;let Hh=.85*b.w/pul;
var lp:vec3f;var n:vec3f;var uv:vec2f;
if(q<JR*JA){let rr=(f32(q/JA)+c.y)/f32(JR);let an=(f32(q%JA)+c.x)/f32(JA)*6.2832;let th=rr*1.65;
let rad=sin(th)*R*(1.+.07*sin(an*7.)*rr);lp=vec3f(cos(an)*rad,cos(th)*Hh,sin(an)*rad);n=normalize(vec3f(cos(an)*sin(th),cos(th)*1.2,sin(an)*sin(th)));uv=vec2f(rr,0.);}
else{let k=q-JR*JA;let tn=k/JS;if(tn>=JT){return deadE();}let l=(f32(k%JS)+c.y)/f32(JS);
let an=f32(tn)/f32(JT)*6.2832+a.w;let L=2.8*b.w;
lp=vec3f(cos(an)*R*.75,cos(1.65)*Hh,sin(an)*R*.75)+vec3f(0.,-l*L,0.)+vec3f(sin(t*1.6+l*4.+f32(tn)),0.,cos(t*1.3+l*3.5+f32(tn)))*.4*l+vec3f(-sin(an),0.,cos(an))*(c.x-.5)*.14*(1.-l*.7);
n=vec3f(cos(an),0.,sin(an));uv=vec2f(1.+l,0.);}
let wp=a.xyz+lp;o.wp=wp;o.n=n;o.uv=uv;o.col=vec4f(b.rgb,1.);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsJe(i:EO)->@location(0) vec4f{
let V=normalize(u.cam.xyz-i.wp);let fr=pow(1.-abs(dot(normalize(i.n),V)),2.);let dist=distance(i.wp,u.cam.xyz);let T=exp(-SV*dist*.7);
var c:vec3f;var al:f32;
if(i.uv.x<=1.){c=i.col.rgb*(.15+fr*2.2)+i.col.rgb*.9*smoothstep(.6,1.,i.uv.x);al=.35+.5*fr;}
else{c=i.col.rgb*1.4*(1.-(i.uv.x-1.)*.8);al=.45*(1.-(i.uv.x-1.)*.6);}
return vec4f(c*T*al,al*T.g);}
@vertex fn vsBe(@builtin(vertex_index) vi:u32)->EO{
let a=ent[${BB}u];let b=ent[${BB + 1}u];var o:EO;let q=vi/6u;let c=cr(vi);let t=u.cam.w;
let an=(f32(q%40u)+c.x)/40.*6.2832;let bn=(f32(q/40u)+c.y)/8.*6.2832;
let R=2.6+.15*sin(t*2.);let r=.16+.1*a.w;
let ring=vec3f(cos(an),sin(an),0.);let lp=ring*(R+cos(bn)*r)+vec3f(0.,0.,sin(bn)*r);
let ya=t*.4;let cy=cos(ya);let sy=sin(ya);let rp=vec3f(lp.x*cy+lp.z*sy,lp.y,-lp.x*sy+lp.z*cy);
let wp=a.xyz+rp;o.wp=wp;o.n=normalize(rp-vec3f(ring.x*R*cy,ring.y*R,-ring.x*R*sy));o.uv=vec2f(an,bn);o.col=vec4f(b.rgb,a.w);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsBe(i:EO)->@location(0) vec4f{let t=u.cam.w;let dist=distance(i.wp,u.cam.xyz);
let p=.6+.4*sin(i.uv.x*6.-t*3.);let k=mix(.25,2.8,i.col.a)*p;return vec4f(i.col.rgb*k*exp(-SV*dist*.35),0.);}
@vertex fn vsSo(@builtin(vertex_index) vi:u32)->EO{
let a=ent[${BB + 2}u];var o:EO;if(a.w<=0.){return deadE();}let q=vi/6u;let c=cr(vi);
let th=(f32(q%32u)+c.x)/32.*6.2832;let ph=(f32(q/32u)+c.y)/16.*3.1416;
let n=vec3f(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th));let wp=a.xyz+n*a.w;o.wp=wp;o.n=n;o.col=vec4f(.5,.9,1.,1.-a.w/40.);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsSo(i:EO)->@location(0) vec4f{let V=normalize(u.cam.xyz-i.wp);let fr=pow(1.-abs(dot(i.n,V)),5.);return vec4f(i.col.rgb*fr*i.col.a*1.6,0.);}
`;
let P = null, entB = null, gE = null;
function initGfx() {
  const { dev, SM, RP, BL, BG, lC, DT, ADD, PRE, S_U, S_B, S_N, S_L } = A;
  const m = SM(S_U + S_B + S_N + S_L + WG), lE = BL('r');
  entB = dev.createBuffer({ size: ENT.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  gE = BG(lE, [entB]);
  P = { mo: RP(m, [lC, lE], 'vsMo', 'fsMo', { ds: DT, ms: 4, b: ADD }), je: RP(m, [lC, lE], 'vsJe', 'fsJe', { ds: DT, ms: 4, b: PRE }),
    be: RP(m, [lC, lE], 'vsBe', 'fsBe', { ds: DT, ms: 4, b: ADD }), so: RP(m, [lC, lE], 'vsSo', 'fsSo', { ds: DT, ms: 4, b: ADD }) };
}
function fillEnt() {
  const lv = G.lv, playing = G.st === 'play' || G.st === 'pause' || G.st === 'intro';
  for (let m = 0; m < MAXM; m++) { const e = m * 8; if (!playing || m >= lv.m || G.ms[m] >= 2) { ENT[e + 3] = 2; continue; }
    ENT[e] = G.mo[m * 4]; ENT[e + 1] = G.mo[m * 4 + 1]; ENT[e + 2] = G.mo[m * 4 + 2]; ENT[e + 3] = G.ms[m];
    const hc = HUE[G.mn[m]], k = G.mn[m] === G.ph ? 1.5 : .8; ENT[e + 4] = hc[0] * k; ENT[e + 5] = hc[1] * k; ENT[e + 6] = hc[2] * k; ENT[e + 7] = G.mo[m * 4 + 3]; }
  for (let j = 0; j < MAXJ; j++) { const e = (JB + j * 2) * 4 + 4; if (!playing || j >= lv.j) { ENT[e + 3] = 0; continue; }
    const fl = G.flee[j] > 0, ch = G.chs[j]; ENT[e] = fl ? .25 : ch ? 1.2 : .55; ENT[e + 1] = fl ? .5 : ch ? .18 : .12; ENT[e + 2] = fl ? .9 : ch ? .45 : 1; ENT[e + 3] = .8 + (j % 3) * .25; }
  const b = BB * 4; ENT[b] = G.bpos[0]; ENT[b + 1] = G.bpos[1]; ENT[b + 2] = G.bpos[2]; ENT[b + 3] = playing ? (G.awake ? 1 : 0) : -1;
  ENT[b + 4] = G.awake ? 1 : .4; ENT[b + 5] = G.awake ? .9 : .6; ENT[b + 6] = G.awake ? .5 : 1; if (!playing || lv.beacon === 'whale' && !G.awake) ENT[b] = 1e5;
  for (let k = 0; k < NWK; k++) { const e = (WK + k * 2) * 4; whale(G.wt - k * .45, WP); whale(G.wt - k * .45 + .3, WP2); const dx = WP2[0] - WP[0], dz = WP2[2] - WP[2], l = Math.hypot(dx, dz) || 1;
    ENT[e] = WP[0] - dx / l * 8 + Math.sin(G.wt * 1.7 + k) * 1.2; ENT[e + 1] = WP[1] + Math.sin(G.wt * 1.3 + k * 2.1) * 1.2; ENT[e + 2] = WP[2] - dz / l * 8 + Math.cos(G.wt * 1.5 + k) * 1.2; ENT[e + 3] = playing ? 1 : 2; ENT[e + 4] = .35; ENT[e + 5] = .8; ENT[e + 6] = .9; ENT[e + 7] = k; }
  const s = (BB + 2) * 4; ENT[s] = cam.p[0]; ENT[s + 1] = cam.p[1]; ENT[s + 2] = cam.p[2]; ENT[s + 3] = G.sonar > 0 && playing ? G.sonar : 0;
}

// ------------------------------------------------------------------ hooks for the renderer
let menuAng = 0;
window.__GAME = {
  prog(t) { const l = $('#ld'); if (l && G.st === 'load') l.textContent = t; },
  ready(api) {
    A = api; initGfx(); G.st = 'menu'; $('#ld').textContent = TOUCH ? 'Tap Play to dive. Headphones recommended.' : 'Headphones recommended.'; $('#mplay').disabled = false;
    $('#mplay').textContent = PROG.unlocked > 1 ? 'Continue (dive ' + Math.min(PROG.unlocked, 5) + ')' : 'Play';
    window.gameState = () => ({ state: G.st, level: G.li + 1, levelName: G.lv.n, light: +G.en.toFixed(1), motes: G.got, need: G.lv.need, timeLeft: +G.tm.toFixed(1), beaconAwake: G.awake, pos: cam.p.map(v => +v.toFixed(1)), speed: SPEED });
    window.__ready = 1; if (Q.has('debug')) window.__dbg = { G, cam }; G.dbg = [0, 0, 0, 0, 0, 0];
  },
  frame(dt, c) {
    const sdt = dt * SPEED;
    G.wt += sdt;
    if (G.st === 'play') { let left = sdt; while (left > 0 && G.st === 'play') { const h = Math.min(left, 1 / 30); G.t += h; sim(h); left -= h; } if (G.st === 'play') updHud(false); }
    else if (G.st === 'menu' || G.st === 'load') { menuAng += sdt * .03; cam.p[0] = -9 + Math.cos(menuAng) * 30; cam.p[2] = 31 + Math.sin(menuAng) * 30; cam.p[1] = -30; cam.yaw = Math.atan2(-9 - cam.p[0], 31 - cam.p[2]); cam.pitch = .12; }
    if (G.msgT > 0) { G.msgT -= dt * (G.st === 'play' ? SPEED : 1); if (G.msgT <= 0) $('#msg').style.opacity = 0; }
    c.p[0] = cam.p[0]; c.p[1] = cam.p[1]; c.p[2] = cam.p[2]; c.yaw = cam.yaw; c.pitch = cam.pitch;
    musicTick(dt);
    fillEnt(); A.dev.queue.writeBuffer(entB, 0, ENT);
    return G.wt;
  },
  uni(UF) { UFR = UF; const dk = G.st === 'menu' ? 0 : G.lv.dark; UF[74] = (1 - dk * .45) * (G.hurtT > 0 ? 1 - G.hurtT * .3 : 1); },
  draw(r) { if (!P) return; r.setBindGroup(1, gE); r.setPipeline(P.je); r.draw((JR_JA_JT_JS), MAXJ); r.setPipeline(P.mo); r.draw(6, 72 + NWK); r.setPipeline(P.be); r.draw(40 * 8 * 6); r.setPipeline(P.so); r.draw(32 * 16 * 6); }
};
const JR_JA_JT_JS = (8 * 14 + 7 * 6) * 6;
scr('#menu');
})();
