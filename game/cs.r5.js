// COMETSHOAL: streak a manta around a night valley, sweep glowfish into a blazing tail, cash it in at the whale's rings.
// Game layer over the shared WebGPU reef renderer (index.src.html). Each dive regenerates its own looping valley.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem('cs_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cs_' + k, JSON.stringify(v)); } catch (e) {} } };
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), SPEED = Math.max(.25, Math.min(16, +(Q.get('speed') || 1)));
const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch');
const ST = Object.assign({ q: TOUCH ? 0 : 2, music: .7, sfx: .8, sens: 1, inv: 0, gs: 1, ft: 0, free: 0 }, LS.get('set', {}));
const QP = [{ lod: 2, dens: 1.55, scale: .6, parts: 12000 }, { lod: 1.5, dens: 1.2, scale: .8, parts: 20000 }, { lod: 1, dens: 1, scale: 1, parts: 30000 }];
window.__QUAL = QP[ST.q] || QP[0];
const PROG = Object.assign({ best: [0, 0, 0, 0, 0], pearls: [0, 0, 0, 0, 0], tut: 0 }, LS.get('prog', {})); PROG.unlocked = 5;  // every dive is open from the start
const nextDive = () => { const i = PROG.pearls.findIndex(p => p === 0); return i < 0 ? 0 : i; };
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ------------------------------------------------------------------ dives
const DIVES = [
  { n: 'Kelp Loop', tag: 'Dusk', mark: 'fluke', T0: 0, terr: [-42, -6, 1], sun: [1, .75], R: 150, a: [.10, .4, .06, 1.9, .03, .7], W: [22, 4], ph: 0, light: [1, .62], strings: 9, pillars: 8, gates: 0, jel: 0, isles: 0, ship: 0, whale: 0, gold: 0, T: [1200, 3000, 5200],
    intro: 'Swim into glowfish to grow your tail. Every fish makes you faster. Fly through a ring to cash the tail in: the longer the tail, the bigger the payout.' },
  { n: 'Arch Canyon', tag: 'Gold rings', mark: 'arch', T0: 1.9, terr: [-52, -3, 1.4], sun: [1, .7], R: 166, a: [.12, 1.1, .07, .3, .035, 2.2], W: [17, 4], ph: 1.3, light: [.95, .6], strings: 10, pillars: 5, gates: 4, jel: 0, isles: 0, ship: 0, whale: 0, gold: 4, T: [2200, 5000, 8000],
    intro: 'Gold rings pay double, but they hang inside narrow stone gates. Use FLARE to slow down and turn tight enough to thread them.' },
  { n: 'Gloom Meadow', tag: 'Jellies', mark: 'temple', T0: 3.7, terr: [-37, -11, .3], sun: [.8, .5], R: 146, a: [.09, 2.6, .08, 1.2, .04, .2], W: [27, 3], ph: 2.1, light: [.9, .55], strings: 10, pillars: 4, gates: 2, jel: 14, isles: 0, ship: 0, whale: 0, gold: 2, T: [2800, 6000, 9500],
    intro: 'Gloom jellies drift across the valley. If one touches your tail, the tail is cut there. Small cash-ins will not be enough here: carry long tails past the danger.' },
  { n: 'The Sunken Ship', tag: 'Shortcut', mark: 'ship', T0: 5.2, terr: [-47, -6, 1], sun: [.75, .45], R: 160, a: [.11, .8, .05, 2.7, .04, 1.4], W: [24, 4], ph: .6, light: [.85, .52], strings: 11, pillars: 5, gates: 2, jel: 6, isles: 0, ship: 1, whale: 0, gold: 3, T: [3200, 7000, 11000],
    intro: 'A wreck splits the valley. The narrow channel beside it is faster and hides a gold ring; the open side is safe.' },
  { n: 'Night of the Isles', tag: 'The whale', mark: 'ribs', T0: .9, terr: [-44, -5, 1], sun: [.12, .08], R: 156, a: [.12, 2.0, .07, .9, .03, 2.9], W: [23, 5], ph: 1.9, light: [.85, .7], strings: 11, pillars: 3, gates: 2, jel: 8, isles: 9, ship: 0, whale: 1, gold: 2, T: [3800, 8200, 13000],
    intro: 'The whale swims the loop against you with a ×3 ring on its back. Meet it head-on with your longest tail.' }
];
const DIVE_T = 270;
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
// mirror of the WGSL loop curve (lpR/lane in the renderer)
let D = DIVES[0];
function lpR(th, o) { const a = D.a, R = D.R; o[0] = R * (1 + a[0] * Math.sin(2 * th + a[1]) + a[2] * Math.sin(3 * th + a[3]) + a[4] * Math.sin(5 * th + a[5]));
  o[1] = R * (2 * a[0] * Math.cos(2 * th + a[1]) + 3 * a[2] * Math.cos(3 * th + a[3]) + 5 * a[4] * Math.cos(5 * th + a[5])); return o; }
const LR = [0, 0], LN = [0, 0, 0];
function lane(x, z, o) { const th = Math.atan2(z, x); lpR(th, LR); const w = (Math.hypot(x, z) - LR[0]) / Math.sqrt(1 + LR[1] * LR[1] / (LR[0] * LR[0]));
  o[0] = w; o[1] = D.W[0] + D.W[1] * Math.sin(4 * th + 1.3); o[2] = th; return o; }
const floorAt = th => { lpR(th, LR); const x = LR[0] * Math.cos(th), z = LR[0] * Math.sin(th); return D.terr[0] + 5 * Math.sin(Math.round(D.R * .012) * th + D.ph) + 2 * Math.sin(Math.round(D.R * .031) * th) + 3 * Math.sin(x * .05) * Math.sin(z * .043); };
const ledgeAt = th => { const fl = floorAt(th); return fl + (D.terr[1] - fl) * .48 + 5 * Math.sin(Math.round(D.R * .043) * th + 1); };
// frame on the centre line at angle th: position, tangent (direction of travel = increasing th), outward normal
function frameAt(th, o) { lpR(th, LR); const r = LR[0], dr = LR[1], c = Math.cos(th), s = Math.sin(th);
  let tx = dr * c - r * s, tz = dr * s + r * c; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
  o.x = r * c; o.z = r * s; o.tx = tx; o.tz = tz; o.nx = tz; o.nz = -tx; o.fl = floorAt(th); o.W = D.W[0] + D.W[1] * Math.sin(4 * th + 1.3); o.r = r; return o; }
const FR = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, fl: 0, W: 0, r: 0 };
const dTh = (dist, th) => dist / lpR(th, LR)[0];

// world content of the current dive
const MAXW = 320, MAXT = 140, MAXL = 200, NR = 10, MAXJ = 24, MAXP = 40;
const WF = new Float32Array(MAXW * 4), WS = new Float32Array(MAXW);  // wild fish: home xyz + phase, state (>0 = respawn timer)
let nW = 0;
const RINGS = []; const PRM = []; const JEL = []; let SHIPB = null, MARK = null; const CAVES = [];
function prim(kind, x, y, z, b0, b1, b2, yaw) { PRM.push({ k: kind, x, y, z, b0, b1, b2, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }); }
function addFish(x, y, z) { if (nW >= MAXW) return; WF[nW * 4] = x; WF[nW * 4 + 1] = y; WF[nW * 4 + 2] = z; WF[nW * 4 + 3] = rnd() * TAU; WS[nW] = 0; nW++; }
function buildDive(di) {
  D = DIVES[di]; rs = 4099 + di * 7919; nW = 0; RINGS.length = 0; PRM.length = 0; JEL.length = 0; SHIPB = null; CAVES.length = 0;
  const used = [];  // angular slots taken by set pieces
  const free = (th, w) => used.every(u => Math.abs(((th - u + Math.PI) % TAU + TAU) % TAU - Math.PI) > w);
  // rings on the main line
  const T0 = D.T0; for (let i = 0; i < 3; i++) { const th = T0 + .8 + i * TAU / 3; frameAt(th, FR); RINGS.push({ th, x: FR.x, y: FR.fl + [7, 22, 14][i], z: FR.z, nx: FR.tx, ny: 0, nz: FR.tz, rad: 3.6, m: 1 }); used.push(th); }
  // the dive's landmark
  MARK = null;
  if (D.mark === 'fluke') { const th = T0 + .35 + TAU / 3 * 2 + .5; frameAt(th, FR); MARK = { th, x: FR.x + FR.nx * FR.W * .1, z: FR.z + FR.nz * FR.W * .1, y: FR.fl - .5, yaw: Math.atan2(FR.tx, FR.tz) + 1.57 }; used.push(th); }
  if (D.mark === 'arch') { const th = T0 + .35 + TAU / 3; frameAt(th, FR); const R0 = FR.W * .85; prim(4, FR.x, FR.fl + R0 * .3, FR.z, R0, 4.5, 0, Math.atan2(FR.tx, FR.tz)); RINGS[1].y = FR.fl + R0 * .3 + 4; }
  if (D.mark === 'temple') { const th = T0 + 2.25; used.push(th); for (let k = 0; k < 5; k++) { const t2 = th + dTh(k * 8 - 16, th); frameAt(t2, FR); const ang = Math.atan2(FR.tx, FR.tz), w = FR.W * .42, hh = [14, 15, 9, 15, 11][k];
      for (const sd of [-1, 1]) { const h2 = sd > 0 && k === 2 ? 5 : hh; prim(6, FR.x + FR.nx * w * sd, FR.fl - .5, FR.z + FR.nz * w * sd, h2, 1.2, 0, 0); }
      if (k !== 2 && k !== 4) prim(3, FR.x, FR.fl - .5 + hh + .9, FR.z, w + 1.8, .55, 1.1, Math.atan2(-FR.nz, FR.nx)); }
    for (let k = -10; k <= 10; k++) { const t2 = th + dTh(k * 2.1, th); frameAt(t2, FR); addFish(FR.x, FR.fl + 6 + Math.sin(k * .5) * 2, FR.z); } }
  if (D.mark === 'ribs') { const th = T0 + .35 + TAU / 3 * 2 - .45; used.push(th); for (let k = 0; k < 7; k++) { const t2 = th + dTh(k * 6.5 - 20, th); frameAt(t2, FR); const R0 = FR.W * (.8 - Math.abs(k - 2.5) * .06);
      prim(4, FR.x, FR.fl + R0 * .35, FR.z, R0, 1.1, 0, Math.atan2(FR.tx, FR.tz)); }
    for (let k = -14; k <= 14; k++) { const t2 = th + dTh(k * 2.2 - 0, th); frameAt(t2, FR); addFish(FR.x + FR.nx * Math.sin(k * .4) * 5, FR.fl + 9 + Math.cos(k * .4) * 4, FR.z + FR.nz * Math.sin(k * .4) * 5); } }
  // a cave through the island wall: a dark parallel route with a fish string and a gold ring inside
  { const th0 = T0 + [1.75, 4.6, .95, 5.5, 2.75][di]; const pts = []; [[0, .3, 9], [30, 1, 11], [62, 1, 9], [92, .3, 8]].forEach(([dd, k, hy]) => { const th = th0 + dTh(dd, th0); frameAt(th, FR); const w = k < 1 ? -FR.W * .3 : -(FR.W + 20);
      pts.push([FR.x + FR.nx * w, FR.fl + hy, FR.z + FR.nz * w, 6.2]); used.push(th); });
    CAVES.push(pts); { const a = pts[0]; frameAt(th0, FR); for (let k = 1; k <= 6; k++) addFish(a[0] + FR.nx * k * 2.4, a[1] - 1, a[2] + FR.nz * k * 2.4); }
    for (let j = 0; j < 3; j++) { const a = pts[j], b = pts[j + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); for (let d = 4; d < L - 2; d += 2.4) { const u = d / L; addFish(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 1.5, a[2] + (b[2] - a[2]) * u); } }
    const a = pts[1], b = pts[2], L = Math.hypot(b[0] - a[0], b[2] - a[2]); RINGS.push({ th: th0, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, nx: (b[0] - a[0]) / L, ny: 0, nz: (b[2] - a[2]) / L, rad: 2.6, m: 2, via: pts[0] }); }
  // stone gates with gold rings in their eye
  for (let i = 0; i < D.gates; i++) { const th = T0 + 1.2 + i * TAU / Math.max(1, D.gates) + .35 * (i & 1); frameAt(th, FR);
    const off = (i & 1 ? 1 : -1) * FR.W * .45, x = FR.x + FR.nx * off, z = FR.z + FR.nz * off, y = FR.fl + [6.5, 20, 12, 26][i % 4];
    prim(4, x, y, z, 5.2, 1.5, 0, Math.atan2(FR.tx, FR.tz)); if (i < D.gold) RINGS.push({ th, x, y, z, nx: FR.tx, ny: 0, nz: FR.tz, rad: 2.3, m: 2 }); used.push(th);
    // a fish string through the gate
    for (let k = -6; k <= 6; k++) { const t2 = th + dTh(k * 2.4, th); frameAt(t2, FR); const o2 = off * (1 - Math.abs(k) / 9); addFish(FR.x + FR.nx * o2, y + (FR.fl - floorAt(th)) - Math.abs(k) * .15, FR.z + FR.nz * o2); }
  }
  // the wreck: a narrow channel beside it with a gold ring
  if (D.ship) { const th = T0 + 3.9; frameAt(th, FR); const off = FR.W * .35; const x = FR.x + FR.nx * off, z = FR.z + FR.nz * off;
    SHIPB = { x, z, y: FR.fl + 4.5, yaw: Math.atan2(FR.tx, FR.tz), th };
    const ch = FR.W * .72; RINGS.push({ th: th + .02, x: FR.x + FR.nx * ch, y: FR.fl + 5, z: FR.z + FR.nz * ch, nx: FR.tx, ny: 0, nz: FR.tz, rad: 2.3, m: 2 }); used.push(th);
    for (let k = -8; k <= 8; k++) { const t2 = th + dTh(k * 2.3, th); frameAt(t2, FR); addFish(FR.x + FR.nx * ch, FR.fl + 5, FR.z + FR.nz * ch); }
  }
  // rock pillars
  for (let i = 0, tries = 0; i < D.pillars && tries < 200; tries++) { const th = rnd() * TAU; if (!free(th, .12)) continue; frameAt(th, FR);
    const off = (rnd() * 2 - 1) * FR.W * .5; const ph5 = rr(8, 30); prim(5, FR.x + FR.nx * off, 0, FR.z + FR.nz * off, FR.fl + rr(30, 40), rr(1.4, 2.4), 0, 0); used.push(th); i++;
    // a string arcing around the pillar: greedy lines pass close
    const side = off > 0 ? -1 : 1; for (let k = -5; k <= 5; k++) { const t2 = th + dTh(k * 2.2, th); frameAt(t2, FR); const o2 = off + side * (3.6 + .02 * k * k); addFish(FR.x + FR.nx * o2, FR.fl + ph5 + k * 1.1, FR.z + FR.nz * o2); } }
  // floating isles
  for (let i = 0, tries = 0; i < D.isles && tries < 200; tries++) { const th = rnd() * TAU; if (!free(th, .1)) continue; frameAt(th, FR);
    const off = (rnd() * 2 - 1) * FR.W * .5; const iy = FR.fl + rr(14, 28); prim(2, FR.x + FR.nx * off, iy, FR.z + FR.nz * off, rr(4, 6.5), rr(2.2, 3), rr(4, 6.5), rnd() * 3); used.push(th); i++;
    for (let k = -4; k <= 4; k++) { const t2 = th + dTh(k * 2.3, th); frameAt(t2, FR); addFish(FR.x + FR.nx * off, iy - 8.5, FR.z + FR.nz * off); } }
  // free fish strings on open water
  for (let i = 0, tries = 0; i < D.strings && tries < 300; tries++) { const th = rnd() * TAU; if (!free(th, .07)) continue; used.push(th); i++;
    const n = 9 + (rnd() * 6 | 0), pat = rnd(), A = rr(.2, .6), lift = rr(3, 32);
    for (let k = 0; k < n; k++) { const t2 = th + dTh(k * 2.3, th); frameAt(t2, FR); const u = k / (n - 1);
      const off = pat < .4 ? Math.sin(u * Math.PI * 1.6) * FR.W * A : pat < .7 ? (u * 2 - 1) * FR.W * A : (rnd() < 2 ? 1 : 0) * FR.W * A * Math.cos(u * 3);
      addFish(FR.x + FR.nx * off, Math.min(-9, FR.fl + lift + Math.sin(u * Math.PI) * (pat > .7 ? 8 : 2) * (lift > 18 ? -1 : 1)), FR.z + FR.nz * off); } }
  if (D.whale) RINGS.push({ th: 0, x: 0, y: -20, z: 0, nx: 1, ny: 0, nz: 0, rad: 3.2, m: 3 });
  // keep every open-water fish inside the flyable lane (cave fish are reached through the cave)
  for (let i = 0; i < nW; i++) { const o = i * 4; if (caveDist(WF[o], WF[o + 1], WF[o + 2]) < 1) continue; lane(WF[o], WF[o + 2], LN); const lim = LN[1] - 5; if (Math.abs(LN[0]) > lim) { const k = (Math.abs(LN[0]) - lim) * Math.sign(LN[0]), r = Math.hypot(WF[o], WF[o + 2]); WF[o] -= WF[o] / r * k; WF[o + 2] -= WF[o + 2] / r * k; } }
  // gloom jellies drifting across the valley
  for (let i = 0, tries = 0; i < D.jel && tries < 300; tries++) { const th = rnd() * TAU; frameAt(th, FR);
    JEL.push({ th, ph: rnd() * TAU, w: rr(.18, .32), h: rr(3, 30), x: 0, y: 0, z: 0, r: 1.5 }); i++; }
}
function buildGMAP(di) {
  buildDive(di); const g = { reg: [[0, 0, D.R, D.ph], [D.terr[0], D.terr[1], D.terr[2], 0]], gul: [[D.a[0], D.a[1], D.a[2], D.a[3]], [D.a[4], D.a[5], D.W[0], D.W[1]]], prm: [],
    ship: SHIPB ? { p: [SHIPB.x, SHIPB.y, SHIPB.z], yaw: SHIPB.yaw } : { p: [0, -300, 0], yaw: 0 }, sculpt: { p: [0, -300, 0], yaw: 0 } };
  if (MARK && D.mark === 'fluke') g.sculpt = { p: [MARK.x, MARK.y, MARK.z], yaw: MARK.yaw }; else { frameAt(.0, FR); g.sculpt = { p: [FR.x - FR.nx * (FR.W + 26), -7.5, FR.z - FR.nz * (FR.W + 26)], yaw: Math.atan2(FR.tx, FR.tz) + 1.2 }; }
  for (const p of PRM) g.prm.push(p.x, p.y, p.z, p.k, p.b0, p.b1, p.b2, p.yaw);
  for (const c of CAVES) for (const q of c) g.gul.push(q);
  return g;
}
let worldDive = nextDive();
window.__GAMEMAP = buildGMAP(worldDive);

// ------------------------------------------------------------------ UI
const ui = document.createElement('div'); ui.id = 'ui';
ui.innerHTML = `
<div id=hud class=hide>
 <div id=sc><b id=scv>0</b><div id=mtr><i id=mfill></i><s style="left:var(--p1)"></s><s style="left:var(--p2)"></s><s style="left:100%"></s></div><small id=mtx></small><b id=stk></b></div>
 <div id=sun><svg viewBox="0 0 120 40" width=120 height=40><path d="M8 38 A52 52 0 0 1 112 38" fill=none stroke="#ffffff30" stroke-width=2 /><circle id=sund r=5 cx=8 cy=38 fill="#ffd27a"/></svg><small id=tmr>4:30</small></div>
 <div id=hr><button id=bp aria-label=Pause>❚❚</button></div>
 <div id=tail><b id=tln>0</b><span> fish</span><small id=tsp>8 m/s</small></div>
 <div id=ret></div><div id=wrn>!</div><div id=nxr><i>➤</i><small></small></div><div id=lbls></div><div id=pops></div>
 <div id=hint></div><div id=flash></div>
 <div id=tc class=${TOUCH ? '' : 'hide'}><div id=joy class=hide><i id=knob></i></div><button id=bflare>FLARE</button></div>
</div>
<div id=menu class=scr>
 <h1>COMETSHOAL</h1><h2>a manta, a shoal of light, a setting sun</h2>
 <p id=ld>Shaping the valley…</p>
 <div class=col id=mm><button id=mplay disabled>Play</button><button id=mlev>Dives</button><button id=mhow>How to play</button><button id=mset>Settings</button></div>
</div>
<div id=levels class="scr hide"><h2>Choose a dive</h2><div id=lvl></div><button class=back>Back</button></div>
<div id=how class="scr hide"><h2>How to play</h2><div class=txt>
<ol class=steps>
<li><b>GATHER</b> Your manta swims forward by itself and follows the valley round its loop; you choose its line: left, right, up or down (the white reticle). Swim into glowing gold fish and they join your tail. <b>Every fish makes you faster</b>, and the faster you go, the slower you can change lines.</li>
<li><b>CASH IN</b> Fly through a ring to cash your tail in. A tail of <i>n</i> fish pays 1+2+…+<i>n</i>: 10 fish pay 55, 20 pay 210, 40 pay 820. Gold rings pay double. After a cash-in you are slow again.</li>
<li><b>DON'T GET CUT</b> Rock pillars, stone gates, ruins, floating isles and jellies <b>cut</b> the tail where they touch it (in free flight, so does crossing your own tail). The cut fish scatter: grab them back within a few seconds.</li>
</ol>
<p><b>Clean streak:</b> each cash-in without a cut since the last one raises your multiplier (×1.5, ×2 … up to ×3). <b>Graze:</b> skim close past rock or a jelly without touching it to win a free fish.</p>
<p>Hold <b>FLARE</b> to slow down and change lines quickly. A lantern marks each cave mouth: fly into it for a hidden gold ring. The valley walls and floor are soft: you just glide along them.</p>
<p><b>Win:</b> fill the song meter to the first pearl before the sun sets (4:30). More pearls for more points.</p>
<p class=small>${TOUCH ? '<b>Touch:</b> drag on the right half to move the reticle (your line), or use the stick that appears when you touch the left half. FLARE button to slow down and steer sharply.' : '<b>Mouse:</b> click the game to capture the mouse, then move it to place the reticle (your line). Hold the right button to flare.<br><b>Keys:</b> A/D or ←/→ left/right, W/S or ↑/↓ up/down, hold Space or Shift to flare. R restarts the dive, Esc/P pauses. Settings has a free-flight mode.'}</p></div><button class=back>Back</button></div>
<div id=sets class="scr hide"><h2>Settings</h2><div class=txt>
<label>Graphics <select id=sq><option value=0>Low (phones)</option><option value=1>Medium</option><option value=2>High</option></select></label>
<label>Music <input id=smu type=range min=0 max=1 step=.05></label>
<label>Effects <input id=ssf type=range min=0 max=1 step=.05></label>
<label>Aim sensitivity <input id=sse type=range min=.4 max=2 step=.1></label>
<label>Invert climb (down = climb) <input id=sin type=checkbox></label>
<label>Steering <select id=sfr><option value=0>Guided: follow the valley (recommended)</option><option value=1>Free flight</option></select></label>
<label>Flare button <select id=sft><option value=0>Hold</option><option value=1>Toggle (press once)</option></select></label>
<label>Game speed <select id=sgs><option value=1>100%</option><option value=.75>75%</option><option value=.5>50% (relaxed)</option><option value=.25>25% (slow motion)</option></select></label>
<small id=sqn></small></div><button class=back>Back</button></div>
<div id=card class="scr hide"><h2 id=ct></h2><div id=cs></div><div id=cst></div><div class=col id=cb></div></div>
<div id=load class="scr hide"><h2 id=ldt>Shaping the valley…</h2></div>`;
document.body.appendChild(ui);
const css = document.createElement('style');
css.textContent = `#ui{position:fixed;inset:0;font:15px/1.4 system-ui,sans-serif;color:#dff;user-select:none;-webkit-user-select:none;touch-action:none}
#ui button{font:inherit;color:#eff;background:#0a3a4ccc;border:1px solid #7ee8ff66;border-radius:22px;padding:10px 22px;margin:5px;min-width:170px;cursor:pointer;backdrop-filter:blur(6px)}
#ui button:hover:not(:disabled){background:#12607acc}#ui button:disabled{opacity:.45}
.scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;background:radial-gradient(#0000,#001018b8);text-align:center;padding:16px;box-sizing:border-box;overflow:auto}
#ui .scr>:first-child{margin-top:auto}#ui .scr>:last-child{margin-bottom:auto}
.hide{display:none!important}.col{display:flex;flex-direction:column;align-items:center}
h1{font:300 clamp(30px,8vw,70px)/1 Georgia,serif;letter-spacing:.16em;margin:0;color:#ffe9b8;text-shadow:0 0 24px #fc6}h2{font:300 clamp(16px,3.2vw,24px) Georgia,serif;letter-spacing:.08em;margin:8px 0 16px;color:#bfe}
.txt{max-width:600px;text-align:left;background:#00202ccc;border-radius:14px;padding:6px 18px}.txt label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0;min-width:min(420px,80vw)}
#ui select{font:inherit;color:#eff;background:#0a3a4c;border:1px solid #7ee8ff66;border-radius:10px;padding:6px 8px;width:55%}#ui input[type=range]{width:55%;accent-color:#6ef0ff}#ui input[type=checkbox]{width:22px;height:22px;accent-color:#6ef0ff}
.steps{padding-left:0;list-style:none;counter-reset:s;margin:8px 0}.steps li{counter-increment:s;margin:10px 0;padding-left:34px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;top:0;width:24px;height:24px;border-radius:50%;background:#b0802a;text-align:center;font-weight:700;line-height:24px;color:#fff}.steps b:first-child{display:block;letter-spacing:.15em;color:#ffd98a;font-size:13px}.small{font-size:13px;opacity:.9}
#lvl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;max-width:860px;width:100%}#lvl button{min-width:0;border-radius:14px;padding:14px}
#hud>div,#hud>button{position:absolute}#hud div{position:absolute}
#sc{left:12px;top:10px;text-shadow:0 0 6px #000}#scv{font:600 28px/1 system-ui;color:#fff;font-variant-numeric:tabular-nums}#mtr{position:relative!important;width:min(40vw,240px);height:9px;margin-top:6px;border-radius:5px;background:#0009;border:1px solid #fff4;overflow:visible}#mfill{display:block;height:100%;width:0;border-radius:5px;background:linear-gradient(90deg,#5cf,#ffe28a)}#mtr s{position:absolute;top:-4px;width:3px;height:17px;margin-left:-2px;background:#ffe9b8;border-radius:2px;box-shadow:0 0 6px #fc6}#mtx{display:block;font-size:12px;opacity:.85}#stk{display:block;font:700 15px system-ui;color:#9ff}
#sun{left:50%;top:6px;transform:translateX(-50%);text-align:center}#sun small{display:block;margin-top:-6px;font-variant-numeric:tabular-nums;text-shadow:0 0 6px #000}
#hr{z-index:2;right:10px;top:8px}#hr button{min-width:0;padding:6px 12px}
#tail{left:14px;bottom:14px;text-align:left;text-shadow:0 0 8px #000,0 0 2px #000}#tln{font:700 30px/1 system-ui;color:#ffe9a0}#tail small{display:block;opacity:.8;font-variant-numeric:tabular-nums}
#nxr{left:0;top:0;pointer-events:none;display:none;text-align:center;color:#ffe9a0;text-shadow:0 0 6px #000;font:700 13px system-ui}#nxr i{display:block;font-style:normal;font-size:26px;line-height:1}
#wrn{left:0;top:0;margin:-16px 0 0 -9px;font:900 30px system-ui;color:#ff4a5a;text-shadow:0 0 10px #000,0 0 14px #f00;display:none;pointer-events:none}#ret.bad{border-color:#ff5060;box-shadow:0 0 12px #f33}
#ret{left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border:2px solid #fffc;border-radius:50%;box-shadow:0 0 8px #8ff;pointer-events:none;display:none}#ret:after{content:'';position:absolute;left:10px;top:10px;width:3px;height:3px;border-radius:50%;background:#fff}
#pops{inset:0;pointer-events:none}
#lbls i{position:absolute;left:0;top:0;font:700 17px system-ui;font-style:normal;color:#fff;text-shadow:0 0 8px #000,0 0 3px #000;white-space:nowrap;display:none;pointer-events:none}
#pops i{position:absolute;left:50%;top:40%;font:800 30px system-ui;font-style:normal;color:#ffe28a;text-shadow:0 0 14px #f90,0 0 3px #000;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,0)}
#hint{left:50%;bottom:70px;transform:translateX(-50%);font:400 clamp(15px,2.6vw,19px) Georgia,serif;text-align:center;color:#fff;text-shadow:0 0 10px #000,0 0 3px #000;width:min(86vw,640px);opacity:0;transition:opacity .4s;background:#00202ca0;border-radius:12px;padding:6px 12px}
#flash{inset:0;background:radial-gradient(#0000 45%,#c040ff70);opacity:0;pointer-events:none}
#tc{inset:0}#joy{width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid #9ef5;background:#0a304044;left:0;top:0;pointer-events:none}#knob{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:#9effffaa}
#bflare{position:absolute!important;right:5vw;bottom:9vh;min-width:0!important;width:96px;height:96px;border-radius:50%!important;padding:0!important;font-weight:700!important;letter-spacing:.08em}#bflare.on{background:#2a9ab8ee!important;transform:scale(.94)}#bflare.pulse{animation:pu 1s infinite}@keyframes pu{50%{box-shadow:0 0 26px #8ff}}
#hud.dim #sc,#hud.dim #sun,#hud.dim #hr,#hud.dim #tail,#hud.dim #lbls,#hud.dim #tc,#hud.dim #hint{display:none!important}
#card #cs{max-width:600px}#cst{font-size:34px;letter-spacing:8px;color:#ffe680;text-shadow:0 0 12px #fd5}
@media (max-height:430px){h1{font-size:30px}h2{margin:4px 0 8px;font-size:16px}#ui button{padding:7px 16px;margin:3px}#ui .scr{padding:8px}#scv{font-size:22px}#tln{font-size:24px}#hint{bottom:56px;font-size:14px}}`;
document.head.appendChild(css);

// ------------------------------------------------------------------ audio (all synthesized)
const AU = { ctx: null, mus: null, sfx: null, on: false, t: 0, step: 0, chord: 0, voices: null, f: null };
const hz = n => 146.83 * Math.pow(2, n / 12), PENT = [0, 2, 4, 7, 9];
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
  const c = AU.ctx, f = AU.f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = .8;
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .05; lg.gain.value = 200; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.07, c.currentTime, 4); f.connect(g); g.connect(AU.mus);
  AU.voices = [];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) { const o = c.createOscillator(); o.type = k ? 'triangle' : 'sawtooth'; o.detune.value = (k ? 7 : -7) + i * 1.3;
    const vg = c.createGain(); vg.gain.value = k ? .09 : .035; o.connect(vg); vg.connect(f); o.start(); AU.voices.push(o); }
  const sub = c.createOscillator(); sub.frequency.value = hz(-12); const sg = c.createGain(); sg.gain.value = .12; sub.connect(sg); sg.connect(g); sub.start();
  setChord(0);
}
function setChord(i) { const c = AU.ctx, ch = CHORDS[i % 4]; for (let v = 0; v < AU.voices.length; v++) AU.voices[v].frequency.setTargetAtTime(hz(ch[v >> 1]) * (v & 1 ? 2 : 1), c.currentTime, 1.6); }
function bell(n, when, vol, dur, oct) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime + (when || 0), f = hz(n) * (oct || 2), g = c.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  for (let i = 0; i < 3; i++) { const o = c.createOscillator(); o.frequency.value = f * [1, 2.01, 3.98][i]; const og = c.createGain(); og.gain.value = [1, .3, .1][i]; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .05); }
  g.connect(AU.sfx);
}
function noise(dur, ff, vol, q) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, b = c.createBuffer(1, Math.max(1, c.sampleRate * dur | 0), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = q ? 'bandpass' : 'lowpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(ff, t); f.frequency.exponentialRampToValueAtTime(ff * .3, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t);
}
function tone(f0, f1, dur, vol, type) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + .05);
}
let lastJoin = 0;
const SFX = {
  click() { tone(880, 660, .08, .12, 'triangle'); },
  join(n) { const now = AU.ctx ? AU.ctx.currentTime : 0; if (now - lastJoin < .045) return; lastJoin = now; const i = Math.min(n, 14); bell(PENT[i % 5] + 12 * Math.floor(i / 5) - 5, 0, .09, .8); },
  cut(k) { noise(.3, 4000, .45, 3); tone(900, 180, .25, .18, 'triangle'); },
  ram() { tone(90, 45, .45, .5, 'triangle'); noise(.35, 600, .4); },
  cash(n, m) { const k = Math.min(12, 3 + (n / 4 | 0)); for (let i = 0; i < k; i++) bell(PENT[i % 5] + 12 * Math.floor(i / 5) - 7 + (m > 1 ? 5 : 0), i * .055, .14, 2.2); tone(110, 220, 1.2, .12); },
  empty() { tone(600, 500, .12, .06, 'triangle'); },
  flare() { noise(.5, 1200, .12, 1.5); },
  whale() { tone(70, 120, 2.4, .25); tone(140, 80, 2.8, .16, 'triangle'); },
  pearl(i) { [0, 4, 7, 12].forEach((n, j) => bell(n + i * 2, j * .09, .2, 3)); },
  warn() { bell(-5, 0, .2, 2.5, 1); },
  win() { [0, 4, 7, 11, 14, 19].forEach((n, i) => bell(n, i * .12, .2, 3.5)); },
  lose() { [12, 9, 7, 4, 0].forEach((n, i) => bell(n - 12, i * .28, .2, 3, 1)); }
};
// generative score: a 4-bar progression with bass, arpeggio, melody and drums that build as your tail grows
const BPM = 96, S16 = 60 / BPM / 4;
const PROGR = [[0, [0, 4, 7, 11, 14]], [-3, [0, 3, 7, 10, 14]], [-7, [0, 4, 7, 11, 14]], [-5, [0, 5, 7, 10, 14]]];
const MS = { next: 0, step: 0, bar: 0, motif: null, nb: null, lay: 0 };
function voice(f, t, dur, vol, type, cut, att) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = .7;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (att || .008)); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(fl); fl.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + dur + .05);
}
function drum(kind, t) {
  const c = AU.ctx;
  if (kind === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .18); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + .32); return; }
  if (!MS.nb) { MS.nb = c.createBuffer(1, c.sampleRate * .5 | 0, c.sampleRate); const d = MS.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = MS.nb; f.type = kind === 1 ? 'bandpass' : 'highpass'; f.frequency.value = kind === 1 ? 1700 : 7000; f.Q.value = kind === 1 ? 1.2 : .7;
  const v = kind === 1 ? .14 : .035, d = kind === 1 ? .16 : .05; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); src.connect(f); f.connect(g); g.connect(AU.mus); src.start(t); src.stop(t + d + .02);
}
function newMotif() { const P = [0, 2, 4, 7, 9, 12, 14, 16]; const m = []; let i = 3 + (Math.random() * 3 | 0); for (let k = 0; k < 16; k++) { if (Math.random() < .42 && k % 4) { m.push(null); continue; } i = clamp(i + [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0], 0, P.length - 1); m.push(P[i]); } return m; }
function musicStep(t) {
  const st = MS.step % 16, bar = MS.bar % 4, [root, ch] = PROGR[bar], L = MS.lay;
  if (st === 0) { if (bar === 0 && (!MS.motif || Math.random() < .5)) MS.motif = newMotif(); const c = AU.ctx; for (let v = 0; v < AU.voices.length; v++) AU.voices[v].frequency.setTargetAtTime(hz(root + ch[v >> 1]) * (v & 1 ? 2 : 1), c.currentTime, .4); }
  // bass
  if (st === 0 || st === 8 || (L >= 1 && (st === 6 || st === 14))) voice(hz(root - 12), t, S16 * (st % 8 ? 1.6 : 3.5), .2, 'triangle', 500);
  // arpeggio
  if (L >= 1 && st % (L >= 2 ? 1 : 2) === 0) { const pat = [0, 1, 2, 3, 4, 3, 2, 1]; voice(hz(root + ch[pat[(st >> (L >= 2 ? 0 : 1)) % 8]] + 12), t, .2, .045, 'square', 1800 + L * 600); }
  // melody: the motif on the 8th grid, bent to the chord on strong beats
  if (st % 2 === 0) { let n = MS.motif && MS.motif[(bar * 4 + (st >> 1)) % 16]; if (n != null) { if (st % 8 === 0) { let best = n, bd = 99; for (const c of ch) for (const o of [0, 12]) { const v = c + o + root - (root > 0 ? 12 : 0), d = Math.abs(v - n); if (d < bd) { bd = d; best = v; } } n = best; } bell(n + (root < -4 ? 12 : 0), t - AU.ctx.currentTime, .085 + .02 * L, 1.6, 2); } }
  // drums
  if (L >= 2) { if (st === 0 || st === 8 || st === 10) drum(0, t); if (st === 4 || st === 12) drum(1, t); if (st % 2 === 0) drum(2, t); }
  else if (L >= 1 && (st === 0 || st === 8)) drum(0, t);
  MS.step++; if (MS.step % 16 === 0) MS.bar++;
}
function musicTick(dt) {
  if (!AU.on) return; const c = AU.ctx, now = c.currentTime;
  MS.lay = G.st !== 'play' ? 0 : G.n >= 18 || G.v > 17 ? 2 : G.n >= 5 ? 1 : 0;
  if (MS.next < now) MS.next = now + .05;
  while (MS.next < now + .25) { musicStep(MS.next); MS.next += S16; }
  if (AU.f) AU.f.frequency.setTargetAtTime(400 + Math.min(G.n, 50) * 30, now, .6);
}

// ------------------------------------------------------------------ state
const G = { st: 'load', di: 0, t: 0, score: 0, n: 0, cuts: 0, cash: 0, biggest: 0, pearls: 0, x: 0, y: -24, z: 0, yaw: 0, vy: 0, v: 8, flare: 0, stun: 0, hurtT: 0,
  idle: 0, cw0: 0, ch0: 0, warn: 0, warnS: 0, wx: 0, wy: 0, wz: 0, cutEv: 0, cutCd: 0, th: 0, w: 0, wv: 0, yv: 0, tw: 0, ty: -30, Wn: 20, fln: -40, cave: null, cu: 0, cw: 0, ch: 0, flapPh: 0, flapA: .8, flareK: 0, streak: 0, graze: 0, grazeCd: 0, grazes: 0, turn: 0, climb: 0, glance: 0, aimY: 0, aimP: 0, aimT: 0, whx: 0, why: -6, whz: 0, whth: 0, warned: 0, dist: 0, lastRing: -1, hints: 0, wt: 0, fdt: .016, regenning: 0 };
let A = null; const cam = { p: [0, -20, 0], yaw: 0, pitch: 0 }, CP = [0, -20, 0];
const K = Object.create(null);
// breadcrumb trail of the head (the tail swims along it)
const CRN = 2048, CRS = .35, CRB = new Float32Array(CRN * 3); let crH = 0, crAcc = 0, crCount = 0;
function crumbReset() { crH = 0; crCount = 1; CRB[0] = G.x; CRB[1] = G.y; CRB[2] = G.z; crAcc = 0; }
function crumbPush(px, py, pz, x, y, z) { // add points every CRS metres along the segment
  let dx = x - px, dy = y - py, dz = z - pz; const L = Math.hypot(dx, dy, dz); if (L < 1e-5) return; dx /= L; dy /= L; dz /= L;
  let d = CRS - crAcc; while (d <= L) { crH = (crH + 1) % CRN; const o = crH * 3; CRB[o] = px + dx * d; CRB[o + 1] = py + dy * d; CRB[o + 2] = pz + dz * d; if (crCount < CRN) crCount++; d += CRS; }
  crAcc = L - (d - CRS);
}
const TP = [0, 0, 0];
function trailAt(dist, o) { let f = (dist - crAcc) / CRS; if (f < 0) { o[0] = G.x; o[1] = G.y; o[2] = G.z; return o; } const mx = crCount - 2; if (f > mx) f = mx; const i = f | 0, u = f - i;
  const a = ((crH - i) % CRN + CRN) % CRN * 3, b = ((crH - i - 1) % CRN + CRN) % CRN * 3; o[0] = CRB[a] + (CRB[b] - CRB[a]) * u; o[1] = CRB[a + 1] + (CRB[b + 1] - CRB[a + 1]) * u; o[2] = CRB[a + 2] + (CRB[b + 2] - CRB[a + 2]) * u; return o; }
// tail fish (current positions), loose fish (scattered, re-catchable), flyers (cashed, heading to the whale)
const TF = new Float32Array(MAXT * 3), LF = new Float32Array(MAXL * 8); let nL = 0;  // LF: x,y,z,vx,vy,vz,age,mode(0 loose,1 flying)
function addLoose(x, y, z, vx, vy, vz, mode) { if (nL >= MAXL) return; const o = nL * 8; LF[o] = x; LF[o + 1] = y; LF[o + 2] = z; LF[o + 3] = vx; LF[o + 4] = vy; LF[o + 5] = vz; LF[o + 6] = 0; LF[o + 7] = mode; nL++; }
function killLoose(i) { nL--; if (i !== nL) LF.copyWithin(i * 8, nL * 8, nL * 8 + 8); }
const sp = () => 10 + Math.min(G.n, 40) * .45;
const fwd = [0, 0, 1];

// ------------------------------------------------------------------ collisions (analytic hard objects; the terrain is soft)
function primDist(p, x, y, z) {
  const lx0 = x - p.x, ly = y - p.y, lz0 = z - p.z;
  if (p.k === 5) { const top = p.b0, cy = clamp(y, -64, top); return Math.hypot(x - p.x, y - cy, z - p.z) - p.b1; }
  const lx = lx0 * p.c - lz0 * p.s, lz = lx0 * p.s + lz0 * p.c;
  if (p.k === 4) return Math.hypot(Math.hypot(lx, ly) - p.b0, lz) - p.b1 - .25;
  if (p.k === 6) { const cy = y - p.y; const e1 = Math.max(Math.hypot(lx, lz) - p.b1, Math.abs(cy - p.b0 * .5) - p.b0 * .5); const qx = Math.abs(lx) - p.b1 * 1.35, qy = Math.abs(cy - p.b0) - .35, qz = Math.abs(lz) - p.b1 * 1.35;
    const e2 = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); return Math.min(e1, e2); }
  if (p.k === 3) { const qx = Math.abs(lx) - p.b0, qy = Math.abs(ly) - p.b1, qz = Math.abs(lz) - p.b2; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .15; }
  if (p.k === 2) { const ey = ly < 0 ? .55 : 1; return (Math.hypot(lx / p.b0, ly * ey / p.b1, lz / p.b2) - 1) * Math.min(p.b0, p.b1, p.b2) - .3; }
  return 99;
}
function caveDist(x, y, z) { let d = 99; for (const c of CAVES) for (let j = 0; j < 3; j++) { const a = c[j], b = c[j + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); const e = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - a[3]; if (e < d) d = e; } return d; }
function hardDist(x, y, z) {
  let d = 99; for (let i = 0; i < PRM.length; i++) { const p = PRM[i]; if (Math.abs(p.x - x) > 30 || Math.abs(p.z - z) > 30) continue; const e = primDist(p, x, y, z); if (e < d) d = e; }
  for (let i = 0; i < JEL.length; i++) { const j = JEL[i]; if (Math.abs(j.x - x) > 6 || Math.abs(j.z - z) > 6) continue; const e = Math.min(Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - clamp(y, j.y - 4, j.y), j.z - z) - .55); if (e < d) d = e; }
  if (D.whale) { // whale body: a capsule along its heading
    const hx = G.wdx, hz = G.wdz, px = x - G.whx, py = y - G.why, pz = z - G.whz, t = clamp(px * hx + pz * hz, -7, 7); const e = Math.hypot(px - hx * t, py, pz - hz * t) - 2.3; if (e < d) d = e; }
  if (SHIPB) { const lx0 = x - SHIPB.x, lz0 = z - SHIPB.z, c = Math.cos(SHIPB.yaw), s = Math.sin(SHIPB.yaw), along = lx0 * s + lz0 * c, side = lx0 * c - lz0 * s;
    const qa = Math.abs(along) - 17, qs = Math.abs(side) - 4.2, qy = Math.abs(y - SHIPB.y - 1) - 4; const e = Math.hypot(Math.max(qa, 0), Math.max(qs, 0), Math.max(qy, 0)) + Math.min(Math.max(qa, qs, qy), 0); if (e < d) d = e; }
  return d;
}
function sdf(x, y, z) { // soft terrain (2 m grid from the renderer)
  const S = A.SDG; if (!S) return 99;
  let gx = (x + 288) / 2, gy = (y + 64) / 2, gz = (z + 288) / 2; gx = clamp(gx, 0, 287.999); gy = clamp(gy, 0, 31.999); gz = clamp(gz, 0, 287.999);
  const ix = gx | 0, iy = gy | 0, iz = gz | 0, fx = gx - ix, fy = gy - iy, fz = gz - iz, i = ix + 289 * (iy + 33 * iz), sz = 289 * 33;
  const a = S[i] * (1 - fx) + S[i + 1] * fx, b = S[i + 289] * (1 - fx) + S[i + 290] * fx, c = S[i + sz] * (1 - fx) + S[i + sz + 1] * fx, d = S[i + sz + 289] * (1 - fx) + S[i + sz + 290] * fx;
  return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
}

// ------------------------------------------------------------------ flow
async function startDive(i) {
  G.di = i; if (worldDive !== i) { G.st = 'loading'; scr('#load'); $('#ldt').textContent = 'Shaping ' + DIVES[i].n + '…'; G.regenning = 1;
    const g = buildGMAP(i); const r = await A.regen(g); A.hS = r.hS; A.SDG = r.SDG; worldDive = i; G.regenning = 0; } else buildDive(i);
  D = DIVES[i];
  G.th = D.T0 - dTh(30, D.T0); frameAt(G.th, FR); G.w = 0; G.tw = 0; G.wv = 0; G.yv = 0; G.cave = null; G.Wn = FR.W; G.fln = FR.fl; G.x = FR.x; G.z = FR.z; G.y = FR.fl + 8; G.yaw = Math.atan2(FR.tx, FR.tz); G.vy = 0; G.ty = G.y;
  G.n = 0; G.cutEv = 0; G.cutCd = 0; G.warn = 0; G.streak = 0; G.graze = 99; G.grazeCd = 0; G.grazes = 0; G.score = 0; G.cuts = 0; G.cash = 0; G.biggest = 0; G.pearls = 0; G.t = 0; G.v = 8; G.flare = 0; G.stun = 0; G.hurtT = 0; G.warned = 0; G.dist = 0; nL = 0; G.whth = D.T0 + Math.PI;
  for (let k = 0; k < nW; k++) WS[k] = 0;
  crumbReset(); for (let k = 0; k < MAXT; k++) { TF[k * 3] = G.x; TF[k * 3 + 1] = G.y; TF[k * 3 + 2] = G.z; }
  CP[0] = G.x - Math.sin(G.yaw) * 9; CP[1] = G.y + 3; CP[2] = G.z - Math.cos(G.yaw) * 9;
  hudShow(true); updHud(true); hint('', 0);
  G.st = 'intro'; const T = D.T;
  card((i + 1) + '. ' + D.n, `<p>${D.intro}</p><p class=small>Pearls at <b>${T[0]}</b> · ${T[1]} · ${T[2]} points. Reach the first pearl before the sun sets.</p>`, '',
    [['Swim!', () => { G.st = 'play'; G.aimY = G.yaw; G.aimP = 0; G.aimT = 0; lockPointer(); tutStart(); }]]);
}
function finish() {
  G.st = 'end'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); hint('', 0); const T = D.T, pearls = G.score >= T[2] ? 3 : G.score >= T[1] ? 2 : G.score >= T[0] ? 1 : 0, win = pearls > 0, i = G.di;
  if (win) { PROG.pearls[i] = Math.max(PROG.pearls[i], pearls); SFX.win(); } else SFX.lose();
  const nb = G.score > PROG.best[i]; PROG.best[i] = Math.max(PROG.best[i], G.score); LS.set('prog', PROG);
  const stats = `<p><b style="font-size:26px">${G.score}</b> points${nb && G.score ? ' · new best!' : ''}<br><small>${G.cash} cash-in${G.cash === 1 ? '' : 's'} · longest tail ${G.biggest} · ${G.grazes} graze${G.grazes === 1 ? '' : 's'} · ${G.cuts} cut${G.cuts === 1 ? '' : 's'}</small></p>`;
  if (win) card(i === 4 ? 'The whale sings with you' : 'Sunset', stats + (i === 4 ? '<p>All five dives done. Chase three pearls everywhere.</p>' : ''), '◆'.repeat(pearls) + '◇'.repeat(3 - pearls),
    i < 4 ? [['Next dive', () => startDive(i + 1)], ['Retry', () => startDive(i)], ['Main menu', menu]] : [['Retry', () => startDive(i)], ['Main menu', menu]]);
  else card('The sun has set', stats + `<p>You needed <b>${T[0]}</b>. Payouts grow fast with tail length: one 40-fish cash-in (820) is worth more than ten 8-fish ones (360). Skip a ring to keep growing.</p>`, '', [['Try again', () => startDive(i)], ['Main menu', menu]]);
}
const fmt = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------ tutorial hints (event driven, first dive or first time)
let hintT = 0, tut = 0;
function hint(t, d) { const h = $('#hint'); if (!t) { h.style.opacity = 0; hintT = 0; return; } h.textContent = t; h.style.opacity = 1; hintT = d; }
function tutStart() { tut = G.di === 0 && !PROG.tutDone ? 1 : 64 | 128 | 256 | 5; if (G.di === 0) { PROG.tutDone = 1; LS.set('prog', PROG); }
  if ((tut & 63) === 1) hint(TOUCH ? 'The valley carries you. Drag on the right side to place the reticle on the glowing fish ahead.' : 'The valley carries you. Move the mouse (or A/D, W/S) to place the reticle on the glowing fish ahead.', 8);
  else if (G.di === 1) { hint((ST.ft ? 'Press' : 'Hold') + ' FLARE (' + (TOUCH ? 'button' : 'Space') + ') to turn tight through the stone gates.', 6); $('#bflare').classList.add('pulse'); setTimeout(() => $('#bflare').classList.remove('pulse'), 8000); }
  else hint(D.intro.split('.').slice(0, 2).join('.') + '.', 7); }
function tutEvent(e) {
  if (!tut) return;
  if (e === 'join' && (tut & 63) === 1 && G.n >= 3) { tut = (tut & ~63) | 2; hint('Every fish makes you faster. Fly through a ring to cash in your tail.', 6); }
  else if (e === 'cash' && (tut & 63) <= 3) { tut = (tut & ~63) | 4; hint('Bigger tails pay far more: 10 fish = 55, 30 fish = 465. Try skipping a ring.', 6); }
  else if (e === 'cut' && (tut & 63) < 5) { tut = (tut & ~63) | 5; hint('Cut! The scattered fish blink: grab them back quickly. Cuts also reset your clean streak.', 5); }
  else if (e === 'warn' && !(tut & 256)) { tut |= 256; hint('A red ! means your line is about to hit rock: move the reticle away, or FLARE to dodge faster.', 5); }
  else if (e === 'streak' && !(tut & 64)) { tut |= 64; hint('Clean streak! Every cash-in without a cut raises the multiplier, up to ×3.', 5); }
  else if (e === 'graze' && !(tut & 128)) { tut |= 128; hint('Graze! Skimming close past rock or a jelly without touching adds a fish.', 4); }
}

// ------------------------------------------------------------------ input
let flareTog = false, joyId = -1, jx0 = 0, jy0 = 0, glId = -1, gx0 = 0, gy0 = 0, mouseDown = false, flareTouch = false, joyX = 0, joyY = 0;
addEventListener('keydown', e => { auInit(); K[e.code] = 1;
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !$('#card').classList.contains('hide')) { const b = $('#cb button'); if (b) { e.preventDefault(); b.click(); return; } }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) togglePause();
  if (e.code === 'KeyR' && G.st === 'play' && !e.repeat) startDive(G.di);
  if (e.code === 'Space') e.preventDefault();
  if (!ST.free && G.st === 'play' && !e.repeat) { const n = { KeyA: [2.5, 0], ArrowLeft: [2.5, 0], KeyD: [-2.5, 0], ArrowRight: [-2.5, 0], KeyW: [0, 2.5], ArrowUp: [0, 2.5], KeyS: [0, -2.5], ArrowDown: [0, -2.5] }[e.code]; if (n) { G.tw = clamp(G.tw + n[0], -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty + n[1] * (ST.inv ? -1 : 1), G.fln + 1.8, -9); } }
  if (ST.ft && G.st === 'play' && !e.repeat && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) flareTog = !flareTog; });
addEventListener('keyup', e => { K[e.code] = 0; });
addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const tc = $('#tc'), joy = $('#joy'), knob = $('#knob');
tc.addEventListener('pointerdown', e => { auInit(); if (e.target.tagName === 'BUTTON') return;
  if (e.clientX < innerWidth * .5 && joyId < 0) { joyId = e.pointerId; jx0 = e.clientX; jy0 = e.clientY; joy.style.transform = `translate(${jx0}px,${jy0}px)`; joy.classList.remove('hide'); knob.style.transform = ''; }
  else if (glId < 0) { glId = e.pointerId; gx0 = e.clientX; gy0 = e.clientY; } });
addEventListener('pointermove', e => {
  if (e.pointerId === joyId) { let dx = (e.clientX - jx0) / 50, dy = (e.clientY - jy0) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joyX = dx; joyY = -dy; knob.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; }
  else if (e.pointerId === glId) { aim(e.clientX - gx0, e.clientY - gy0, .006); gx0 = e.clientX; gy0 = e.clientY; }
  else if (!TOUCH && A && document.pointerLockElement === A.cv) aim(e.movementX, e.movementY, .0028);
  else if (!TOUCH && mouseDown && A && !e.target.closest('button,select,input,label,.scr')) aim(e.movementX, e.movementY, .004); });
function aim(dx, dy, k) { if (G.st !== 'play') return; G.aimT = 3; G.idle = 0;
  if (!ST.free) { G.tw = clamp(G.tw - dx * k * 22 * ST.sens, -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty - dy * k * 22 * ST.sens * (ST.inv ? -1 : 1), G.fln + 1.8, -9); return; } let o = wrapA(G.aimY - G.yaw) - dx * k * ST.sens; G.aimY = G.yaw + clamp(o, -1.4, 1.4); G.aimP = clamp(G.aimP - dy * k * ST.sens * (ST.inv ? -1 : 1), -1, 1); }
const wrapA = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
function lockPointer() { if (!TOUCH && A && A.cv.requestPointerLock && document.pointerLockElement !== A.cv) { try { const r = A.cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } }
document.addEventListener('pointerlockchange', () => { if (A && document.pointerLockElement !== A.cv && G.st === 'play' && G.aimT > 0) togglePause(); });
const pend = e => { if (e.pointerId === joyId) { joyId = -1; joyX = joyY = 0; joy.classList.add('hide'); } if (e.pointerId === glId) glId = -1; };
addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
addEventListener('mousedown', e => { if (e.button === 2) K.Mouse2 = 1; else { mouseDown = true; if (G.st === 'play' && A && !e.target.closest('button,select,input,label,.scr')) lockPointer(); } });
addEventListener('mouseup', e => { if (e.button === 2) K.Mouse2 = 0; else mouseDown = false; });
addEventListener('contextmenu', e => { if (G.st === 'play') e.preventDefault(); });
const bf = $('#bflare');
bf.addEventListener('pointerdown', e => { if (ST.ft) { flareTog = !flareTog; bf.classList.toggle('on', flareTog); e.preventDefault(); return; } flareTouch = true; bf.classList.add('on'); e.preventDefault(); auInit(); });
const fUp = () => { if (ST.ft) return; flareTouch = false; bf.classList.remove('on'); }; bf.addEventListener('pointerup', fUp); bf.addEventListener('pointerleave', fUp); bf.addEventListener('pointercancel', fUp);

// ------------------------------------------------------------------ UI flow
const scr = id => { for (const s of ['#menu', '#levels', '#how', '#sets', '#card', '#load']) $(s).classList.toggle('hide', s !== id); $('#hud').classList.toggle('dim', !!id); };
function hudShow(v) { $('#hud').classList.toggle('hide', !v); }
function card(title, html, stars, btns) {
  scr('#card'); $('#ct').textContent = title; $('#cs').innerHTML = html; $('#cst').textContent = stars;
  const cb = $('#cb'); cb.innerHTML = ''; for (const [l, f] of btns) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { SFX.click(); auInit(); scr(null); f(); }; cb.appendChild(b); }
}
function menu() { G.st = 'menu'; hudShow(false); scr('#menu'); $('#mplay').textContent = nextDive() > 0 ? 'Continue (dive ' + (nextDive() + 1) + ')' : 'Play'; }
function levels() {
  scr('#levels'); const el = $('#lvl'); el.innerHTML = '';
  DIVES.forEach((l, i) => { const b = document.createElement('button'), lock = i + 1 > PROG.unlocked; if (lock) b.style.opacity = .5;
    b.innerHTML = `<b>${i + 1}. ${l.n}</b><br><small>${l.tag}</small><br><span style="color:#ffe680;font-size:20px">${'◆'.repeat(PROG.pearls[i])}${'◇'.repeat(3 - PROG.pearls[i])}</span><br><small>${lock ? 'locked' : 'best ' + PROG.best[i]}</small>`;
    b.onclick = () => { SFX.click(); auInit(); if (lock) { b.querySelector('small:last-child').textContent = 'Earn a pearl in dive ' + i + ' first'; return; } scr(null); startDive(i); }; el.appendChild(b); });
}
function togglePause() {
  if (G.st === 'play') { G.st = 'pause'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); card('Paused', `<p>${D.n} · ${G.score} points · ${fmt(DIVE_T - G.t)} left</p>`, '', [['Resume', () => { G.st = 'play'; lockPointer(); }], ['Settings', () => { scr('#sets'); }], ['Restart dive', () => startDive(G.di)], ['Main menu', menu]]); }
  else if (G.st === 'pause') { scr(null); G.st = 'play'; }
}
$('#bp').onclick = () => { SFX.click(); togglePause(); };
$('#mplay').onclick = () => { SFX.click(); auInit(); scr(null); startDive(nextDive()); };
$('#mlev').onclick = () => { SFX.click(); auInit(); levels(); };
$('#mhow').onclick = () => { SFX.click(); auInit(); scr('#how'); };
$('#mset').onclick = () => { SFX.click(); auInit(); scr('#sets'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { SFX.click(); if (G.st === 'pause') { G.st = 'play'; togglePause(); } else scr('#menu'); };
const sq = $('#sq'), smu = $('#smu'), ssf = $('#ssf'), sse = $('#sse'), sin = $('#sin'), sgs = $('#sgs'), sft = $('#sft'), sfr = $('#sfr');
sgs.value = String(ST.gs); sft.value = String(ST.ft); sfr.value = String(ST.free); sq.value = ST.q; smu.value = ST.music; ssf.value = ST.sfx; sse.value = ST.sens; sin.checked = !!ST.inv;
const save = () => { ST.q = +sq.value; ST.music = +smu.value; ST.sfx = +ssf.value; ST.sens = +sse.value; ST.inv = sin.checked ? 1 : 0; ST.gs = +sgs.value || 1; ST.ft = +sft.value || 0; ST.free = +sfr.value || 0; LS.set('set', ST); setVol(); };
sq.onchange = () => { save(); $('#sqn').textContent = 'Graphics change applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
smu.oninput = ssf.oninput = sse.oninput = sin.onchange = sgs.onchange = sft.onchange = sfr.onchange = save;

// ------------------------------------------------------------------ simulation

function cut(k, why) { // fish k..n-1 scatter
  if (k >= G.n) return; const v = G.v, fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  for (let i = k; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], fx * v * .35 + (Math.random() - .5) * 6, (Math.random() - .3) * 3, fz * v * .35 + (Math.random() - .5) * 6, 0); }
  const lost = G.n - k; G.n = k; G.cuts++; G.cutEv++; G.cutCd = .8; if (G.streak) setTimeout(() => pop('streak lost', '#ff9ce8'), 350); G.streak = 0; SFX.cut(); G.hurtT = .45; pop('✂ TAIL CUT  −' + lost + (G.streak ? '' : ''), '#ff9ce8', 1); tutEvent('cut');
}
function cashIn(m) {
  const n = G.n; if (n === 0) { SFX.empty(); return; }
  const sm = 1 + .5 * Math.min(G.streak, 4), val = Math.round(n * (n + 1) / 2 * m * sm); G.score += val; G.streak++; G.cash++; G.biggest = Math.max(G.biggest, n);
  for (let i = 0; i < n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], (Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4, 1); }
  G.n = 0; SFX.cash(n, m); pop('+' + val + (m > 1 ? '  ×' + m : '') + (sm > 1 ? '  streak ×' + sm : ''), m > 1 ? '#ffd24a' : '#fff1b8'); tutEvent(G.streak >= 2 ? 'streak' : 'cash');
  const T = D.T; let p = 0; for (let i = 0; i < 3; i++) if (G.score >= T[i]) p = i + 1; if (p > G.pearls) { for (let i = G.pearls; i < p; i++) SFX.pearl(i); G.pearls = p; pop('◆ pearl ' + p, '#ffe680', 1); }
}
const CF = { x: 0, z: 0, tx: 0, tz: 0 };
function caveAt(c, u, o) { let L = 0; for (let j = 0; j < 3; j++) { const a = c[j], b = c[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (u <= L + l || j === 2) { const f = clamp((u - L) / l, 0, 1);
  o.x = a[0] + (b[0] - a[0]) * f; o.y = a[1] + (b[1] - a[1]) * f; o.z = a[2] + (b[2] - a[2]) * f; const hl = Math.hypot(b[0] - a[0], b[2] - a[2]); o.tx = (b[0] - a[0]) / hl; o.tz = (b[2] - a[2]) / hl; o.L = 0; return o; } L += l; } return o; }
const caveLen = c => { let L = 0; for (let j = 0; j < 3; j++) L += Math.hypot(c[j + 1][0] - c[j][0], c[j + 1][1] - c[j][1], c[j + 1][2] - c[j][2]); return L; };
// guided steering: you fly a lane through the valley's cross-section; the valley carries you round the loop
function guided(dt, tx, ty, flare) {
  if (Math.abs(tx) > .05 || Math.abs(ty) > .05) { G.tw = clamp(G.tw - tx * 24 * dt, -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty + ty * 20 * dt, G.fln + 1.8, -9); G.aimT = 0; }
  if (AUTO) { const r = autoTarget(); G.tw = r[0]; G.ty = r[1]; }
  if (flare && !G.flare) SFX.flare(); G.flare = flare ? 1 : 0;
  const vT = sp() * (G.flare ? .55 : 1) * (G.stun > 0 ? .55 : 1); G.v += (vT - G.v) * (1 - Math.exp(-dt * 2.2));
  const om = (9 - 4.5 * clamp((G.v - 10) / 18, 0, 1)) * (G.flare ? 1.6 : 1);  // greed makes you less agile
  const px = G.x, py = G.y, pz = G.z;
  if (G.cave) { // riding a cave tunnel
    const c = G.cave, L = caveLen(c); G.cu += G.v * dt; caveAt(c, G.cu, CF); const cwT = clamp(G.tw - G.cw0, -4, 4), chT = clamp(G.ty - G.ch0, -4, 4);
    G.cw += (cwT - G.cw) * Math.min(1, dt * om * .8); G.ch += (chT - G.ch) * Math.min(1, dt * om * .8); G.x = CF.x - CF.tz * G.cw; G.z = CF.z + CF.tx * G.cw; G.y = CF.y + G.ch; G.yaw = Math.atan2(CF.tx, CF.tz); G.vy = 0; G.turn *= Math.exp(-dt * 4);
    if (G.cu >= L) { G.cave = null; lane(G.x, G.z, LN); G.th = LN[2]; G.w = LN[0]; G.tw = G.w; G.wv = 0; G.ty = G.y; G.yv = 0; }
  } else {
    G.th += G.v * dt / Math.hypot(lpR(G.th, LR)[0], LR[1]); frameAt(G.th, FR); G.Wn = FR.W; G.fln = FR.fl;
    G.tw = clamp(G.tw, -FR.W + 4, FR.W - 4); G.ty = clamp(G.ty, FR.fl + 1.8, -9);
    G.wv += (om * om * (G.tw - G.w) - 2 * om * G.wv) * dt; G.wv = clamp(G.wv, -14 - G.v * .3, 14 + G.v * .3); G.w += G.wv * dt;
    G.yv += (om * om * (G.ty - G.y) - 2 * om * G.yv) * dt; G.yv = clamp(G.yv, -14, 14); G.y += G.yv * dt;
    if (Math.abs(G.w) > FR.W - 3.5) { G.w = Math.sign(G.w) * (FR.W - 3.5); G.wv = 0; }
    G.x = FR.x + FR.nx * G.w; G.z = FR.z + FR.nz * G.w;
    const d0 = sdf(G.x, G.y, G.z); if (d0 < 1.3) { const e = .8, gy = sdf(G.x, G.y + e, G.z) - sdf(G.x, G.y - e, G.z); G.y += (gy >= 0 ? 1 : -1) * Math.min(1.3 - d0, 6 * dt); if (G.yv * gy < 0) G.yv *= .5; }
    if (G.y < FR.fl + 1.6) G.y = FR.fl + 1.6; if (G.y > -8) G.y = -8;
    const dx = FR.tx * G.v + FR.nx * G.wv, dz = FR.tz * G.v + FR.nz * G.wv; G.yaw = Math.atan2(dx, dz); G.vy = G.yv;
    G.turn += (clamp(-G.wv / 5, -1, 1) - G.turn) * Math.min(1, dt * 6); G.climb = clamp(G.yv / 6, -1, 1);
    // a cave mouth captures you when you fly into it
    for (const c of CAVES) { const m = c[0]; if (Math.hypot(G.x - m[0], G.y - m[1], G.z - m[2]) < 3.4) { G.cave = c; G.cu = 0; G.cw = 0; G.ch = 0; G.cw0 = G.tw; G.ch0 = G.ty; SFX.flare(); pop('INTO THE CAVE', '#9ff'); break; } }
  }
  // look ahead along your line: warn when it runs into something hard
  G.warn = 0; if (!G.cave) { for (let i = 1; i <= 4; i++) { const t = i * .3, th2 = G.th + dTh(G.v * t, G.th); frameAt(th2, FR); const k = 1 - Math.exp(-om * t * .7), w2 = G.w + (G.tw - G.w) * k, y2 = G.y + (G.ty - G.y) * k;
      const x2 = FR.x + FR.nx * w2, z2 = FR.z + FR.nz * w2; if (hardDist(x2, y2, z2) < 1.2) { G.warn = t; G.wx = x2; G.wy = y2; G.wz = z2; break; } }
    if (G.warn && !G.warnS) { G.warnS = 1; tone(1200, 900, .12, .06, 'square'); tutEvent('warn'); } else if (!G.warn) G.warnS = 0; }
  after(dt, px, py, pz);
}
function autoTarget() { let tw = 0, ty = G.fln + 9, best = 1e9; frameAt(G.th, FR);
  for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, f = dx * FR.tx + dz * FR.tz; if (f < 10 || f > 40) continue; if (f < best) { best = f; lane(WF[o], WF[o + 2], LN); tw = LN[0]; ty = WF[o + 1]; } }
  return [tw, ty]; }
function step(dt) {
  G.t += dt; G.hurtT = Math.max(0, G.hurtT - dt); G.stun = Math.max(0, G.stun - dt);
  // input
  let tx = joyX + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ty = joyY * (ST.inv ? -1 : 1) + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
  const flare = ST.ft ? !!flareTog : !!(K.Space || K.ShiftLeft || K.ShiftRight || K.Mouse2 || flareTouch);
  if (!ST.free) { guided(dt, tx, ty, flare); return; }
  const pitchNow = Math.atan2(G.vy, Math.max(G.v, 1));
  if (Math.abs(tx) > .05 || Math.abs(ty) > .05) { G.aimY = G.yaw; G.aimP = pitchNow; G.aimT = 0; G.idle = 0; }
  else { G.idle += dt; lane(G.x, G.z, LN); if (G.idle > 1.2 && G.aimT <= 0 && Math.abs(LN[0]) > LN[1] * .55 && caveDist(G.x, G.y, G.z) > 2) { // hands off near a wall: turn back along the valley
      const th2 = LN[2] + dTh(22, LN[2]); frameAt(th2, FR); const want = Math.atan2(FR.x + FR.nx * LN[0] * .3 - G.x, FR.z + FR.nz * LN[0] * .3 - G.z); G.aimY += wrapA(want - G.aimY) * Math.min(1, dt * 1.2); }
    const dyaw = wrapA(G.aimY - G.yaw); tx = clamp(-dyaw * 2.4, -1, 1); ty = clamp((G.aimP - pitchNow) * 4.5, -1, 1); G.aimT = Math.max(0, G.aimT - dt); }
  if (AUTO) { const r = autopilot(); tx = r[0]; ty = r[1]; G.aimY = G.yaw; G.aimP = pitchNow; }
  tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1);
  if (flare && !G.flare) SFX.flare(); G.flare = flare ? 1 : 0;
  // speed and turning (greed widens your lines)
  const vT = sp() * (G.flare ? .55 : 1) * (G.stun > 0 ? .55 : 1); G.v += (vT - G.v) * (1 - Math.exp(-dt * 2.2));
  const Rt = (5 + 16 * clamp((G.v - 8) / 12, 0, 1)) * (G.flare ? .35 : 1);
  G.turn += (tx - G.turn) * (1 - Math.exp(-dt * 8)); G.yaw -= G.turn * G.v / Rt * dt;  // positive turn = toward screen right
  G.climb += (ty - G.climb) * (1 - Math.exp(-dt * 8)); G.vy = G.climb * Math.max(7.5, G.v * .75);
  const px = G.x, py = G.y, pz = G.z;
  G.x += Math.sin(G.yaw) * G.v * dt; G.z += Math.cos(G.yaw) * G.v * dt; G.y += G.vy * dt;
  // soft valley: glide along the walls, floor and ceiling
  lane(G.x, G.z, LN); const th = LN[2], fl = floorAt(th), lim = LN[1] - 1.5;
  if (Math.abs(LN[0]) > lim && caveDist(G.x, G.y, G.z) > 1) { const s = Math.sign(LN[0]), ex = Math.abs(LN[0]) - lim, rx = G.x / Math.hypot(G.x, G.z), rz = G.z / Math.hypot(G.x, G.z);
    G.x -= rx * s * ex; G.z -= rz * s * ex; frameAt(th, FR); const ty2 = Math.atan2(FR.tx, FR.tz); let dy = ty2 - G.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI;
    if (Math.abs(dy) < Math.PI / 2) G.yaw += dy * Math.min(1, dt * 3); else G.yaw += (dy - Math.sign(dy) * Math.PI) * Math.min(1, dt * 3);
    G.aimY = G.yaw + wrapA(G.aimY - G.yaw) * Math.exp(-dt * 6); G.idle = 0; }
  const d0 = sdf(G.x, G.y, G.z); if (d0 < 1.5) { const e = .8, gx = sdf(G.x + e, G.y, G.z) - sdf(G.x - e, G.y, G.z), gy = sdf(G.x, G.y + e, G.z) - sdf(G.x, G.y - e, G.z), gz = sdf(G.x, G.y, G.z + e) - sdf(G.x, G.y, G.z - e), gl = Math.hypot(gx, gy, gz) || 1;
    G.x += gx / gl * (1.5 - d0); G.y += gy / gl * (1.5 - d0); G.z += gz / gl * (1.5 - d0); }
  if (G.y < fl + 1.6) G.y = fl + 1.6; if (G.y > -8) G.y = -8; if (G.y < -60) G.y = -60;
  after(dt, px, py, pz);
}
function after(dt, px, py, pz) {
  const mv = Math.hypot(G.x - px, G.y - py, G.z - pz); G.dist += mv; crumbPush(px, py, pz, G.x, G.y, G.z);
  // whale (dive 5 swims the loop against you; otherwise it cruises high above the valley)
  G.whth -= dt * (D.whale ? 6.5 : 3) / D.R; frameAt(G.whth, FR); const wy = D.whale ? FR.fl + 14 : -2;
  G.whx = FR.x; G.whz = FR.z; G.why += (wy - G.why) * Math.min(1, dt); G.wdx = -FR.tx; G.wdz = -FR.tz;
  if (D.whale) { const R = RINGS[RINGS.length - 1]; if (R.m === 3) { R.x = G.whx; R.y = G.why + 5.5; R.z = G.whz; R.nx = FR.tx; R.nz = FR.tz; }
    if (Math.hypot(G.whx - G.x, G.whz - G.z) < 60 && !G.whSang) { G.whSang = 1; SFX.whale(); } else if (Math.hypot(G.whx - G.x, G.whz - G.z) > 90) G.whSang = 0; }
  // jellies drift across
  for (let i = 0; i < JEL.length; i++) { const j = JEL[i]; frameAt(j.th, FR); const off = Math.sin(G.t * j.w + j.ph) * FR.W * .8; j.x = FR.x + FR.nx * off; j.z = FR.z + FR.nz * off; j.y = FR.fl + j.h + Math.sin(G.t * .7 + j.ph) * 1.2; }
  // head against hard things: the whole tail is cut and you bounce
  const hd = hardDist(G.x, G.y, G.z); G.grazeCd = Math.max(0, G.grazeCd - dt);
  if (hd < 2.2 && hd >= .7) G.graze = Math.min(G.graze, hd); else if (hd >= 2.2 && G.graze < 2.2) { if (G.grazeCd <= 0 && G.cutCd <= 0 && G.n < MAXT) { const t = G.n * 3; TF[t] = G.x; TF[t + 1] = G.y; TF[t + 2] = G.z; G.n++; G.grazes++; SFX.join(G.n); pop('GRAZE +1', '#9ff', 1); G.grazeCd = 1; tutEvent('graze'); } G.graze = 99; }
  if (G.stun <= 0 && hd < .7) { G.graze = 99; const lost = G.n; if (lost) cut(0); else { G.streak = 0; } SFX.ram(); G.stun = .7; G.hurtT = .6; if (ST.free) { G.yaw += Math.PI * .5 * (Math.random() < .5 ? -1 : 1) * .5; G.x = px; G.y = py; G.z = pz; } else { G.wv = (G.wv > 0 ? -1 : 1) * 5; } }
  // the tail swims along your trail
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  for (let i = 0; i < G.n; i++) { trailAt(1.8 + i * .85, TP); const o = i * 3, ph = G.wt * 3 + i * .7, r = .25 + .1 * Math.sin(i * 1.3);
    const tx2 = TP[0] + Math.cos(ph) * r * fz, ty2 = TP[1] + Math.sin(ph * 1.3) * r, tz2 = TP[2] - Math.cos(ph) * r * fx, k = 1 - Math.exp(-dt * 14);
    TF[o] += (tx2 - TF[o]) * k; TF[o + 1] += (ty2 - TF[o + 1]) * k; TF[o + 2] += (tz2 - TF[o + 2]) * k; }
  // cuts: hard objects or your own head touching the tail
  G.cutCd = Math.max(0, G.cutCd - dt);
  for (let i = 0; i < G.n && G.cutCd <= 0; i++) { const o = i * 3, x = TF[o], y = TF[o + 1], z = TF[o + 2];
    if (hardDist(x, y, z) < .35) { cut(i); break; }
    if (i >= 8 && Math.abs(x - G.x) < 1.1 && Math.abs(z - G.z) < 1.1 && Math.hypot(x - G.x, y - G.y, z - G.z) < .95) { cut(i); break; } }
  // gather wild fish
  for (let i = 0; i < nW; i++) { if (WS[i] > 0) { WS[i] -= dt; if (WS[i] <= 0) { const o = i * 4; if (Math.hypot(WF[o] - G.x, WF[o + 2] - G.z) < 30) WS[i] = 1; } continue; }
    const o = i * 4, dx = WF[o] - G.x, dy = WF[o + 1] - G.y, dz = WF[o + 2] - G.z; if (Math.abs(dx) > 3.4 || Math.abs(dz) > 3.4) continue;
    if (dx * dx + dz * dz + dy * dy * .5 < 3.3 * 3.3 && G.n < MAXT) { const t = G.n * 3; TF[t] = WF[o]; TF[t + 1] = WF[o + 1]; TF[t + 2] = WF[o + 2]; G.n++; G.biggest = Math.max(G.biggest, G.n); WS[i] = 32; SFX.join(G.n); tutEvent('join'); } }
  // loose fish: re-catchable for 2.5 s; flyers swim up to the whale
  for (let i = nL - 1; i >= 0; i--) { const o = i * 8; LF[o + 6] += dt;
    if (LF[o + 7] === 0) { const dr = Math.exp(-dt * 1.6); LF[o + 3] *= dr; LF[o + 4] *= dr; LF[o + 5] *= dr; LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt;
      if (LF[o + 6] > 2.5) { killLoose(i); continue; }
      const dx = LF[o] - G.x, dy = LF[o + 1] - G.y, dz = LF[o + 2] - G.z; if (dx * dx + dy * dy + dz * dz < 2.8 * 2.8 && G.n < MAXT) { const t = G.n * 3; TF[t] = LF[o]; TF[t + 1] = LF[o + 1]; TF[t + 2] = LF[o + 2]; G.n++; SFX.join(G.n); killLoose(i); } }
    else { const dx = G.whx - LF[o], dy = G.why - LF[o + 1], dz = G.whz - LF[o + 2], l = Math.hypot(dx, dy, dz) + 1e-3, s = Math.min(30, 6 + LF[o + 6] * 10);
      LF[o + 3] += (dx / l * s - LF[o + 3]) * Math.min(1, dt * 2); LF[o + 4] += (dy / l * s - LF[o + 4]) * Math.min(1, dt * 2); LF[o + 5] += (dz / l * s - LF[o + 5]) * Math.min(1, dt * 2);
      LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt; if (l < 3 || LF[o + 6] > 9) killLoose(i); } }
  // rings: crossing the ring plane inside its radius cashes in
  for (let r = 0; r < RINGS.length; r++) { const R = RINGS[r]; const s0 = (px - R.x) * R.nx + (pz - R.z) * R.nz, s1 = (G.x - R.x) * R.nx + (G.z - R.z) * R.nz;
    if ((s0 < 0) !== (s1 < 0)) { const u = s0 / (s0 - s1), ix = px + (G.x - px) * u - R.x, iy = py + (G.y - py) * u - R.y, iz = pz + (G.z - pz) * u - R.z; if (Math.hypot(ix, iy, iz) < R.rad + .3) cashIn(R.m); } }
  // sunset
  if (!G.warned && DIVE_T - G.t < 30) { G.warned = 1; SFX.warn(); hint('The sun is setting: 30 seconds. Cash in!', 3); }
  if (G.t >= DIVE_T) finish();
}
// test autopilot: follow the centre line, drift toward fish ahead
function autopilot() {
  lane(G.x, G.z, LN); const th = LN[2] + dTh(14, LN[2]); frameAt(th, FR);
  let tx = FR.x, ty = FR.fl + 8, tz = FR.z, best = 1e9;
  for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, f = dx * Math.sin(G.yaw) + dz * Math.cos(G.yaw); if (f < 3 || f > 22) continue; const d = dx * dx + dz * dz; if (d < best) { best = d; tx = WF[o]; ty = WF[o + 1]; tz = WF[o + 2]; } }
  let dy = Math.atan2(tx - G.x, tz - G.z) - G.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; return [clamp(-dy * 3, -1, 1), clamp((ty - G.y) * .4, -1, 1)];
}

// ------------------------------------------------------------------ HUD
const scv = $('#scv'), mfill = $('#mfill'), mtx = $('#mtx'), sund = $('#sund'), tmr = $('#tmr'), tln = $('#tln'), tsp = $('#tsp'), flash = $('#flash'), lbls = $('#lbls'), pops = $('#pops');
const LBL = []; for (let i = 0; i < 4; i++) { const e = document.createElement('i'); lbls.appendChild(e); LBL.push(e); }
const POP = []; for (let i = 0; i < 4; i++) { const e = document.createElement('i'); pops.appendChild(e); POP.push({ e, t: 0 }); }
let popI = 0;
const PQ = []; let popGap = 0;
function pop(t, c, big) { if (PQ.length < 4) PQ.push([t, c, big]); }
function popShow(t, c, big) { const p = POP[popI++ % POP.length]; p.e.textContent = t; p.e.style.color = c; p.e.style.fontSize = big ? '36px' : ''; p.t = 1.4; }
let lsK = -1, lsS = -1, lsN = -1, lsV = -1, lsT = -1, lsSun = -1;
function blocked(x, y, z) { const dx = x - cam.p[0], dy = y - cam.p[1], dz = z - cam.p[2], L = Math.hypot(dx, dy, dz); for (let t = 3; t < L - 3; t += 3) { if (sdf(cam.p[0] + dx / L * t, cam.p[1] + dy / L * t, cam.p[2] + dz / L * t) < 0) return true; } return false; }
function ringOff(R) { lane(R.x, R.z, LN); return [G.cave ? 0 : LN[0] - G.tw, R.y - G.ty]; }
function onLine(R) { // would the current heading carry you through this ring?
  if (!ST.free) { if (G.cave) return false; const o = ringOff(R); return Math.hypot(o[0], o[1]) < R.rad; }
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), den = fx * R.nx + fz * R.nz; if (Math.abs(den) < .2) return false; const t = ((R.x - G.x) * R.nx + (R.z - G.z) * R.nz) / den; if (t < 0 || t > 70) return false;
  const tt = t / Math.max(G.v, 1), px = G.x + fx * t - R.x, py = G.y + G.vy * tt - R.y, pz = G.z + fz * t - R.z; return Math.hypot(px, py, pz) < R.rad; }
function nextRing() { lane(G.x, G.z, LN); let best = null, bd = 1e9; for (const R of RINGS) { if (R.m === 3) continue; let d = ((R.th - LN[2]) % TAU + TAU) % TAU; if (d < .02) d += TAU; if (d < bd) { bd = d; best = R; } } return best; }
function updHud(force) {
  const T = D.T; if (G.score !== lsS || force) { lsS = G.score; scv.textContent = G.score; mfill.style.width = Math.min(100, G.score / T[2] * 100) + '%';
    const m = $('#mtr'); m.style.setProperty('--p1', (T[0] / T[2] * 100) + '%'); m.style.setProperty('--p2', (T[1] / T[2] * 100) + '%');
    const nx = T.find(v => v > G.score); mtx.textContent = nx ? 'next pearl ' + nx : 'all pearls!'; }
  if (G.n !== lsN || force) { lsN = G.n; tln.textContent = G.n; }
  if (G.streak !== lsK || force) { lsK = G.streak; $('#stk').textContent = G.streak ? 'next cash-in ×' + (1 + .5 * Math.min(G.streak, 4)) + ' (clean streak)' : ''; }
  const v = Math.round(G.v); if (v !== lsV || force) { lsV = v; tsp.textContent = v + ' m/s' + (G.flare ? ' · flare' : ''); }
  const tl = Math.ceil(DIVE_T - G.t); if (tl !== lsT || force) { lsT = tl; tmr.textContent = fmt(tl); tmr.style.color = tl <= 30 ? '#ff9a8a' : ''; }
  const sa = Math.round(G.t / DIVE_T * 200); if (sa !== lsSun || force) { lsSun = sa; const a = Math.PI * (1 - G.t / DIVE_T); sund.setAttribute('cx', (60 - Math.cos(a) * 52).toFixed(1)); sund.setAttribute('cy', (38 - Math.sin(a) * 30).toFixed(1)); sund.setAttribute('fill', G.t / DIVE_T > .8 ? '#ff8a5a' : '#ffd27a'); }
  flash.style.opacity = G.hurtT > 0 ? G.hurtT * 1.6 : 0;
  // ring payout labels
  const F0 = Math.sin(cam.yaw) * Math.cos(cam.pitch), F1 = Math.sin(cam.pitch), F2 = Math.cos(cam.yaw) * Math.cos(cam.pitch), R0 = -Math.cos(cam.yaw), R2 = Math.sin(cam.yaw);
  const U0 = -R2 * F1, U1 = R2 * F0 - R0 * F2, U2 = R0 * F1, W = innerWidth, H = innerHeight, ty = .57735, tx = ty * W / H;
  let li = 0; const LP = [];
  for (let r = 0; r < RINGS.length && li < LBL.length; r++) { const R = RINGS[r], dx = R.x - cam.p[0], dy = R.y + R.rad + 1.2 - cam.p[1], dz = R.z - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2;
    if (cz < 2 || cz > 110) continue; const cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2, sx = (cx / cz / tx * .5 + .5) * W, sy = (.5 - cy / cz / ty * .5) * H;
    if (sx < -50 || sx > W + 50 || sy < -20 || sy > H || blocked(R.x, R.y, R.z)) continue; const e = LBL[li++], val = Math.round(G.n * (G.n + 1) / 2 * R.m * (1 + .5 * Math.min(G.streak, 4)));
    R.on = onLine(R); let hintA = ''; if (!ST.free && !R.on && !G.cave) { const o = ringOff(R); if (Math.abs(o[1]) > R.rad * .7) hintA = o[1] > 0 ? '▲ ' : '▼ '; if (Math.abs(o[0]) > R.rad * .7) hintA += o[0] > 0 ? '◀ ' : '▶ '; }
    const txt = (R.on ? '✓ ' : hintA) + (val ? '+' + val : '+0') + (R.m > 1 ? ' ×' + R.m : ''); if (e.textContent !== txt) e.textContent = txt; e.style.display = 'block'; let lx = clamp(sx, 70, W - 70), ly = clamp(sy, 110, H); for (const q of LP) if (Math.abs(q[0] - lx) < 90 && Math.abs(q[1] - ly) < 24) ly = q[1] - 26; LP.push([lx, ly]); e.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px) translate(-50%,-100%)`; e.style.color = R.m === 3 ? '#e2a6ff' : R.m === 2 ? '#ffd24a' : '#fff'; }
  for (; li < LBL.length; li++) if (LBL[li].style.display !== 'none') LBL[li].style.display = 'none';
  { const nx = $('#nxr'), R = G.st === 'play' ? nextRing() : null; let show = false;
    if (R) { const vi = R.via && caveDist(G.x, G.y, G.z) > 0 ? R.via : null, tx0 = vi ? vi[0] : R.x, ty0 = vi ? vi[1] : R.y, tz0 = vi ? vi[2] : R.z;
      const dx = tx0 - cam.p[0], dy = ty0 - cam.p[1], dz = tz0 - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2, cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2;
      let px = cz > .5 ? (cx / cz / tx * .5 + .5) * W : (cx >= 0 ? W * 2 : -W), py = cz > .5 ? (.5 - cy / cz / ty * .5) * H : H * .5;
      const on = cz > .5 && px > 30 && px < W - 30 && py > 60 && py < H - 60;
      if (!on) { show = true; const mx = W / 2, my = H / 2; let ex = px - mx, ey = py - my; if (!on) { const k = Math.min((W / 2 - 46) / (Math.abs(ex) || 1e-3), (H / 2 - 70) / (Math.abs(ey) || 1e-3)); ex *= k; ey *= k; }
        nx.style.transform = `translate(${Math.round(mx + ex)}px,${Math.round(my + ey)}px) translate(-50%,-50%)`; nx.firstChild.style.transform = `rotate(${Math.atan2(ey, ex).toFixed(2)}rad)`; nx.lastChild.textContent = (vi ? 'cave · gold ring ' : R.m > 1 ? 'gold ring ' : 'ring ') + Math.round(Math.hypot(dx, dy, dz)) + ' m'; } }
    nx.style.display = show ? 'block' : 'none'; }
  { const wr = $('#wrn'); if (G.st === 'play' && G.warn) { const dx = G.wx - cam.p[0], dy = G.wy - cam.p[1], dz = G.wz - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2;
      if (cz > 1) { wr.style.display = 'block'; wr.style.transform = `translate(${Math.round(clamp(((dx * R0 + dz * R2) / cz / tx * .5 + .5) * W, 20, W - 20))}px,${Math.round(clamp((.5 - (dx * U0 + dy * U1 + dz * U2) / cz / ty * .5) * H, 100, H - 20))}px)`; } else wr.style.display = 'none'; }
    else if (wr.style.display !== 'none') wr.style.display = 'none'; $('#ret').classList.toggle('bad', !!G.warn); }
  const showR = G.st === 'play' && (!ST.free || G.aimT > 0 || (A && document.pointerLockElement === A.cv)), ret = $('#ret');
  if (showR) { let ax, ay, az; if (!ST.free) { if (G.cave) { ax = -1e3; ay = 0; az = 0; } else { frameAt(G.th + dTh(22, G.th), FR); ax = FR.x + FR.nx * G.tw - cam.p[0]; ay = G.ty - cam.p[1]; az = FR.z + FR.nz * G.tw - cam.p[2]; } }
    else { const cp = Math.cos(G.aimP); ax = G.x + Math.sin(G.aimY) * cp * 30 - cam.p[0]; ay = G.y + Math.sin(G.aimP) * 30 - cam.p[1]; az = G.z + Math.cos(G.aimY) * cp * 30 - cam.p[2]; } const cz = ax * F0 + ay * F1 + az * F2;
    if (cz > 1) { const sx = ((ax * R0 + az * R2) / cz / tx * .5 + .5) * W, sy = (.5 - (ax * U0 + ay * U1 + az * U2) / cz / ty * .5) * H; ret.style.display = 'block'; ret.style.transform = `translate(${Math.round(clamp(sx, 20, W - 20))}px,${Math.round(clamp(sy, 100, H - 20))}px)`; } else ret.style.display = 'none'; }
  else if (ret.style.display !== 'none') ret.style.display = 'none';
}
function hudTick(dt) {
  popGap -= dt; if (popGap <= 0 && PQ.length) { const q = PQ.shift(); popShow(q[0], q[1], q[2]); popGap = .45; }
  for (const p of POP) if (p.t > 0) { p.t -= dt; const k = Math.max(0, p.t / 1.4); p.e.style.opacity = Math.min(1, k * 2); p.e.style.transform = `translate(-50%,${Math.round(-(1 - k) * 60)}px)`; }
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('#hint').style.opacity = 0; }
}

// ------------------------------------------------------------------ GPU entities: fish sprites, rings, jellies, shoal glow
const NFI = MAXW + MAXT + MAXL, FI0 = 0, RI0 = NFI * 2, JB = RI0 + NR * 2, HB = JB + MAXJ * 2, ENT = new Float32Array((HB + 2) * 4);
const WG = `
@group(1) @binding(0) var<storage,read> ent:array<vec4f>;
struct EO{@builtin(position) cp:vec4f,@location(0) uv:vec2f,@location(1) col:vec4f,@location(2) wp:vec3f,@location(3) n:vec3f}
fn deadE()->EO{var o:EO;o.cp=vec4f(9.,9.,.5,1.);return o;}
@vertex fn vsFi(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${FI0}u+ii*2u];let b=ent[${FI0}u+ii*2u+1u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;let dist=distance(a.xyz,u.cam.xyz);let s=max(a.w,dist*u.misc.y*3.)*select(1.,1.6,b.w>=2.&&b.w<3.);
var d=b.xyz;if(dot(d,d)<1e-4){d=vec3f(0.,0.,1.);}d=normalize(d);let vw=normalize(a.xyz-u.cam.xyz);var sd=cross(d,vw);if(dot(sd,sd)<1e-4){sd=u.rgt.xyz;}sd=normalize(sd);
o.uv=c;o.col=vec4f(0.,0.,0.,b.w);o.wp=a.xyz;o.cp=u.vp*vec4f(a.xyz+d*c.x*s*1.6+sd*c.y*s*.9,1.);return o;}
@fragment fn fsFi(i:EO)->@location(0) vec4f{let k=i.col.w;let p=i.uv;let t=u.cam.w;let hud=smoothstep(70.,130.,i.cp.y);
let body=length(vec2f((p.x-.15)/.62,p.y/.42));let tail=max(abs(p.y)-(-.15-p.x)*.9,p.x+.55)*3.;let f=min(body-1.,tail);
let r=length(p);let win=1.-smoothstep(.55,1.,r);let aa=fwidth(f)+.06;let fill=(1.-smoothstep(-aa,aa,f))*win;var glow=exp(-r*r*5.)*win;
if(k>=2.&&k<3.){glow=(exp(-r*r*3.)*1.2+exp(-r*r*14.))*win;}if(k>=4.){return vec4f(vec3f(.35,.85,1.)*(exp(-r*r*3.)*.9+exp(-r*r*20.)*.8)*win*hud*exp(-SV*distance(i.wp,u.cam.xyz)*.2),0.);}
var c=vec3f(1.,.62,.18)*(1.+.35*sin(t*5.+i.wp.x));var al=1.;let spk=pow(max(1.-abs(p.x)*abs(p.y)*30.,0.),4.)*win*.6;if(k<2.){glow+=spk;}if(k>1.2&&k<2.){c=vec3f(1.,.85,.4)*1.8;}
if(k>=2.&&k<3.){c=vec3f(1.,.5,.12);}
if(k>=3.){c=vec3f(1.,.62,1.);let age=(k-3.)*2.5;al=select(1.,.35,fract(age*4.)>.5&&age>1.2);}
let dist=distance(i.wp,u.cam.xyz);
return vec4f(c*(fill*.7+glow*.25)*al*exp(-SV*dist*.25)*smoothstep(3.5,9.,dist)*hud,0.);}
@vertex fn vsRi(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${RI0}u+ii*2u];let b=ent[${RI0}u+ii*2u+1u];var o:EO;if(b.w<=0.){return deadE();}let q=vi/6u;let c=cr(vi);let t=u.cam.w;
let an=(f32(q%48u)+c.x)/48.*6.2832;let bn=(f32(q/48u)+c.y)/8.*6.2832;let R=a.w;let r=.16+.05*R;
let n=normalize(b.xyz);var s=normalize(cross(n,select(vec3f(0.,1.,0.),vec3f(1.,0.,0.),abs(n.y)>.9)));let up=cross(s,n);
let ring=s*cos(an)+up*sin(an);let lp=ring*(R+cos(bn)*r)+n*sin(bn)*r;
o.wp=a.xyz+lp;o.n=normalize(lp-ring*R);o.uv=vec2f(an,bn);o.col=vec4f(0.,0.,0.,b.w);o.cp=u.vp*vec4f(o.wp,1.);return o;}
@fragment fn fsRi(i:EO)->@location(0) vec4f{let t=u.cam.w;let dist=distance(i.wp,u.cam.xyz);
let m=floor(i.col.w);let on=fract(i.col.w)>.3;var c=vec3f(.8,.95,1.);if(m>1.5){c=vec3f(1.,.78,.25);}if(m>2.5){c=vec3f(.85,.5,1.);}
if(m>3.5){return vec4f(vec3f(.5,.9,1.)*.35*smoothstep(1.,6.,dist),0.);}
let p=.65+.35*sin(i.uv.x*8.-t*4.);let k=select(1.,2.2,on);return vec4f(c*p*2.2*k*exp(-SV*dist*.2)*smoothstep(1.5,9.,dist),0.);}
@vertex fn vsHa(@builtin(vertex_index) vi:u32)->EO{let a=ent[${HB}u];let b=ent[${HB + 1}u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;o.uv=c;o.col=b;o.wp=a.xyz;o.cp=u.vp*vec4f(a.xyz+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*a.w,1.);return o;}
@fragment fn fsHa(i:EO)->@location(0) vec4f{let r=length(i.uv);let R=ent[${HB}u].w;let dc=distance(i.wp,u.cam.xyz);return vec4f(i.col.rgb*i.col.w*exp(-r*r*4.)*(1.-smoothstep(.8,1.,r))*smoothstep(R*.9,R*1.8,dc),0.);}
const JR=10u;const JA=24u;const JT=12u;const JS=10u;const JO=4u;const JOS=12u;
@vertex fn vsJe(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${JB}u+ii*2u];let b=ent[${JB}u+ii*2u+1u];var o:EO;if(b.w<=0.){return deadE();}
let t=u.cam.w;let q=vi/6u;let c=cr(vi);let ph=t*1.9+a.w*2.3;let pul=pow(.5+.5*sin(ph),3.);let R=b.w;
var lp:vec3f;var n:vec3f;var uv:vec2f;
if(q<JR*JA){let rr=(f32(q/JA)+c.y)/f32(JR);let an=(f32(q%JA)+c.x)/f32(JA)*6.2832;let th=rr*1.78;
let sc=1.+.07*sin(an*16.)*rr*rr*rr;let rad=sin(th)*R*sc*(1.-.16*pul*rr*rr);let y=cos(th)*R*.78*(1.+.1*pul)+(1.-cos(rr*1.6))*-.15*R*pul;
lp=vec3f(cos(an)*rad,y,sin(an)*rad);n=normalize(vec3f(cos(an)*sin(th),cos(th)*1.3,sin(an)*sin(th)));uv=vec2f(rr,an);}
else if(q<JR*JA+JT*JS){let k=q-JR*JA;let tn=k/JS;let l=(f32(k%JS)+c.y)/f32(JS);let an=f32(tn)/f32(JT)*6.2832+.13;let L=3.4*R;let rb=sin(1.78)*R*(1.-.16*pul);
lp=vec3f(cos(an)*rb,cos(1.78)*R*.78,sin(an)*rb)+vec3f(0.,-l*L,0.)+vec3f(sin(t*1.4+l*5.+f32(tn)),0.,cos(t*1.1+l*4.+f32(tn)*1.7))*.5*l*R+vec3f(-sin(an),0.,cos(an))*(c.x-.5)*.05*R;
n=vec3f(cos(an),0.,sin(an));uv=vec2f(2.+l,0.);}
else{let k=q-JR*JA-JT*JS;let tn=k/JOS;if(tn>=JO){return deadE();}let l=(f32(k%JOS)+c.y)/f32(JOS);let an=f32(tn)/f32(JO)*6.2832+.4;let L=2.3*R;
let cv=vec3f(cos(an),0.,sin(an));let sd=vec3f(-sin(an),0.,cos(an));let wv=sin(l*9.-t*2.+f32(tn))*.22*R*l;
lp=cv*(.12*R+wv)+vec3f(0.,.15*R-l*L,0.)+sd*(c.x-.5)*.34*R*(1.-l*.6)*(1.+.3*sin(l*30.+t));
n=cv;uv=vec2f(4.+l,c.x);}
let wp=a.xyz+lp;o.wp=wp;o.n=n;o.uv=uv;o.col=vec4f(b.rgb,pul);o.cp=u.vp*vec4f(wp,1.);return o;}
@fragment fn fsJe(i:EO)->@location(0) vec4f{
let V=normalize(u.cam.xyz-i.wp);let fr=pow(1.-abs(dot(normalize(i.n),V)),2.);let dist=distance(i.wp,u.cam.xyz);let T=exp(-SV*dist*.6);
let base=i.col.rgb;let pul=i.col.a;var c:vec3f;var al:f32;
if(i.uv.x<=1.){let rr=i.uv.x;let an=i.uv.y;
let canal=smoothstep(.82,1.,cos(an*8.))*smoothstep(.15,.4,rr)*.6;let gon=pow(abs(cos(an*2.)),3.)*smoothstep(.12,.28,rr)*(1.-smoothstep(.42,.6,rr));
let rim=smoothstep(.86,.99,rr);let dots=smoothstep(.75,1.,cos(an*16.))*rim;
c=base*(.12+fr*1.8+canal)+vec3f(1.,.55,.85)*gon*(.9+.6*pul)+vec3f(.5,.95,1.)*(rim*.6+dots*1.6)*(.6+.8*pul);al=.25+.45*fr+.3*gon+.3*rim;}
else if(i.uv.x<4.){let l=i.uv.x-2.;c=mix(vec3f(.6,.9,1.),base,l)*(1.1-l*.7);al=.5*(1.-l*.8);}
else{let l=i.uv.x-4.;let e=1.-abs(i.uv.y-.5)*2.;c=base*(.6+.9*e)+vec3f(1.,.6,.9)*.3*smoothstep(.6,1.,e);al=(.25+.35*e)*(1.-l*.7);}
return vec4f(c*T*al,al*T.g);}
`;
let P = null, entB = null, gE = null;
function initGfx() {
  const { dev, SM, RP, BL, BG, lC, DT, ADD, PRE, S_U, S_B, S_N, S_L } = A;
  const m = SM(S_U + S_B + S_N + S_L + WG), lE = BL('r');
  entB = dev.createBuffer({ size: ENT.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); gE = BG(lE, [entB]);
  P = { fi: RP(m, [lC, lE], 'vsFi', 'fsFi', { ds: DT, ms: 4, b: ADD }), ri: RP(m, [lC, lE], 'vsRi', 'fsRi', { ds: DT, ms: 4, b: ADD }), ha: RP(m, [lC, lE], 'vsHa', 'fsHa', { ds: DT, ms: 4, b: ADD }),
    je: RP(m, [lC, lE], 'vsJe', 'fsJe', { ds: DT, ms: 4, b: PRE }) };
}
function fillEnt() {
  const act = G.st === 'play' || G.st === 'pause';
  let f = 0; const put = (x, y, z, s, dx, dy, dz, k) => { const e = (FI0 + f * 2) * 4; ENT[e] = x; ENT[e + 1] = y; ENT[e + 2] = z; ENT[e + 3] = s; ENT[e + 4] = dx; ENT[e + 5] = dy; ENT[e + 6] = dz; ENT[e + 7] = k; f++; };
  if (act) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), tvy = G.vy / Math.max(G.v, 1);
    for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, ph = WF[o + 3] + G.wt * 1.3, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, t = dx * fx + dz * fz;
      let hi = 0; if (G.st === 'play' && t > 0 && t < 30) { if (!ST.free) { lane(WF[o], WF[o + 2], LN); const lw = LN[0] - G.tw, ly = WF[o + 1] - G.ty; if (lw * lw + ly * ly * .5 < 3.1 * 3.1) hi = .5; } else { const lx = dx - fx * t, lz = dz - fz * t, ly = WF[o + 1] - (G.y + tvy * t); if (lx * lx + lz * lz + ly * ly * .5 < 3.1 * 3.1) hi = .5; } }
      put(WF[o] + Math.sin(ph) * .3, WF[o + 1] + Math.sin(ph * 1.7) * .25, WF[o + 2] + Math.cos(ph) * .3, hi ? .42 : .34, Math.cos(ph), 0, -Math.sin(ph), 1 + hi); }
    for (const c of CAVES) { const a = c[0]; put(a[0], a[1] + 4, a[2], 1.6, 0, 0, 1, 4); }
    if (SHIPB) for (let k = -1; k <= 1; k++) put(SHIPB.x + Math.sin(SHIPB.yaw) * k * 12, SHIPB.y + 5, SHIPB.z + Math.cos(SHIPB.yaw) * k * 12, 1.4, 0, 0, 1, 4);
    for (let i = 0; i < G.n; i++) { const o = i * 3, p = i ? (i - 1) * 3 : -1; const dx = p < 0 ? G.x - TF[o] : TF[p] - TF[o], dy = p < 0 ? G.y - TF[o + 1] : TF[p + 1] - TF[o + 1], dz = p < 0 ? G.z - TF[o + 2] : TF[p + 2] - TF[o + 2]; put(TF[o], TF[o + 1], TF[o + 2], .38, dx, dy, dz, 2); }
    for (let i = 0; i < nL; i++) { const o = i * 8; put(LF[o], LF[o + 1], LF[o + 2], .34, LF[o + 3], LF[o + 4], LF[o + 5], LF[o + 7] ? 2 : 3 + Math.min(.99, LF[o + 6] / 2.5)); }
  }
  for (let i = f; i < NFI; i++) ENT[(FI0 + i * 2) * 4 + 3] = 0;
  for (let r = 0; r < NR - 1; r++) { const e = (RI0 + r * 2) * 4, R = act ? RINGS[r] : null; if (!R) { ENT[e + 7] = 0; continue; } ENT[e] = R.x; ENT[e + 1] = R.y; ENT[e + 2] = R.z; ENT[e + 3] = R.rad; ENT[e + 4] = R.nx; ENT[e + 5] = R.ny; ENT[e + 6] = R.nz; ENT[e + 7] = R.m + (R.on ? .5 : 0); }
  { const e = (RI0 + (NR - 1) * 2) * 4; if (false) { lane(G.x, G.z, LN); const fy = floorAt(LN[2]); ENT[e] = G.x; ENT[e + 1] = Math.max(fy + .4, G.y - 30); ENT[e + 2] = G.z; ENT[e + 3] = 1.3; ENT[e + 4] = 0; ENT[e + 5] = 1; ENT[e + 6] = 0; ENT[e + 7] = 4; } else ENT[e + 7] = 0; }
  for (let j = 0; j < MAXJ; j++) { const e = (JB + j * 2) * 4, J = act ? JEL[j] : null; if (!J) { ENT[e + 7] = 0; continue; } ENT[e] = J.x; ENT[e + 1] = J.y; ENT[e + 2] = J.z; ENT[e + 3] = j; ENT[e + 4] = .55; ENT[e + 5] = .2; ENT[e + 6] = 1; ENT[e + 7] = 1.3; }
  const h = HB * 4; // shoal glow: a soft light that grows with the tail
  if (act && G.n > 0) { const mid = Math.min(G.n - 1, G.n >> 1) * 3; ENT[h] = TF[mid]; ENT[h + 1] = TF[mid + 1]; ENT[h + 2] = TF[mid + 2]; ENT[h + 3] = 3 + Math.sqrt(G.n) * 1.4; ENT[h + 4] = 1; ENT[h + 5] = .6; ENT[h + 6] = .25; ENT[h + 7] = .05 + Math.min(G.n, 40) * .006; } else ENT[h + 3] = 0;
}

// ------------------------------------------------------------------ hooks for the renderer
let menuAng = 0;
window.__GAME = {
  prog(t) { const l = $('#ld'); if (l && G.st === 'load') l.textContent = t; if (G.regenning) $('#ldt').textContent = t; },
  ready(api) {
    A = api; initGfx(); G.st = 'menu'; buildDive(worldDive); D = DIVES[worldDive];
    $('#ld').textContent = TOUCH ? 'Tap Play. Headphones recommended.' : 'Headphones recommended.'; $('#mplay').disabled = false; menu();
    window.gameState = () => ({ state: G.st, dive: G.di + 1, diveName: D.n, score: G.score, pearlsAt: D.T, pearls: G.pearls, tail: G.n, speed: +G.v.toFixed(1), flare: !!G.flare, timeLeft: +(DIVE_T - G.t).toFixed(1),
      cashIns: G.cash, cuts: G.cuts, streak: G.streak, grazes: G.grazes, longestTail: G.biggest, looseFish: nL, lane: { th: +G.th.toFixed(3), w: +G.w.toFixed(1), tw: +G.tw.toFixed(1), y: +G.y.toFixed(1), ty: +G.ty.toFixed(1), W: +G.Wn.toFixed(1), fl: +G.fln.toFixed(1), cave: !!G.cave, near: (() => { let b = 1e9; for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, d = Math.hypot(WF[o] - G.x, WF[o + 1] - G.y, WF[o + 2] - G.z); if (d < b) b = d; } return +b.toFixed(1); })() }, pos: [+G.x.toFixed(1), +G.y.toFixed(1), +G.z.toFixed(1)], gameSpeed: SPEED });
    window.__ready = 1; if (Q.has('debug')) window.__dbg = { G, DIVES, RINGS, PRM, JEL, CAVES, startDive };
  },
  frame(dt, c) {
    const sdt = Math.min(dt, .12) * SPEED * (ST.gs || 1); G.wt += sdt; G.fdt = sdt;
    { // wingbeat follows the swim: faster flaps at speed, bigger strokes when climbing or accelerating, wings held up and still while flaring
      const acc = clamp((sp() - G.v) * .25, 0, .5), cl = clamp(G.climb, 0, 1) * .35, glide = G.v > 15 && !G.flare ? .55 + .45 * Math.abs(Math.sin(G.wt * .45)) : 1;
      G.flareK += ((G.flare ? 1 : 0) - G.flareK) * (1 - Math.exp(-sdt * 6)); G.flapPh += sdt * (2.4 + G.v * .2) * (1 - G.flareK * .6);
      const aT = ((.95 + G.v * .03 + acc * 1.4 + cl) * glide) * (1 - G.flareK * .65); G.flapA += (aT - G.flapA) * (1 - Math.exp(-sdt * 3)); }
    if (G.st === 'play') { let left = sdt; while (left > 0 && G.st === 'play') { const h = Math.min(left, 1 / 60); step(h); left -= h; } updHud(false); }
    hudTick(dt);
    if (G.st === 'menu' || G.st === 'load' || G.st === 'loading') { menuAng += sdt * .02; frameAt(menuAng, FR); cam.p[0] = FR.x; cam.p[1] = FR.fl + 13; cam.p[2] = FR.z; cam.yaw = Math.atan2(FR.tx, FR.tz) + .15; cam.pitch = -.08; G.x = FR.x + FR.tx * 12; G.y = FR.fl + 9; G.z = FR.z + FR.tz * 12; G.yaw = Math.atan2(FR.tx, FR.tz); }
    else { // chase camera; glance springs back
      G.glance = 0;
      if (!ST.free && crCount > 30) { trailAt(7.5, TP); const k = 1 - Math.exp(-dt * 6); CP[0] += (TP[0] - CP[0]) * k; CP[1] += (TP[1] + 3.2 - CP[1]) * k; CP[2] += (TP[2] - CP[2]) * k; } else {
      const pitch = Math.atan2(G.vy, G.v) * .6, yw = G.yaw + G.glance, cx = G.x - Math.sin(yw) * 7.5, cy = G.y + 3.4 - Math.sin(pitch) * 3.5, cz = G.z - Math.cos(yw) * 7.5, k = 1 - Math.exp(-dt * 5);
      CP[0] += (cx - CP[0]) * k; CP[1] += (cy - CP[1]) * k; CP[2] += (cz - CP[2]) * k; }
      if (A.SDG) { const hx = G.x, hy = G.y + 1.2, hz = G.z, dx = CP[0] - hx, dy = CP[1] - hy, dz = CP[2] - hz, L = Math.hypot(dx, dy, dz) || 1; let t = 0, lim = L;
        while (t < L) { if (sdf(hx + dx / L * t, hy + dy / L * t, hz + dz / L * t) < 1.1) { lim = Math.max(1.2, t - .8); break; } t += .5; }
        if (lim < L) { CP[0] = hx + dx / L * lim; CP[1] = hy + dy / L * lim; CP[2] = hz + dz / L * lim; } }
      cam.p[0] = CP[0]; cam.p[1] = CP[1]; cam.p[2] = CP[2];
      const lx = G.x + Math.sin(G.yaw) * 6 - CP[0], ly = G.y + 1 - CP[1], lz = G.z + Math.cos(G.yaw) * 6 - CP[2]; cam.yaw = Math.atan2(lx, lz); cam.pitch = Math.atan2(ly, Math.hypot(lx, lz)); }
    c.p[0] = cam.p[0]; c.p[1] = cam.p[1]; c.p[2] = cam.p[2]; c.yaw = cam.yaw; c.pitch = cam.pitch;
    musicTick(dt); fillEnt(); A.dev.queue.writeBuffer(entB, 0, ENT);
    return G.wt;
  },
  uni(UF) {
    const k = G.st === 'play' || G.st === 'pause' || G.st === 'end' ? clamp(G.t / DIVE_T, 0, 1) : 0; UF[74] = (D.light[0] + (D.light[1] - D.light[0]) * k) * (G.hurtT > 0 ? 1 - G.hurtT * .25 : 1);
    UF[108] = G.whx; UF[109] = G.why; UF[110] = G.whz; UF[111] = 0; UF[112] = G.wdx || 0; UF[113] = 0; UF[114] = G.wdz || 1; UF[115] = 1;
    const pitch = Math.atan2(G.vy, G.v), cp = Math.cos(pitch); UF[116] = G.x; UF[117] = G.y; UF[118] = G.z; UF[119] = G.turn * .62;
    UF[120] = Math.sin(G.yaw) * cp; UF[121] = Math.sin(pitch); UF[122] = Math.cos(G.yaw) * cp; UF[123] = G.st === 'menu' || G.st === 'load' || G.st === 'loading' ? 0 : .7;
    UF[128] = D.sun[0] + (D.sun[1] - D.sun[0]) * k; UF[129] = 0;
    UF[124] = G.flapPh; UF[125] = G.flapA; UF[126] = clamp(G.turn * .45, -.5, .5); UF[127] = G.flareK;
  },
  draw(r) { if (!P) return; r.setBindGroup(1, gE); r.setPipeline(P.ha); r.draw(6); r.setPipeline(P.ri); r.draw(48 * 8 * 6, NR); r.setPipeline(P.je); r.draw((10 * 24 + 12 * 10 + 4 * 12) * 6, MAXJ); r.setPipeline(P.fi); r.draw(6, NFI); }
};
scr('#menu');
})();
