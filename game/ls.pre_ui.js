// LUMEN TIDE: a manta explores open seabeds, sweeps glowfish into a blazing tail, cashes it in at rings and hunts key fish for hidden grottos.
// Game layer over the shared WebGPU reef renderer (index.src.html). Each dive regenerates its own looping valley.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem('cs_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cs_' + k, JSON.stringify(v)); } catch (e) {} } };
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), SPEED = Math.max(.25, Math.min(16, +(Q.get('speed') || 1)));
const TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch');
const ST = Object.assign({ q: 0, music: .7, sfx: .8, sens: 1, inv: 0, gs: 1, ft: 0, free: 1, tc: 0 }, LS.get('set', {}));
const QP = [{ lod: 2, dens: 1.55, scale: .6, parts: 12000 }, { lod: 1.5, dens: 1.2, scale: .8, parts: 20000 }, { lod: 1, dens: 1, scale: 1, parts: 30000 }];
if (!LS.get('setv', 0)) { ST.q = 0; LS.set('set', ST); LS.set('setv', 2); }
window.__QUAL = QP[ST.q] || QP[0]; ST.free = 1;
// device profile: 'phone' (light renderer) or 'pc'; auto picks from a one-off GPU benchmark run in the menu
const PAUTO = LS.get('profAuto', null), PHONE_RES = (() => { try { return Math.min(screen.width, screen.height) <= 540; } catch (e) { return false; } })();  // a phone-sized screen (CSS px, either orientation) starts on the Phone profile
window.__PROF = { force: ST.prof && ST.prof !== 'auto' ? ST.prof : null, auto: PAUTO && PAUTO.pick, phoneRes: PHONE_RES };
// CrazyGames SDK v3 (docs.crazygames.com/sdk): loading and gameplay events, completion percentage, and the portal's muteAudio
// setting, which overrides the in-game volume (the in-game sliders cannot turn sound back on while it is set).
// Calls made before the SDK is ready are queued; off CrazyGames (environment 'disabled', or no SDK script) they are dropped.
const CG = { sdk: null, mute: false, q: [], dead: false, play: false, pct: -1 };
function cg(f, ...a) { if (CG.dead) return; if (!CG.sdk) { if (CG.q.length < 64) CG.q.push([f, a]); return; } try { CG.sdk.game[f](...a); } catch (e) {} }
(() => { const off = () => { CG.dead = true; CG.q.length = 0; }, go = () => { const S = window.CrazyGames && window.CrazyGames.SDK; if (!S) return off();
    S.init().then(() => { if (S.environment === 'disabled') return off(); CG.sdk = S; const ap = st => { CG.mute = !!(st && st.muteAudio); setVol(); }; ap(S.game.settings); S.game.addSettingsChangeListener(ap);
      const q = CG.q.splice(0); for (const [f, a] of q) cg(f, ...a); cgProgress(); metaCloud(); }).catch(off); };
  cg('loadingStart');  // the game starts loading now (shaders, the first seabed); loadingStop once the menu is usable
  if (window.CrazyGames && window.CrazyGames.SDK) go(); else { const e = document.createElement('script'); e.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'; e.async = true; e.onload = go; e.onerror = off; document.head.appendChild(e); } })();
// gameplayStart while the player is actually swimming; gameplayStop on every break (intro card, pause, end card, menus, loading)
function cgTick() { const p = G.st === 'play'; if (p !== CG.play) { CG.play = p; cg(p ? 'gameplayStart' : 'gameplayStop'); } }
// completion: the three dives, each worth a third, split evenly between its pearls, rings and secrets; 100 only when every dive is complete
function cgProgress() { let t = 0; for (let i = 0; i < 3; i++) { const L = DIVES[i].locks.length, rt = PROG.rtot[i]; t += (Math.min(PROG.pearls[i], 3) / 3 + (rt ? Math.min((PROG.rings[i] || 0) / rt, 1) : 0) + (L ? Math.min((PROG.secrets[i] || 0) / L, 1) : 1)) / 9; }
  let pct = Math.floor(t * 100 + 1e-6); pct = [0, 1, 2].every(diveDone) ? 100 : Math.min(pct, 99); if (pct !== CG.pct) { CG.pct = pct; cg('reportGameCompletedPercentage', pct); } }
const saveProg = () => { LS.set('prog', PROG); cgProgress(); };
const PROG = Object.assign({ best: [0, 0, 0, 0, 0], pearls: [0, 0, 0, 0, 0], secrets: [0, 0, 0, 0, 0], rings: [0, 0, 0, 0, 0], rtot: [0, 0, 0, 0, 0], tut: 0 }, LS.get('prog', {})); if (!PROG.secrets) PROG.secrets = [0, 0, 0, 0, 0]; if (!PROG.rings) PROG.rings = [0, 0, 0, 0, 0]; if (!PROG.rtot) PROG.rtot = [0, 0, 0, 0, 0]; PROG.unlocked = 5;  // every dive is open from the start
// a dive is complete when all three pearls (score targets), every ring and every secret pearl have been earned (best run of each)
const ringsDone = () => RINGS.reduce((n, R) => n + (R.gone ? 1 : 0), 0);
const diveDone = i => PROG.pearls[i] >= 3 && PROG.rtot[i] > 0 && PROG.rings[i] >= PROG.rtot[i] && (PROG.secrets[i] || 0) >= DIVES[i].locks.length;
const nextDive = () => { const i = PROG.pearls.slice(0, 3).findIndex(p => p === 0); return i < 0 ? 0 : i; };
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ------------------------------------------------------------------ dives: open seabeds, each with its own landmark, grottos and keys
// lock kinds: 0 open cave (lantern), 1 hidden (cyan key lights it), 2 sealed door (gold key opens it), 3 jelly-guarded (violet key calms them)
// terrain: tr = [hills, canyon depth, ridge height, terraces] , tq = [canyon edge (lower = wider), roughness, biome mixing, crag noise]
const DIVES = [
  { n: 'Kelp Plains', tag: 'Late sun · rolling plains', marks: ['fluke', 'arch'], lms: [0, 1, 2], seed: 3.1, floor: -38, tr: [.7, 7, 5, 0], tq: [.82, .8, 0, 1], sun: [1, .75], light: [1, .62], mesas: 6, spires: 22, arches: 3, jel: 1, isles: 0, whale: 0, locks: [0, 1, 2], T: [1200, 3000, 5400],
    intro: 'Rolling plains under a late sun. Glowfish join your tail and make you faster; fly through a ring to cash the tail in. A dark veil hides one grotto (a cyan key fish lifts it) and a stone door seals another (a gold key fish opens it). Key fish glow under tall pillars of light.' },
  { n: 'Wreck Canyons', tag: 'Deep canyons · the sunken ship', marks: ['ship', 'temple'], lms: [3, 4, 5], seed: 21.9, floor: -30, tr: [1, 28, 6, 0], tq: [.66, 1.1, 0, 1.5], cx: [1.9, 1, 24, .7], sun: [.85, .55], light: [.9, .56], mesas: 7, spires: 26, arches: 3, jel: 3, isles: 0, whale: 0, locks: [3, 2, 1, 0], T: [2000, 4800, 8200],
    intro: 'A maze of deep canyons cut through a high reef, with the old sunken ship somewhere below. Gloom jellies guard one grotto: carry a violet key fish and they cannot cut you. Four grottos, three kinds of key: plan which key to carry where.' },
  { n: 'Night of the Isles', tag: 'Night · terraces · the whale', marks: ['ribs'], lms: [6, 7, 8, 9], seed: 33.3, floor: -40, tr: [1.1, 10, 16, .85], tq: [.8, 1, 0, 1], sun: [.12, .08], light: [.85, .7], mesas: 7, spires: 18, arches: 2, jel: 4, isles: 14, whale: 1, locks: [1, 2, 3, 2], T: [2800, 6400, 10500],
    intro: 'Night over stepped basalt terraces and floating isles. The whale roams with a ×3 ring on its back, and every grotto is locked. Find the keys in the dark.' },
  { n: 'Free Swim', tag: 'Endless · no timer', free: 1, kelp: -.12, wr: 1320, marks: ['fluke', 'arch', 'ship', 'temple', 'ribs'], lms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], seed: 47.5, floor: -36, tr: [1, 18, 12, .5], tq: [.75, 1, 1, 1.2], sun: [1, .7], light: [.95, .6], mesas: 20, spires: 46, arches: 8, jel: 6, isles: 14, whale: 1, locks: [0, 0, 0, 0, 0, 0], T: [0, 0, 0],
    intro: 'An endless sea, built around you as you swim. Plains, canyons, ridges and terraces drift into one another, with landmarks, caves, the sunken ship and the whale. Schools of fish, jellies and whales drift by. Nothing to catch, no rings, no clock: just swim. Pause (Esc) to leave.' }
];
const DIVE_T = 360; let WR = 440;  // seconds per dive, playable radius (free swim is wider)
const KEYC = [[.3, .95, 1], [.85, .45, 1], [1, .8, .2]], KEYN = ['cyan', 'violet', 'gold'];
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
let D = DIVES[0];

// world content of the current dive
const MAXW = 800, MAXT = 140, MAXL = 200, NR = 40, MAXJ = 40;
const WF = new Float32Array(MAXW * 4), WS = new Float32Array(MAXW);  // wild fish: home xyz + phase, state (>0 = respawn timer)
let nW = 0;
const SCH = [], RINGS = [], PRM = [], JEL = [], MESAS = [], GROT = [], KEYS = [], SPOTS = [], JFIELDS = []; let SHIPB = null, LMA = 0, LMB = 0; const MARKS = []; const CAVES = [];
function prim(kind, x, y, z, b0, b1, b2, yaw) { const q = { k: kind, x, y, z, b0, b1, b2, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; PRM.push(q); return q; }
function addFish(x, y, z) { if (nW >= MAXW) return; for (let k = 0; ; k++) { if (sdf(x, y, z) >= 1.3 && hardDist(x, y, z) >= 1) break; y += 1.5; if (k > 12 || y > -6) return; } WF[nW * 4] = x; WF[nW * 4 + 1] = y; WF[nW * 4 + 2] = z; WF[nW * 4 + 3] = rnd() * TAU; WS[nW] = 0; nW++; }
const LN = [0, 0, 0];
// a ring must sit wholly in open water: below the surface and clear of rock, ground and props all the way round its rim
const RSURF = -2.6; const ringExt = r => r * 1.05 + .2;  // outer edge of the drawn tube (radius + tube thickness)
function ringClear(x, y, z, nx, nz, r, mg = 1.2) { const e = ringExt(r), tb = .16 + .05 * r; if (y + e > RSURF) return false;
  if (sdf(x, y, z) < r * .6 || hardDist(x, y, z) < r * .6) return false; const sx = -nz, sz = nx, M = Math.max(mg, Math.PI * e / 32) + tb;
  for (let k = 0; k < 32; k++) { const a = k / 32 * TAU, px = x + sx * Math.cos(a) * e, py = y + Math.sin(a) * e, pz = z + sz * Math.cos(a) * e;
    if (sdf(px, py, pz) < M || hardDist(px, py, pz) < M * .6) return false; if (hardDist(px, py, pz) > 4 && gy(px, pz) > py - tb - .4) return false; } return true; }
// keep a moving ring (the whale's) in open water: under the surface and above the ground beneath its rim; hidden if it cannot fit
function ringKeep(R, yw) { const e = ringExt(R.rad), sx = -R.nz, sz = R.nx; let g = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g = Math.max(g, gy(R.x + sx * Math.cos(a) * e, R.z + sz * Math.cos(a) * e)); }
  const lo = g + e + 1, hi = RSURF - e; R.off = lo > hi; R.y = Math.min(hi, Math.max(lo, yw)); }
function farFrom(x, z, list, d) { for (const q of list) if (Math.hypot(q.x - x, q.z - z) < d + (q.r || 0)) return false; return true; }
function spot(minR, maxR, list, sep) { for (let t = 0; t < 200; t++) { const a = rnd() * TAU, r = minR + (maxR - minR) * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (farFrom(x, z, list, sep)) return { x, z }; } return { x: rr(-200, 200), z: rr(-200, 200) }; }
// ten extra landmarks, two per dive: each is a little flying puzzle with a gold ring and a fish line
const LMN = ['The Stone Henge', 'The Drowned Hand', 'The Serpent Hoops', 'The Sky Stair', 'The Old Aqueduct', 'The Thorn Crown', 'The Armillary', 'The Isle Steps', 'The Lost City', 'The Giant Anchor'];
const LMK = [], LMR = [], LMF = [], MKN = { fluke: 'The Whale-Tail Stone', arch: 'The Great Arch', temple: 'The Drowned Temple', ship: 'The Sunken Ship', ribs: 'The Whale Ribs' };
function landmark(t, x, z, yaw) { const f = D.floor, c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + c * u + s * v, z - s * u + c * v];  // u along, v across
  LMK.push({ x, z, n: LMN[t], told: 0 }); const ring = (rx, ry, rz, nx, nz, rad) => LMR.push({ x: rx, y: ry, z: rz, nx, nz, rad }), line = pts => LMF.push(pts);
  if (t === 0) { const N = 10, Rr = 16; for (let k = 0; k < N; k++) { const a = k / N * TAU; prim(6, x + Math.cos(a) * Rr, f - 4, z + Math.sin(a) * Rr, 17, 1.6, 0, 0);
      if (k % 2 === 0) { const a2 = (k + .5) / N * TAU; prim(3, x + Math.cos(a2) * Rr * .98, f + 13.6, z + Math.sin(a2) * Rr * .98, Rr * Math.sin(Math.PI / N) + 1.6, .6, 1.4, -a2); } }
    ring(x, f + 7, z, c, -s, 4.5); const pts = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * TAU; pts.push([x + Math.cos(a) * 9, f + 5 + Math.sin(a * 2) * 2, z + Math.sin(a) * 9]); } line(pts); }
  if (t === 1) { const lean = (q, dx, dz) => { q.yaw = Math.atan2(-dz, dx); q.c = Math.cos(q.yaw); q.s = Math.sin(q.yaw); };
    for (let k = 0; k < 5; k++) { const w = P((k - 2) * 11, 0), q = prim(5, w[0], 0, w[1], f + 22 + (k === 2 ? 7 : k % 2 ? 4 : 0) - (k === 0 ? 7 : 0), 2.1, 7, 0); lean(q, s, c); }
    prim(2, x, f - 1, z, 28, 4, 9, yaw); const m = P(5.5, 5.2); ring(m[0], f + 14, m[1], s, c, 2.8); const pts = []; for (let k = 0; k <= 12; k++) { const w = P((k - 6) * 4.5, -7); pts.push([w[0], f + 8 + Math.sin(k * .7) * 2, w[1]]); } line(pts); }
  if (t === 2) { const pts = []; for (let k = 0; k < 6; k++) { const u = (k - 2.5) * 15, v = Math.sin(k * 1.1) * 9, w = P(u, v), Rr = 9 - k * .7, dv = Math.cos(k * 1.1) * 9 * 1.1 / 15, ty = Math.atan2(c + dv * s, -s + dv * c); const q = prim(4, w[0], f + Rr + 2, w[1], Rr, 1.1, 0, ty); if (k < 5) q.nr = 1; pts.push([w[0], f + Rr + 2, w[1]]); } line(pts); }
  if (t === 3) { const pts = []; for (let k = 0; k < 12; k++) { const a = k * .62, Rr = 10, sx = x + Math.cos(a) * Rr, sz = z + Math.sin(a) * Rr, y = f + 4 + k * 2.2; prim(3, sx, y, sz, 3, .55, 1.8, -a); pts.push([x + Math.cos(a + .31) * 13.5, y + 2, z + Math.sin(a + .31) * 13.5]); }
    prim(6, x, f - 4, z, 34, 1.8, 0, 0); ring(x + Math.cos(7.4) * 15, f + 32, z + Math.sin(7.4) * 15, Math.cos(7.4 + 1.57), Math.sin(7.4 + 1.57), 4); line(pts); }
  if (t === 4) { const pts = []; for (let k = 0; k < 5; k++) { const w = P((k - 2) * 14, 0); prim(1, w[0], f + 15, w[1], 7, 1.4, 0, yaw); }
    for (let k = 0; k < 9; k++) { const w = P((k - 4) * 7 + 3.5, (k % 2 ? 1 : -1) * 6); pts.push([w[0], f + 7, w[1]]); } line(pts); const m = P(0, 0); ring(m[0], f + 7, m[1], s, c, 4.2); }
  if (t === 5) { for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; const q = prim(5, x + Math.cos(a) * 11, 0, z + Math.sin(a) * 11, f + 18 + (k % 3) * 3, 1.7, 8, 0); q.yaw = -a; q.c = Math.cos(-a); q.s = Math.sin(-a); }
    ring(x, f + 9, z, c, -s, 4.2); const pts = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU * 1.5; pts.push([x + Math.cos(a) * 6, f + 4 + k * .9, z + Math.sin(a) * 6]); } line(pts); }
  if (t === 6) { for (let k = 0; k < 3; k++) { const q = prim(4, x, f + 18, z, 12, 1.1, 0, yaw + k * 1.047); q.nr = 1; } prim(6, x, f - 4, z, 9, 2, 0, 0);
    ring(x, f + 18, z, c, -s, 4.5); const pts = []; for (let k = 0; k <= 10; k++) { const w = P((k - 5) * 4, 0); pts.push([w[0], f + 18 + Math.sin(k * .6) * 1.5, w[1]]); } line(pts); }
  if (t === 7) { const pts = []; for (let k = 0; k < 6; k++) { const w = P((k - 2.5) * 13, (k % 2 ? 1 : -1) * 7), y = f + 6 + k * 3.6; prim(2, w[0], y, w[1], rr(4, 6), 2.4, rr(4, 6), rnd() * 3); pts.push([w[0], y + 5, w[1]]); }
    line(pts); const m = P(2.5 * 13 - 6, 0); ring(m[0], f + 6 + 5 * 3.6 + 2, m[1], s, c, 4); }
  if (t === 8) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if ((i === 1 || i === 2) && (j === 1 || j === 2)) continue; const w = P((i - 1.5) * 11, (j - 1.5) * 11), hh = rr(4, 11); prim(3, w[0], f - 3 + hh, w[1], rr(2.8, 3.8), hh, rr(2.8, 3.8), yaw); }
    ring(x, f + 6, z, c, -s, 4); const p1 = [], p2 = []; for (let k = 0; k <= 12; k++) { const w = P(-24 + k * 4, 0); p1.push([w[0], f + 4, w[1]]); const w2 = P(0, -24 + k * 4); p2.push([w2[0], f + 7, w2[1]]); } line(p1); line(p2); }
  if (t === 9) { prim(5, x, 0, z, f + 26, 1.8, 0, 0); const q = prim(4, x, f + 2, z, 10, 1.6, 0, yaw); q.nr = 1; prim(4, x, f + 30, z, 6, 1.1, 0, yaw); prim(3, x, f + 22, z, 9, .8, .8, yaw);
    const pts = []; for (let k = 0; k <= 18; k++) { const a = k * .7; pts.push([x + Math.cos(a) * 5, f + 4 + k * 1.2, z + Math.sin(a) * 5]); } line(pts); } }
// phase A: what the terrain generator needs (rock masses, set pieces, grotto tunnels)
// a fresh endless sea every day: the date seeds the layout and the terrain
const DAY = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }; })();
const DSEED = (() => { let h = (DAY.y * 372 + DAY.m * 31 + DAY.d) >>> 0; h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^ (h >>> 16)) >>> 0; })();
const SEA_A = ['Amber', 'Drowned', 'Silver', 'Hollow', 'Glass', 'Lantern', 'Whispering', 'Sunken', 'Violet', 'Tidewrought', 'Ember', 'Salt', 'Quiet', 'Moonlit', 'Coral', 'Shifting'];
const SEA_B = ['Shallows', 'Reach', 'Deeps', 'Gardens', 'Narrows', 'Expanse', 'Hollows', 'Drift', 'Basin', 'Terraces', 'Labyrinth', 'Meadows', 'Trench', 'Vaults', 'Banks', 'Sound'];
const SEA_NAME = 'The ' + SEA_A[DSEED & 15] + ' ' + SEA_B[(DSEED >>> 4) & 15];
const SEA_DATE = new Date(DAY.y, DAY.m, DAY.d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const CELL = 600, FX = { sx: 150, sz: 90, fx: -140, fz: -70 };  // ship and whale-tail stone sit near the start
let cellKey = '';
function cellRng(i, j) { let h = (i * 73856093) ^ (j * 19349663) ^ 0x5bd1e995 ^ DSEED; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); rs = (h ^ (h >>> 16)) >>> 0 || 1; }
function cellSpot(i, j, sep, edge) { for (let t = 0; t < 60; t++) { const x = (i + rr(0, 1)) * CELL, z = (j + rr(0, 1)) * CELL; if (x - i * CELL < edge || (i + 1) * CELL - x < edge || z - j * CELL < edge || (j + 1) * CELL - z < edge) continue; if (farFrom(x, z, SPOTS, sep)) return { x, z }; } return null; }
// endless sea whales: two slots; a whale swims through and leaves, then each empty slot gets a chance to bring a new one
const WHL = [{ on: 0, cd: 0 }, { on: 0, cd: 0 }], WHALE_CHANCE = .35, WHALE_EVERY = 12;
function whaleSpawn(w, first) { const a = G.yaw + (first ? (Math.random() - .5) * 4 : (Math.random() - .5) * 2.4), d = first ? 130 + Math.random() * 140 : 300 + Math.random() * 60;
  w.x = G.x + Math.sin(a) * d; w.z = G.z + Math.cos(a) * d; const tx = G.x + (Math.random() - .5) * 240, tz = G.z + (Math.random() - .5) * 240;
  w.h = Math.atan2(tx - w.x, tz - w.z); w.v = 3 + Math.random() * 2.5; w.ty = -8 - Math.random() * 14; w.y = w.ty; w.nx = 0; w.st = 0; w.sg = 0; w.tn = (Math.random() - .5) * .04; w.on = 1; w.sang = 0; }
function whalesFree(dt) {
  for (let k = 0; k < 2; k++) { const w = WHL[k];
    if (!w.on) { w.cd -= dt; if (w.cd <= 0) { w.cd = WHALE_EVERY; if (Math.random() < WHALE_CHANCE) whaleSpawn(w, false); } continue; }
    const ax = w.x + Math.sin(w.h) * 35, az = w.z + Math.cos(w.h) * 35; if (gy(ax, az) > w.y - 7) w.h += dt * .7; else w.h += w.tn * dt + Math.sin(G.t * .05 + k * 3) * .004 * dt;
    w.x += Math.sin(w.h) * w.v * dt; w.z += Math.cos(w.h) * w.v * dt; w.y += (Math.max(Math.min(w.ty, -6), Math.min(w.ty, gy(w.x, w.z) + 14)) - w.y) * Math.min(1, dt * .5);
    const d = Math.hypot(w.x - G.x, w.z - G.z); w.st = Math.max(0, (w.st || 0) - dt); const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), seen = d < 85 && ((w.x - G.x) * fx + (w.z - G.z) * fz) / Math.max(d, 1) > .45, other = WHL[1 - k].st > 0;
    if (!w.st && seen && !other && G.t > (w.nx || 0)) { w.st = SFX.whale(.26 * clamp(1.2 - d / 110, .45, 1)) || 4; w.nx = G.t + w.st + 30; onWhaleSing(); }  // sings only where you can see it, at most every 30 s
    w.sg = (w.sg || 0) + ((w.st > 0 ? 1 : 0) - (w.sg || 0)) * Math.min(1, dt * 1.6); if (d > 480) { w.on = 0; w.cd = WHALE_EVERY; w.st = 0; w.sg = 0; } }
  const a = WHL[0], b = WHL[1]; G.whx = a.on ? a.x : G.x; G.why = a.on ? a.y : -5000; G.whz = a.on ? a.z : G.z; G.wdx = a.on ? Math.sin(a.h) : 0; G.wdz = a.on ? Math.cos(a.h) : 1;
  G.w2x = b.on ? b.x : G.x; G.w2y = b.on ? b.y : -5000; G.w2z = b.on ? b.z : G.z; G.w2dx = b.on ? Math.sin(b.h) : 0; G.w2dz = b.on ? Math.cos(b.h) : 1; }
// wild mantas: rarer than whales; when none are around, now and then a small group (1-3) glides through in loose formation
const MNT = [0, 1, 2, 3, 4].map(() => ({ on: 0 })), MG = { on: 0, cd: 25 }, MANTA_CHANCE = .14, MANTA_EVERY = 20;
function mantaSpawn(near) { MG.met = 0; const a = G.yaw + (Math.random() - .5) * (near ? .8 : 2.6), d = near ? 70 + Math.random() * 30 : 230 + Math.random() * 60; MG.x = G.x + Math.sin(a) * d; MG.z = G.z + Math.cos(a) * d;
  const sp = near ? 60 : 160, tx = G.x + (Math.random() - .5) * sp, tz = G.z + (Math.random() - .5) * sp; MG.h = Math.atan2(tx - MG.x, tz - MG.z); MG.v = 4.5 + Math.random() * 2; MG.by = -12 - Math.random() * 10; MG.y = MG.by; MG.ph = Math.random() * 9; MG.on = 1; MG.bk = 0;
  const n = Math.random() < .45 ? 1 : Math.random() < .6 ? 2 : 3; const OFF = [[0, 0, 0], [-7, -9, 1.5], [8, -11, -1], [-14, -19, .5], [15, -21, 2]];
  MNT.forEach((m, k) => { m.on = k < n ? 1 : 0; m.o = OFF[k]; m.x = MG.x; m.y = MG.y; m.z = MG.z; m.h = MG.h; m.bk = 0; m.lag = .6 + Math.random() * .6; }); }
function mantasFree(dt) {
  if (!MG.on) { MG.cd -= dt; if (MG.cd <= 0) { MG.cd = MANTA_EVERY; if (Math.random() < MANTA_CHANCE) mantaSpawn(); } }
  else { const ax = MG.x + Math.sin(MG.h) * 30, az = MG.z + Math.cos(MG.h) * 30, h0 = MG.h; // weave, steer round high ground
    if (gy(ax, az) > MG.y - 6) MG.h += dt * .8; else MG.h += Math.sin(G.t * .23 + MG.ph) * .22 * dt;
    MG.bk += (Math.max(-.55, Math.min(.55, -(MG.h - h0) / Math.max(dt, 1e-3) * 2.2)) - MG.bk) * Math.min(1, dt * 2);
    MG.x += Math.sin(MG.h) * MG.v * dt; MG.z += Math.cos(MG.h) * MG.v * dt; MG.y += (Math.max(MG.by + Math.sin(G.t * .35 + MG.ph) * 2.5, Math.min(-8, gy(MG.x, MG.z) + 6)) - MG.y) * Math.min(1, dt * .6);
    if (Math.hypot(MG.x - G.x, MG.z - G.z) > 430) { MG.on = 0; MG.cd = MANTA_EVERY; MNT.forEach(m => m.on = 0); }
    const sh = Math.sin(MG.h), ch = Math.cos(MG.h);
    for (const m of MNT) { if (!m.on) continue; const tx = MG.x + ch * m.o[0] + sh * m.o[1], tz = MG.z - sh * m.o[0] + ch * m.o[1], ty = MG.y + m.o[2] + Math.sin(G.t * .5 + m.lag * 7) * .8, k = Math.min(1, dt * m.lag * 1.5);
      const px = m.x, pz = m.z; m.x += (tx - m.x) * k; m.z += (tz - m.z) * k; m.y += (ty - m.y) * k; const vx = m.x - px, vz = m.z - pz; if (vx * vx + vz * vz > 1e-6) m.h = Math.atan2(vx, vz); m.bk += (MG.bk - m.bk) * Math.min(1, dt * 1.5); } } }
function freeJellies(px, pz) { const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), F = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let f = 0; f < 2; f++) { const i = ci + a, j = cj + b; cellRng(i * 29 + 1 + f * 7, j * 31 + 7); if (rnd() > .55) continue; const x = (i + rr(.1, .9)) * CELL, z = (j + rr(.1, .9)) * CELL;
    if (ISL.some(I => Math.hypot(I[0] - x, I[1] - z) < I[2] * 1.1)) continue; const n = 4 + (rnd() * 4 | 0), r = rr(16, 30), J = [];
    for (let k = 0; k < n; k++) J.push({ cx: x, cy: D.floor + 12, cz: z, fy: 0, R: r * (.3 + .7 * rnd()), ph: rnd() * TAU, w: rr(.08, .2) * (rnd() < .5 ? -1 : 1), h: rr(-4, 6), x: 0, y: 0, z: 0, r: 1.5 }); F.push([Math.hypot(x - px, z - pz), J]); }
  F.sort((a, b) => a[0] - b[0]); JEL.length = 0; for (const [, J] of F) for (const j of J) if (JEL.length < MAXJ) JEL.push(j); }
function islandAt(i, j) { cellRng(i * 17 + 9, j * 23 + 3); if (rnd() > .13) return null; const R = rr(110, 190), p = cellSpot(i, j, R * 1.3, R * .8); if (!p || Math.hypot(p.x, p.z) < 450) return null; return [p.x, p.z, R, rr(5, 18)]; }
function findIsland(px, pz) { const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), keep = SPOTS.slice(); let best = null, bd = 1e18;
  for (let r = 0; r <= 8 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; SPOTS.length = 0; SPOTS.push({ x: 0, z: 0, r: 70 }, { x: FX.sx, z: FX.sz, r: 40 }, { x: FX.fx, z: FX.fz, r: 30 }); const I = islandAt(ci + a, cj + b); if (I) { const d = Math.hypot(I[0] - px, I[1] - pz); if (d < bd) { bd = d; best = I; } } }
  SPOTS.length = 0; SPOTS.push(...keep); return best; }
function buildEndless(px, pz) {
  const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL); cellKey = ci + ',' + cj;
  PRM.length = 0; MESAS.length = 0; GROT.length = 0; CAVES.length = 0; SPOTS.length = 0; MARKS.length = 0; LMK.length = 0; LMR.length = 0; LMF.length = 0;
  SPOTS.push({ x: 0, z: 0, r: 70 }, { x: FX.sx, z: FX.sz, r: 40 }, { x: FX.fx, z: FX.fz, r: 30 });
  SHIPB = { x: FX.sx, z: FX.sz, y: D.floor + 2, yaw: .8 }; MARKS.push({ x: FX.sx, z: FX.sz, yaw: .8, kind: 'ship' }, { x: FX.fx, z: FX.fz, yaw: 2.1, kind: 'fluke' });
  const cells = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cells.push([ci + a, cj + b]);
  // rare islands: big seamounts that rise through the surface
  ISL.length = 0; for (const [i, j] of cells) { const I = islandAt(i, j); if (I) { ISL.push(I); SPOTS.push({ x: I[0], z: I[1], r: I[2] * 1.35 }); } }
  LMA = 0;
  for (const [i, j] of cells) { cellRng(i, j); const p = cellSpot(i, j, 70, 70); if (!p || rnd() < .15) continue; SPOTS.push({ x: p.x, z: p.z, r: 45 }); const yaw = rnd() * TAU, k = rnd() * 13 | 0;
    if (k < 10) landmark(k, p.x, p.z, yaw); else markAt(['arch', 'temple', 'ribs'][k - 10], p.x, p.z, yaw); }
  LMB = PRM.length;
  for (const [i, j] of cells) { cellRng(i * 7 + 3, j * 5 + 1);
    const nm = 2 + (rnd() * 2 | 0); for (let m = 0; m < nm; m++) { const p = cellSpot(i, j, 70, 60); if (!p) continue; const r = rr(30, 52), top = rr(-16, -9); MESAS.push({ x: p.x, z: p.z, r, top }); SPOTS.push({ x: p.x, z: p.z, r }); prim(7, p.x, 0, p.z, r, top, 0, rnd() * 3);
      if (m === 0 && rnd() < .7) caveIn(MESAS[MESAS.length - 1], 0); }
    for (let k = 0, n = 6 + (rnd() * 6 | 0); k < n; k++) { const p = cellSpot(i, j, 8, 5); if (!p) continue; SPOTS.push({ x: p.x, z: p.z, r: 3 }); prim(5, p.x, 0, p.z, D.floor + rr(12, 34), rr(1.4, 2.8), rr(-2, 2), 0); }
    for (let k = 0, n = rnd() * 2.5 | 0; k < n; k++) { const p = cellSpot(i, j, 20, 20); if (!p) continue; SPOTS.push({ x: p.x, z: p.z, r: 12 }); prim(4, p.x, D.floor + rr(2, 8), p.z, rr(8, 14), rr(1.6, 2.6), 0, rnd() * TAU); }
    for (let k = 0, n = rnd() * 3.5 | 0; k < n; k++) { const p = cellSpot(i, j, 18, 15); if (!p) continue; SPOTS.push({ x: p.x, z: p.z, r: 8 }); prim(2, p.x, rr(-24, -12), p.z, rr(4, 7), rr(2.2, 3.2), rr(4, 7), rnd() * 3); } }
  CSYS.length = 0; for (const [i, j] of cells) caveSystem(i, j); CSYS.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)); while (CSYS.length > 8) CSYS.pop();
  { let ns = 0; for (let k = 0; k < CSYS.length; k++) { ns += CSYS[k].segs.length; if (ns > 96) { CSYS.length = k; break; } } }
  // keep the six caves nearest the manta (the tunnel table holds six)
  if (GROT.length > 6) { const o = GROT.map((g, k) => [Math.hypot(g.x - px, g.z - pz), k]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(v => v[1]); const G2 = o.map(k => GROT[k]), C2 = o.map(k => CAVES[k]); GROT.length = 0; CAVES.length = 0; GROT.push(...G2); CAVES.push(...C2); }
  for (const g of GROT) { g.open = true; g.pearl = false; g.seen = SEEN.has(Math.round(g.x) + ',' + Math.round(g.z)) ? 1 : 0; }
  for (const L of [...LMK, ...MARKS]) L.told = TOLD.has(Math.round(L.x) + ',' + Math.round(L.z)) ? 1 : 0;
}
const TOLD = new Set(), SEEN = new Set(), CSYS = [], ISL = [];
// sprawling cave systems: a sinkhole shaft down through whatever ground is there, then branching galleries and chambers under the seabed
function caveSystem(i, j) { cellRng(i * 11 + 5, j * 13 + 7); if (rnd() > .6) return; const p = cellSpot(i, j, 50, 110); if (!p) return; SPOTS.push({ x: p.x, z: p.z, r: 30 });
  const f = D.floor, lo = -56, hi = f - 5, segs = [], ents = [[p.x, p.z]]; let y0 = clamp(f - 14, lo, hi), r0 = rr(5, 7);
  segs.push([p.x, -8, p.z, r0 + 1, p.x + rr(-4, 4), y0, p.z + rr(-4, 4), r0]);
  const stack = [[segs[0][4], y0, segs[0][6], rnd() * TAU, r0]]; let n = 0, far = null, fd = 0;
  while (stack.length && n < 16) { let [x, y, z, a, r] = stack.pop(); const len = 3 + (rnd() * 4 | 0);
    for (let k = 0; k < len && n < 16; k++, n++) { a += rr(-.9, .9); const L = rr(12, 24); let x2 = x + Math.cos(a) * L, z2 = z + Math.sin(a) * L, y2 = clamp(y + rr(-5, 5), lo, hi), r2 = clamp(r + rr(-1.2, 1.2), 3.6, 6.5);
      if (k > 0 && rnd() < .3) { // a chamber: wide enough to turn around in, reaching down towards the bedrock
        const V = Math.min(rr(8, 12), (f - 3 + 62) / 2 - .5), R = rr(16, 26), hl = rr(3, 14), cy = rr(-62 + V, f - 3 - V), ca = Math.cos(a), sa = Math.sin(a), mx = x2 + ca * (R * .6), mz = z2 + sa * (R * .6);
        segs.push([x, y, z, r, x2, cy, z2, Math.min(r + 1.5, 7)]); segs.push([mx - ca * hl, cy, mz - sa * hl, -R, mx + ca * hl, cy, mz + sa * hl, -V]); n++;
        x2 = mx + ca * (hl + R * .7); z2 = mz + sa * (hl + R * .7); y2 = clamp(cy + V * .3, lo, hi); r2 = clamp(r, 4, 6.5); segs.push([mx, cy, mz, r2, x2, y2, z2, r2]);
        if (rnd() < .6) stack.push([mx, cy, mz, a + (rnd() < .5 ? 1.6 : -1.6), 5]); }
      else { if (rnd() < .2) { r2 = rr(8, 10.5); y2 = clamp(y2, lo + 3, hi - 3); } segs.push([x, y, z, r, x2, y2, z2, r2]); if (rnd() < .3) stack.push([x2, y2, z2, a + (rnd() < .5 ? 1.3 : -1.3), Math.min(r2, 5.5)]); }
      x = x2; y = y2; z = z2; r = Math.min(r2, 6.5); const dd = Math.hypot(x - p.x, z - p.z); if (dd > fd) { fd = dd; far = [x, y, z]; } } }
  if (far && fd > 40) { segs.push([far[0], far[1], far[2], 4.5, far[0] + rr(-3, 3), -8, far[2] + rr(-3, 3), 5.5]); ents.push([far[0], far[2]]); }
  let cx = 0, cz = 0; for (const q of segs) { cx += q[0] + q[4]; cz += q[2] + q[6]; } cx /= segs.length * 2; cz /= segs.length * 2;
  let R2 = 0, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of segs) for (const o of [0, 4]) { const rh = q[3] < 0 ? -q[3] : q[o + 3], rv = q[3] < 0 ? -q[7] : q[o + 3]; R2 = Math.max(R2, Math.hypot(q[o] - cx, q[o + 2] - cz) + rh + 6); b[0] = Math.min(b[0], q[o] - rh); b[1] = Math.min(b[1], q[o + 1] - rv); b[2] = Math.min(b[2], q[o + 2] - rh); b[3] = Math.max(b[3], q[o] + rh); b[4] = Math.max(b[4], Math.min(-6, q[o + 1] + rv)); b[5] = Math.max(b[5], q[o + 2] + rh); }
  CSYS.push({ x: cx, z: cz, y: -48, R: R2 + 12, segs, b, ents, n: 'A cave system', told: TOLD.has(Math.round(p.x) + ',' + Math.round(p.z)) ? 1 : 0, ex: p.x, ez: p.z }); }
function caveIn(M, lk) { const ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), y = M.top - 15 - rnd() * 6;
  const pts = [[M.r * 1.5 + 14, 0], [M.r - 6, 0], [M.r * .35, M.r * .25], [-M.r * .35, M.r * .25], [-(M.r - 6), 0], [-(M.r * 1.5 + 14), 0]].map(([u, v], j) => [M.x + ca * u - sa * v, y + (j === 2 || j === 3 ? 2 : 0), M.z + sa * u + ca * v, 8]);
  CAVES.push(pts); GROT.push({ lock: lk, pts, x: pts[0][0], y: pts[0][1], z: pts[0][2], open: lk === 0, found: false, pearl: true, mx: M.x, mz: M.z, my: y }); }
function markAt(kind, px, pz, yaw) { const p = { x: px, z: pz }, M = { x: px, z: pz, yaw, kind }; MARKS.push(M);
  if (kind === 'arch') prim(4, p.x, D.floor + 6, p.z, 26, 5, 0, M.yaw);
  if (kind === 'temple') { for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const al = k * 9 - 22, x = p.x + Math.sin(M.yaw) * al + Math.cos(M.yaw) * 9 * sd, z = p.z + Math.cos(M.yaw) * al - Math.sin(M.yaw) * 9 * sd; prim(6, x, D.floor - 4, z, k === 3 && sd > 0 ? 9 : 18, 1.4, 0, 0); }
    for (let k = 0; k < 6; k += 2) { const al = k * 9 - 22; prim(3, p.x + Math.sin(M.yaw) * al, D.floor + 14.9, p.z + Math.cos(M.yaw) * al, 11, .6, 1.3, M.yaw + 1.5708); } }
  if (kind === 'ribs') for (let k = 0; k < 8; k++) { const al = k * 8 - 28, R0 = 15 - Math.abs(k - 3.5) * 1.2; const q = prim(4, p.x + Math.sin(M.yaw) * al, D.floor + R0 * .3, p.z + Math.cos(M.yaw) * al, R0, 1.2, 0, M.yaw); if (k !== 3) q.nr = 1; } }
function buildDive(di, px = 0, pz = 0) {
  if (DIVES[di].free) { D = DIVES[di]; D.seed = 10 + (DSEED % 9001) / 100; WR = 1e9; buildEndless(px, pz); return; }
  D = DIVES[di]; WR = D.wr || 440; rs = 4099 + di * 7919; PRM.length = 0; MESAS.length = 0; GROT.length = 0; CAVES.length = 0; SHIPB = null; SPOTS.length = 0;
  SPOTS.push({ x: 0, z: 0, r: 70 });  // keep the start open
  for (let i = 0; i < D.mesas; i++) { const p = spot(110, WR - 50, SPOTS, 70), r = rr(34, 58), top = rr(-16, -9); MESAS.push({ x: p.x, z: p.z, r, top }); SPOTS.push({ x: p.x, z: p.z, r }); prim(7, p.x, 0, p.z, r, top, 0, rnd() * 3); }
  // grottos: tunnels through mesas, ending in a hidden chamber
  D.locks.forEach((lk, gi) => { const M = MESAS[gi % MESAS.length], ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), y = M.top - 15 - rnd() * 6;
    const pts = [[M.r * 1.5 + 14, 0], [M.r - 6, 0], [M.r * .35, M.r * .25], [-M.r * .35, M.r * .25], [-(M.r - 6), 0], [-(M.r * 1.5 + 14), 0]].map(([u, v], j) => [M.x + ca * u - sa * v, y + (j === 2 || j === 3 ? 2 : 0), M.z + sa * u + ca * v, 8]);
    CAVES.push(pts); GROT.push({ lock: lk, pts, x: pts[0][0], y: pts[0][1], z: pts[0][2], open: lk === 0, found: false, pearl: true, mx: M.x, mz: M.z, my: y }); });
  // landmark set piece
  LMA = PRM.length; MARKS.length = 0; for (const kind of D.marks) { const p = spot(150, WR - 80, SPOTS, 60); SPOTS.push({ x: p.x, z: p.z, r: 40 }); const M = { x: p.x, z: p.z, yaw: rnd() * TAU, kind }; MARKS.push(M);
    if (kind === 'arch') prim(4, p.x, D.floor + 6, p.z, 26, 5, 0, M.yaw);
    if (kind === 'temple') { for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const al = k * 9 - 22, x = p.x + Math.sin(M.yaw) * al + Math.cos(M.yaw) * 9 * sd, z = p.z + Math.cos(M.yaw) * al - Math.sin(M.yaw) * 9 * sd; prim(6, x, D.floor - 4, z, k === 3 && sd > 0 ? 9 : 18, 1.4, 0, 0); }
      for (let k = 0; k < 6; k += 2) { const al = k * 9 - 22; prim(3, p.x + Math.sin(M.yaw) * al, D.floor + 14.9, p.z + Math.cos(M.yaw) * al, 11, .6, 1.3, M.yaw + 1.5708); } }
    if (kind === 'ribs') for (let k = 0; k < 8; k++) { const al = k * 8 - 28, R0 = 15 - Math.abs(k - 3.5) * 1.2; { const q = prim(4, p.x + Math.sin(M.yaw) * al, D.floor + R0 * .3, p.z + Math.cos(M.yaw) * al, R0, 1.2, 0, M.yaw); if (k !== 3) q.nr = 1; } }
    if (kind === 'ship') SHIPB = { x: p.x, z: p.z, y: D.floor + 2, yaw: M.yaw }; }
  LMK.length = 0; LMR.length = 0; LMF.length = 0; for (const t of D.lms) { const p = spot(110, WR - 70, SPOTS, 45); SPOTS.push({ x: p.x, z: p.z, r: 40 }); landmark(t, p.x, p.z, rnd() * TAU); } LMB = PRM.length;
  // spires (hard), arches (hard), floating isles (hard)
  for (let i = 0; i < D.spires; i++) { const p = spot(40, WR - 20, SPOTS, 8); SPOTS.push({ x: p.x, z: p.z, r: 3 }); prim(5, p.x, 0, p.z, D.floor + rr(12, 34), rr(1.4, 2.8), rr(-2, 2), 0); }
  for (let i = 0; i < D.arches; i++) { const p = spot(80, WR - 40, SPOTS, 20); SPOTS.push({ x: p.x, z: p.z, r: 12 }); prim(4, p.x, D.floor + rr(2, 8), p.z, rr(8, 14), rr(1.6, 2.6), 0, rnd() * TAU); }
  for (let i = 0; i < D.isles; i++) { const p = spot(60, WR - 30, SPOTS, 18); SPOTS.push({ x: p.x, z: p.z, r: 8 }); prim(2, p.x, rr(-24, -12), p.z, rr(4, 7), rr(2.2, 3.2), rr(4, 7), rnd() * 3); }
}
function buildGMAP(di, px = 0, pz = 0) {
  buildDive(di, px, pz);
  const fk = MARKS.find(m => m.kind === 'fluke'); const g = { moving: !!D.free, plim: D.free ? 0 : 476, lim: D.free ? 0 : WR + 70, rv: D.free ? 400 : 320, budget: 2, reg: [[D.kelp != null ? D.kelp : .1, LMA, LMB, 1], [D.floor, D.free ? 0 : 492, 0, D.seed], D.tr, D.tq], gul: [], prm: [], ship: SHIPB ? { p: [SHIPB.x, SHIPB.y, SHIPB.z], yaw: SHIPB.yaw } : { p: [0, -300, 0], yaw: 0 },
    sculpt: fk ? { p: [fk.x, D.floor - 2, fk.z], yaw: fk.yaw } : { p: [0, -300, 0], yaw: 0 },
    detail: [...LMK, ...MARKS.filter(m => m.kind !== 'fluke' && m.kind !== 'ship')].map(m => [m.x, m.z, 44]),
    far: (x, z, size) => Math.hypot(x, z) - size * .71 > WR + 60 };
  g.reg.push(D.cx || [0, 0, 0, 0]); for (const L of [...LMK, ...MARKS].sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)).slice(0, 15)) g.reg.push([L.x, L.z, 46, 0]);  // kelp keeps clear of landmarks
  for (const p of PRM) g.prm.push(p.x, p.y, p.z, p.k, p.b0, p.b1, p.b2, p.yaw);
  for (const c of CAVES) for (const q of c) g.gul.push(q);
  if (D.free) { g.cav = []; g.cvh = []; g.caves = []; g.isl = ISL.slice(0, 4); g.cvr = []; for (const C of CSYS) { g.cvr.push([g.cav.length / 8, C.segs.length]); for (const q of C.segs) g.cav.push(...q); g.cvh.push([C.x, C.y, C.z, C.R + 30]); g.caves.push(C.b); } }
  return g;
}
// phase B: everything that sits on the generated ground (needs the height map)
const gy = (x, z) => A && A.hS ? A.hS(x, z, 0) : D.floor;
function populate() {
  rs = 777 + G.di * 131; nW = 0; RINGS.length = 0; JEL.length = 0; KEYS.length = 0; JFIELDS.length = 0;
  const taken = SPOTS.slice();
  if (D.free) { SCH.length = 0; freeJellies(G.x, G.z); return; }
  // white rings scattered at varied heights; gold rings in tight spots (between spires, inside arches)
  for (let i = 0; i < 6; i++) { for (let tr = 0; tr < 30; tr++) { const p = spot(60, WR - 30, taken, 30), a = rnd() * TAU, nx = Math.cos(a), nz = Math.sin(a); let y = Math.min(-11, gy(p.x, p.z) + rr(8, 20)), ok = false;
      for (let up = 0; up < 5 && y <= -9; up++) { if (ringClear(p.x, y, p.z, nx, nz, 5)) { ok = true; break; } y += 2.5; }
      if (!ok) continue; taken.push({ x: p.x, z: p.z, r: 12 }); RINGS.push({ x: p.x, y, z: p.z, nx, ny: 0, nz, rad: 5, m: 1 }); break; } }
  PRM.filter(p => p.k === 4 && !p.nr).forEach(p => { const eye = p.b0 - p.b1, C = [[Math.max(2.2, eye - 3), p.y]];  // gold ring in the arch's eye; if rock or ground is in the way, shrink it and slide it up or down the eye
    for (let rad = Math.max(2.2, eye - 3.5); ; rad = Math.max(2.2, rad - .6)) { for (const k of [0, .25, -.25, .45, -.45]) C.push([rad, p.y + k * Math.max(0, eye - rad)]); if (rad <= 2.2) break; }
    const c = C.find(([rad, y]) => ringClear(p.x, y, p.z, p.s, p.c, rad, .6)); if (!c) { console.log('LT ring dropped (torus)', p.x | 0, p.z | 0); return; }
    RINGS.push({ x: p.x, y: c[1], z: p.z, nx: p.s, ny: 0, nz: p.c, rad: c[0], m: 2 }); });
  for (const gt of GROT) { const a = gt.pts[2], b = gt.pts[3], L = Math.hypot(b[0] - a[0], b[2] - a[2]); RINGS.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, nx: (b[0] - a[0]) / L, ny: 0, nz: (b[2] - a[2]) / L, rad: 3, m: 4, grotto: gt }); }
  for (const L of LMR) { const y0 = Math.min(L.y, RSURF - ringExt(L.rad) - .2); let y = y0, ok = false; let rad = L.rad; for (const f of [1, .85, .7]) { rad = L.rad * f; for (const dy of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, -8]) { y = Math.min(y0, RSURF - ringExt(rad) - .2) + dy; if (ringClear(L.x, y, L.z, L.nx, L.nz, rad, .5)) { ok = true; break; } } if (ok) break; } if (ok) RINGS.push({ x: L.x, y, z: L.z, nx: L.nx, ny: 0, nz: L.nz, rad, m: 2 }); else console.log('LT ring dropped (landmark)', L.x | 0, L.z | 0); }
  for (const pts of LMF) for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let d = 0; d < L; d += 2.4) { const u = d / L, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; addFish(x, Math.min(-7, Math.max(gy(x, z) + 1.5, a[1] + (b[1] - a[1]) * u)), z); } }
  if (D.whale) RINGS.push({ x: 0, y: -20, z: 0, nx: 1, ny: 0, nz: 0, rad: 3.4, m: 3 });
  // fish strings: arcs, waves and spirals over open ground, along canyons and around spires
  SCH.length = 0; for (let i = 0; i < 42; i++) { const p = i < 4 ? { x: Math.cos(i * 1.57 + .4) * rr(25, 45), z: Math.sin(i * 1.57 + .4) * rr(25, 45) } : spot(30, WR - 20, [], 0), a = rnd() * TAU, n = 10 + (rnd() * 9 | 0); const pat = rnd(), base = gy(p.x, p.z) + rr(3, 16), A2 = rr(3, 9); SCH.push({ x: p.x, z: p.z, i0: nW, n });
    for (let k = 0; k < n; k++) { const u = k / (n - 1), along = (u - .5) * n * 2.3, side = pat < .4 ? Math.sin(u * Math.PI * 1.6) * A2 : pat < .7 ? Math.cos(u * 6) * 3 : 0, x = p.x + Math.cos(a) * along - Math.sin(a) * side, z = p.z + Math.sin(a) * along + Math.cos(a) * side;
      addFish(x, Math.min(-7, Math.max(gy(x, z) + 2, base + (pat >= .7 ? Math.sin(u * Math.PI) * 7 : 0))), z); } }
  for (const P of PRM.filter(p => p.k === 5).slice(0, 10)) for (let k = 0; k < 10; k++) { const a = k * .7, r = P.b1 + 3.2; addFish(P.x + Math.cos(a) * r, Math.min(-7, gy(P.x, P.z) + 3 + k * 1.6), P.z + Math.sin(a) * r); }
  // grottos: fish strings through the tunnel, a secret pearl in the chamber, jellies guarding the violet-locked ones
  for (const gt of GROT) { const c = gt.pts; for (let j = 0; j < 5; j++) { const a = c[j], b = c[j + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); for (let d = 3; d < L - 2; d += 2.6) { const u = d / L; addFish(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 1.5, a[2] + (b[2] - a[2]) * u); } }
    if (gt.lock === 3) { JFIELDS.push({ x: c[0][0], y: c[0][1], z: c[0][2], r: 10, n: 6 }); JFIELDS.push({ x: c[5][0], y: c[5][1], z: c[5][2], r: 10, n: 6 }); } }
  // jelly fields drifting in slow circles
  for (let i = 0; i < D.jel; i++) { const p = spot(80, WR - 40, taken, 40); taken.push({ x: p.x, z: p.z, r: 30 }); JFIELDS.push({ x: p.x, y: gy(p.x, p.z) + 10, z: p.z, r: 26, n: 8 }); }
  for (const f of JFIELDS) for (let k = 0; k < f.n && JEL.length < MAXJ; k++) JEL.push({ cx: f.x, cy: f.y, cz: f.z, R: f.r * (.3 + .7 * rnd()), ph: rnd() * TAU, w: rr(.08, .2) * (rnd() < .5 ? -1 : 1), h: rr(-4, 6), x: 0, y: 0, z: 0, r: 1.5, guard: f.r < 12 });
  // key fish: one (or two) per lock, far from their lock, in awkward places: high, deep in canyons, beside spires, among jellies
  GROT.forEach(gt => { if (gt.lock === 0) return; for (let c = 0; c < (gt.lock === 2 ? 2 : 1); c++) { let p, y; for (let t = 0; t < 60; t++) { p = spot(60, WR - 30, [], 0); if (Math.hypot(p.x - gt.x, p.z - gt.z) > 180) break; }
      const g0 = gy(p.x, p.z); y = rnd() < .4 ? Math.min(-8, g0 + rr(18, 26)) : g0 + rr(1.5, 3); for (let k = 0; k < 14 && (sdf(p.x, y, p.z) < 1.6 || hardDist(p.x, y, p.z) < 1.6); k++) y = Math.min(-7, y + 1.5); KEYS.push({ t: [0, 0, 2, 1][gt.lock], x: p.x, y, z: p.z, taken: 0, seen: 0 }); } });
}

const BOOT = null;
addEventListener('error', e => { const l = document.querySelector('#ld'); if (l) l.textContent += ' [err: ' + e.message + ' @' + e.lineno + ']'; });
addEventListener('unhandledrejection', e => { const l = document.querySelector('#ld'); if (l) l.textContent += ' [rej: ' + (e.reason && (e.reason.message || e.reason)) + ' ' + ((e.reason && e.reason.stack) || '').slice(0, 300) + ']'; });
let worldDive = nextDive();
window.__GAMEMAP = buildGMAP(worldDive); window.__GAMEMAP.noGrid = 1; window.__GAMEMAP.pre = 10;  // the menu: a few chunks round the camera, no collision grid yet
let worldFull = false;

// ------------------------------------------------------------------ UI
const ui = document.createElement('div'); ui.id = 'ui';
ui.innerHTML = `
<div id=hud class=hide>
 <div id=sc><b id=scv>0</b><div id=mtr><i id=mfill></i><s style="left:var(--p1)"></s><s style="left:var(--p2)"></s><s style="left:100%"></s></div><small id=mtx></small><b id=stk></b><small id=sec></small><small id=rgs></small></div>
 <canvas id=mmap width=200 height=200></canvas><div id=mleg><span><b style=color:#ffd24a>·</b>fish</span><span><b>○</b>ring</span><span><b style=color:#7fffe0>◎</b>grotto</span><span><b style=color:#6ff>◌</b>veil</span><span><b style=color:#ffb24a>□</b>door</span><span><b style=color:#d9a0ff>◇</b>jellies</span><span><b>✦</b>key</span><span><b>⌂</b>landmark</span></div>
 <div id=sun><svg viewBox="0 0 120 40" width=120 height=40><path d="M8 38 A52 52 0 0 1 112 38" fill=none stroke="#ffffff30" stroke-width=2 /><circle id=sund r=5 cx=8 cy=38 fill="#ffd27a"/></svg><small id=tmr>4:30</small></div>
 <div id=hr><button id=bp aria-label=Pause>❚❚</button></div>
 <div id=tail><b id=tln>0</b><span> fish</span><span id=kys></span><small id=tsp>8 m/s</small></div>
 <div id=ret></div><div id=wrn>!</div><div id=nxr><i>➤</i><small></small></div><div id=lbls></div><div id=pops></div>
 <div id=hint></div><div id=flash></div>
 <div id=tc class=${TOUCH ? '' : 'hide'}><div id=joy class=hide><i id=knob></i></div><button id=bflare>HOVER</button></div>
</div>
<div id=menu class=scr>
 <h1>LUMEN TIDE</h1><h2>a manta, a shoal of light, a setting sun</h2>
 <p id=ld>Shaping the seabed…</p>
 <p id=msea style="margin:.2em 0 .8em;color:#bfe;font-size:14px;opacity:.9"></p>
 <div class=col id=mm><button id=mplay>Play</button><button id=mfree>Endless swim</button><button id=mlev>Dives</button><button id=mswim>Swimmers &amp; skins</button><div class=row><button id=mbest>Best dives</button><button id=mach>Achievements</button></div><button id=mhow>How to play</button><button id=mset>Settings</button></div>
 <div id=dly></div>
</div>
<div id=sdb></div><div id=toast></div>
<div id=swim class="scr hide"><h2>Swimmers &amp; skins</h2><p id=swsd class=small></p><div id=swl></div><button id=swb>Back</button></div>
<div id=best class="scr hide"><h2>Best dives</h2><div id=bstt class=row></div><label class=small>Swimmer <select id=bsf><option value=-1>All</option><option value=0>Manta</option><option value=1>Shellback</option><option value=2>Sailfin</option></select></label><div id=bstl></div><button class=back>Back</button></div>
<div id=achs class="scr hide"><h2>Achievements</h2><p id=achn class=small></p><div id=achl></div><button class=back>Back</button></div>
<div id=levels class="scr hide"><h2>Choose a dive</h2><button id=lsw></button><div id=lvl></div><button class=back>Back</button></div>
<div id=how class="scr hide"><h2>How to play</h2><div class=txt>
<ol class=steps>
<li><b>GATHER</b> Your manta swims forward by itself; you steer it anywhere across the open seabed. Swim into glowing gold fish and they join your tail. <b>Every fish makes you faster</b>, and the faster you go, the wider you turn.</li>
<li><b>CASH IN</b> Fly through a ring to cash your tail in. A tail of <i>n</i> fish pays 1+2+…+<i>n</i>: 10 fish pay 55, 20 pay 210, 40 pay 820. Gold rings pay double. <b>Every ring works once</b>: it bursts after it pays out. After a cash-in you are slow again.</li>
<li><b>DON'T GET CUT</b> Rock pillars, stone gates, ruins, floating isles and jellies <b>cut</b> the tail where they touch it, and so does crossing your own tail. The cut fish scatter: grab them back within a few seconds.</li>
</ol>
<p><b>Clean streak:</b> each cash-in without a cut since the last one raises your multiplier (×1.5, ×2 … up to ×3). <b>Graze:</b> skim close past rock or a jelly without touching it to win a free fish.</p>
<p><b>EXPLORE:</b> each dive hides grottos inside the rock mesas, each with a ×4 ring and a <b>secret pearl</b> (+500). Some are locked: a <span style=color:#6ff>cyan</span> key fish lifts a dark veil, a <span style=color:#ffd24a>gold</span> key fish opens a stone door, and a <span style=color:#d9a0ff>violet</span> key fish makes jellies harmless. Key fish ride in your tail: a cut or a cash-in sends them swimming home. The map (top right) marks what you have found.</p><p>Hold <b>HOVER</b> to slow right down and turn tight. The seabed and the mesa walls are soft: you just glide along them.</p>
<p><b>SWIMMERS:</b> unlock the <b>Shellback</b> (slower, its shell blocks one cut every 25 s) and the <b>Sailfin</b> (fast; DASH replaces HOVER and rings passed mid-Dash pay ×1.5) with Sand Dollars from runs, daily objectives and achievements.</p>
<p><b>Win:</b> fill the song meter to the first pearl before the sun sets (6:00). More pearls for more points.</p>
<p class=small>${TOUCH ? '<b>Touch:</b> drag anywhere to aim (the manta turns toward the white reticle). Prefer a stick? Settings → Touch controls → Joystick. HOVER to slow down and turn tight.' : '<b>Mouse:</b> click the game to capture the mouse, then move it to aim (the manta turns toward the white reticle). Hold the right button to hover (slow down and turn tight).<br><b>Keys:</b> A/D or ←/→ turn, W/S or ↑/↓ climb/dive, hold Space or Shift to hover. R restarts the dive, Esc/P pauses.'}</p></div><button class=back>Back</button></div>
<div id=sets class="scr hide"><h2>Settings</h2><div class=txt>
<label>Graphics <select id=sq><option value=0>Low</option><option value=1>Medium</option><option value=2>High</option></select></label>
<label>Device profile <select id=spf><option value=auto>Auto</option><option value=phone>Phone (light)</option><option value=pc>PC</option></select></label>
<small id=spn></small>
<label>Music <input id=smu type=range min=0 max=1 step=.05></label>
<label>Effects <input id=ssf type=range min=0 max=1 step=.05></label>
<label>Aim sensitivity <input id=sse type=range min=.4 max=2 step=.1></label>
<label>Invert climb (down = climb) <input id=sin type=checkbox></label>
<label>Touch controls <select id=stc><option value=0>Drag to aim</option><option value=1>Joystick (left) + drag (right)</option></select></label>
<label>Boiling Ink motion <select id=sim><option value=0>Full</option><option value=1>Slow</option><option value=2>Still</option></select></label>
<label>Hover button <select id=sft><option value=0>Hold</option><option value=1>Toggle (press once)</option></select></label>
<label>Game speed <select id=sgs><option value=1>100%</option><option value=0.75>75%</option><option value=0.5>50% (relaxed)</option><option value=0.25>25% (slow motion)</option></select></label>
<small id=sqn></small></div><button class=back>Back</button></div>
<div id=card class="scr hide"><h2 id=ct></h2><div id=cs></div><div id=cst></div><div class=col id=cb></div></div>
<div id=load class="scr hide"><h2 id=ldt>Shaping the seabed…</h2></div>`;
document.body.appendChild(ui);
const css = document.createElement('style');
css.textContent = `#sdb{position:absolute;right:12px;top:10px;font:600 16px system-ui;color:#ffe9a0;text-shadow:0 0 6px #000;pointer-events:none}#hud:not(.hide)~#sdb{display:none}
#toast{position:absolute;left:50%;top:6px;transform:translateX(-50%);padding:5px 14px;border-radius:14px;background:#03222ecc;border:1px solid #ffe9a055;color:#ffe9a0;font-size:14px;opacity:0;transition:opacity .3s;pointer-events:none;z-index:5;white-space:nowrap}
.row{display:flex;flex-wrap:wrap;justify-content:center}#mm .row button{min-width:0}
#dly{margin-top:14px;max-width:420px;width:92%;text-align:left;background:#00202ccc;border:1px solid #7ee8ff33;border-radius:14px;padding:8px 12px;font-size:14px}#dly>small{display:block;opacity:.8;margin-top:4px}.dob{position:relative;margin:6px 0;padding-right:34px}.dob span{display:block}.dob i{display:block;height:4px;border-radius:2px;background:linear-gradient(90deg,#ffe28a var(--f),#ffffff22 var(--f));margin:3px 0}.dob small{opacity:.75}.dob.done{opacity:.6}#ui .dob .rr{position:absolute;right:0;top:0;min-width:0;padding:2px 9px;margin:0}
#swl{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;max-width:900px;width:100%}.swc{background:#00202ccc;border:1px solid #7ee8ff33;border-radius:14px;padding:10px;text-align:left}.swc.on{border-color:#ffe9a0;box-shadow:0 0 12px #ffe9a044}.swc>b{font:400 20px Georgia,serif;color:#ffe9b8}.swc>small{display:block;opacity:.85;margin:4px 0 6px}.sks{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px}#ui .sk{min-width:0;margin:0;padding:0;height:62px;border-radius:10px;display:flex;align-items:flex-end;justify-content:center;border:2px solid #ffffff22}#ui .sk small{background:#000a;border-radius:6px;padding:1px 4px;font-size:10px;line-height:1.15;margin-bottom:3px}#ui .sk.on{border-color:#ffe9a0}
#bstl table{border-collapse:collapse;margin:8px auto;font-size:14px;background:#00202ccc;border-radius:10px}#bstl td,#bstl th{padding:4px 10px;text-align:left}#bstl th{color:#bfe;font-weight:500}#ui .tab{min-width:0;padding:6px 12px}#ui .tab.on{background:#12607a}
#achl{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px;max-width:900px;width:100%}.ach{background:#00202cb0;border-radius:10px;padding:6px 10px;text-align:left;opacity:.55}.ach.got{opacity:1;border:1px solid #ffe9a055}.ach small{display:block;opacity:.8}
#ui #bflare.cool{opacity:.45}
#ui{position:fixed;inset:0;font:15px/1.4 system-ui,sans-serif;color:#dff;user-select:none;-webkit-user-select:none;touch-action:none}
#ui button{font:inherit;color:#eff;background:#0a3a4ccc;border:1px solid #7ee8ff66;border-radius:22px;padding:10px 22px;margin:5px;min-width:170px;cursor:pointer;backdrop-filter:blur(6px)}
#ui button:hover:not(:disabled){background:#12607acc}#ui button:disabled{opacity:.45}
.scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;background:radial-gradient(#0000,#001018b8);text-align:center;padding:16px;box-sizing:border-box;overflow:auto}
#ui .scr>:first-child{margin-top:auto}#ui .scr>:last-child{margin-bottom:auto}
.hide{display:none!important}.col{display:flex;flex-direction:column;align-items:center}
h1{font:300 clamp(30px,8vw,70px)/1 Georgia,serif;letter-spacing:.16em;margin:0;color:#ffe9b8;text-shadow:0 0 24px #fc6}h2{font:300 clamp(16px,3.2vw,24px) Georgia,serif;letter-spacing:.08em;margin:8px 0 16px;color:#bfe}
.txt{max-width:600px;text-align:left;background:#00202ccc;border-radius:14px;padding:6px 18px}.txt label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0;min-width:min(420px,80vw)}
#ui select{font:inherit;color:#eff;background:#0a3a4c;border:1px solid #7ee8ff66;border-radius:10px;padding:6px 8px;width:55%}#ui input[type=range]{width:55%;accent-color:#6ef0ff}#ui input[type=checkbox]{width:22px;height:22px;accent-color:#6ef0ff}
.steps{padding-left:0;list-style:none;counter-reset:s;margin:8px 0}.steps li{counter-increment:s;margin:10px 0;padding-left:34px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;top:0;width:24px;height:24px;border-radius:50%;background:#b0802a;text-align:center;font-weight:700;line-height:24px;color:#fff}.steps b:first-child{display:block;letter-spacing:.15em;color:#ffd98a;font-size:13px}.small{font-size:13px;opacity:.9}
#lvl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;max-width:860px;width:100%}#lvl button{min-width:0;border-radius:14px;padding:14px}#lvl button.cpl{border-color:#7fffe0;box-shadow:0 0 14px #7fffe055}.cpl{color:#7fffe0}#rgs{display:block;font-size:13px;color:#e8f6ff}
#hud>div,#hud>button{position:absolute}#hud div{position:absolute}
#sc{left:12px;top:10px;text-shadow:0 0 6px #000}#scv{font:600 28px/1 system-ui;color:#fff;font-variant-numeric:tabular-nums}#mtr{position:relative!important;width:min(40vw,240px);height:9px;margin-top:6px;border-radius:5px;background:#0009;border:1px solid #fff4;overflow:visible}#mfill{display:block;height:100%;width:0;border-radius:5px;background:linear-gradient(90deg,#5cf,#ffe28a)}#mtr s{position:absolute;top:-4px;width:3px;height:17px;margin-left:-2px;background:#ffe9b8;border-radius:2px;box-shadow:0 0 6px #fc6}#mtx{display:block;font-size:12px;opacity:.85}#stk{display:block;font:700 15px system-ui;color:#9ff}#sec{display:block;font-size:13px;color:#e8f6ff}#mleg span{display:inline-block;margin:0 5px;white-space:nowrap}#mleg b{margin-right:2px}#mleg{position:absolute;right:10px;top:262px;width:200px;font:11px system-ui;color:#cde;text-align:center;opacity:.8;text-shadow:0 0 4px #000}#mmap{position:absolute;right:10px;top:56px;width:200px;height:200px;border-radius:50%;border:1px solid #9ef6;background:#0006;opacity:.92}#kys{margin-left:8px;font-size:22px;letter-spacing:2px}
@media (max-width:700px){#mmap{width:120px;height:120px}#mleg{display:none}}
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
#hud.free #sc,#hud.free #sun,#hud.free #tail{display:none!important}#hud.dim #mmap,#hud.dim #mleg,#hud.dim #sc,#hud.dim #sun,#hud.dim #hr,#hud.dim #tail,#hud.dim #lbls,#hud.dim #tc,#hud.dim #hint{display:none!important}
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
function setVol() { if (!AU.ctx) return; const m = CG.mute ? 0 : 1; AU.mus.gain.value = ST.music * .55 * m; AU.sfx.gain.value = ST.sfx * .8 * m; }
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
// a humpback-style call: 1-2 short rising and falling moans with vibrato and a whistling overtone; returns its length in seconds
function whaleSong(vol) { const c = AU.ctx; if (!c) return 0; const t0 = c.currentTime + .05; let t = t0; const n = Math.random() < .55 ? 1 : 2;
  for (let k = 0; k < n; k++) { const d = 1.1 + Math.random() * .7, f0 = 170 + Math.random() * 130, pk = f0 * (1.45 + Math.random() * .8), f1 = f0 * (.65 + Math.random() * .3);
    const o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain();
    o.type = 'sawtooth'; o2.type = 'sine'; for (const [x, m] of [[o, 1], [o2, 2]]) { x.frequency.setValueAtTime(f0 * m, t); x.frequency.linearRampToValueAtTime(pk * m, t + d * .45); x.frequency.linearRampToValueAtTime(f1 * m, t + d); }
    lfo.frequency.value = 4.5 + Math.random() * 2.5; lg.gain.value = f0 * .03; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1700, t + d * .45); lp.frequency.linearRampToValueAtTime(450, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * .25); g.gain.linearRampToValueAtTime(vol * .8, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); g2.gain.value = .3;
    o.connect(lp); lp.connect(g); o2.connect(g2); g2.connect(g); g.connect(AU.sfx); for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + d + .1); }
    t += d + .2 + Math.random() * .3; }
  return t - t0; }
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
  whale(v) { return whaleSong(v == null ? .24 : v); },
  pearl(i) { [0, 4, 7, 12].forEach((n, j) => bell(n + i * 2, j * .09, .2, 3)); },
  warn() { bell(-5, 0, .2, 2.5, 1); },
  win() { [0, 4, 7, 11, 14, 19].forEach((n, i) => bell(n, i * .12, .2, 3.5)); },
  lose() { [12, 9, 7, 4, 0].forEach((n, i) => bell(n - 12, i * .28, .2, 3, 1)); }
};
// generative score: a 4-bar progression with bass, arpeggio, melody and drums that build as your tail grows
const BPM = 88, S16 = 60 / BPM / 4;
const PROGR = [[0, [0, 4, 7, 11, 14]], [-3, [0, 3, 7, 10, 14]], [-7, [0, 4, 7, 11, 18]], [-5, [0, 5, 7, 10, 14]]], PROGB = [[0, [0, 4, 7, 11, 14]], [-4, [0, 4, 7, 11, 14]], [-2, [0, 4, 7, 10, 14]], [-5, [0, 5, 7, 10, 14]]];  // two progressions alternate every four bars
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
  const st = MS.step % 16, bar = MS.bar % 4, [root, ch] = ((MS.bar >> 2) % 2 ? PROGB : PROGR)[bar], L = MS.lay;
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
  MS.lay = G.st !== 'play' ? 0 : D.free ? 1 : G.n >= 18 || G.v > 22 ? 2 : G.n >= 5 ? 1 : 0;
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
const TF = new Float32Array(MAXT * 3), TT = new Uint8Array(MAXT), TJ = new Float32Array(MAXT), LF = new Float32Array(MAXL * 8); let nL = 0;
// key fish ride in the tail: TT[i] = key index + 1 (0 = ordinary glowfish)
function keyIn(t) { for (let i = 0; i < G.n; i++) if (TT[i] && KEYS[TT[i] - 1].t === t) return i; return -1; }
function dropTail(i) { TF.copyWithin(i * 3, i * 3 + 3, G.n * 3); TT.copyWithin(i, i + 1, G.n); G.n--; TT[G.n] = 0; }
function loseKeys(k) { for (let i = k; i < G.n; i++) if (TT[i]) { const K2 = KEYS[TT[i] - 1]; if (K2.taken === 1) K2.taken = 0; TT[i] = 0; } }  // LF: x,y,z,vx,vy,vz,age,mode(0 loose,1 flying)
function addLoose(x, y, z, vx, vy, vz, mode) { if (nL >= MAXL) return; const o = nL * 8; LF[o] = x; LF[o + 1] = y; LF[o + 2] = z; LF[o + 3] = vx; LF[o + 4] = vy; LF[o + 5] = vz; LF[o + 6] = 0; LF[o + 7] = mode; nL++; }
function killLoose(i) { nL--; if (i !== nL) LF.copyWithin(i * 8, nL * 8, nL * 8 + 8); }
const sp = () => swim().base + Math.min(G.n, 40) * swim().per;  // per-swimmer base speed and gain per fish
const fwd = [0, 0, 1];

// ------------------------------------------------------------------ collisions (analytic hard objects; the terrain is soft)
function primDist(p, x, y, z) {
  const lx0 = x - p.x, ly = y - p.y, lz0 = z - p.z;
  const lx = lx0 * p.c - lz0 * p.s, lz = lx0 * p.s + lz0 * p.c;
  if (p.k === 5) { const by = p.b0 + 64, bx = p.b2, py = ly + 64, t = clamp((lx * bx + py * by) / (bx * bx + by * by), 0, 1); return Math.hypot(lx - bx * t, py - by * t, lz) - p.b1; }
  if (p.k === 1) { const cx = clamp(lx, -p.b0, p.b0); let e = Math.hypot(lx - cx, ly, lz) - p.b1; for (const sx of [-p.b0, p.b0]) { const cy2 = clamp(ly, -50, 0); e = Math.min(e, Math.hypot(lx - sx, ly - cy2, lz) - p.b1 * 1.4); } return e; }
  if (p.k === 4) return Math.hypot(Math.hypot(lx, ly) - p.b0, lz) - p.b1 - .25;
  if (p.k === 6) { const cy = y - p.y; const e1 = Math.max(Math.hypot(lx, lz) - p.b1, Math.abs(cy - p.b0 * .5) - p.b0 * .5); const qx = Math.abs(lx) - p.b1 * 1.35, qy = Math.abs(cy - p.b0) - .35, qz = Math.abs(lz) - p.b1 * 1.35;
    const e2 = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); return Math.min(e1, e2); }
  if (p.k === 3) { const qx = Math.abs(lx) - p.b0, qy = Math.abs(ly) - p.b1, qz = Math.abs(lz) - p.b2; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .15; }
  if (p.k === 2) { const ey = ly < 0 ? .55 : 1; return (Math.hypot(lx / p.b0, ly * ey / p.b1, lz / p.b2) - 1) * Math.min(p.b0, p.b1, p.b2) - .3; }
  return 99;
}
function caveDist(x, y, z) { let d = 99; for (const c of CAVES) for (let j = 0; j < 3; j++) { const a = c[j], b = c[j + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); const e = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - a[3]; if (e < d) d = e; } return d; }
var HDI = -1;  // which obstacle hardDist last found nearest (grazes count once per obstacle)
function hardDist(x, y, z) {
  let d = 99; for (let i = 0; i < PRM.length; i++) { const p = PRM[i]; if (Math.abs(p.x - x) > 30 || Math.abs(p.z - z) > 30) continue; const e = primDist(p, x, y, z); if (e < d) { d = e; HDI = i; } }
  if (!G.violet) for (let i = 0; i < JEL.length; i++) { const j = JEL[i]; if (Math.abs(j.x - x) > 6 || Math.abs(j.z - z) > 6) continue; const e = Math.min(Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - clamp(y, j.y - 4, j.y), j.z - z) - .55); if (e < d) { d = e; HDI = 1000 + i; } }
  if (D.whale) { // whale body: a capsule along its heading
    const hx = G.wdx, hz = G.wdz, px = x - G.whx, py = y - G.why, pz = z - G.whz, t = clamp(px * hx + pz * hz, -7, 7); const e = Math.hypot(px - hx * t, py, pz - hz * t) - 2.3; if (e < d) d = e; }
  if (D.free && CSYS.length) { const e = spikeDist(x, y, z); if (e < d) { d = e; HDI = 6000 + (Math.floor(x / 6) & 255) * 256 + (Math.floor(z / 6) & 255); } }
  if (SHIPB) { const lx0 = x - SHIPB.x, lz0 = z - SHIPB.z, c = Math.cos(SHIPB.yaw), s = Math.sin(SHIPB.yaw), along = lx0 * s + lz0 * c, side = lx0 * c - lz0 * s;
    const qa = Math.abs(along) - 17, qs = Math.abs(side) - 4.2, qy = Math.abs(y - SHIPB.y - 1) - 4; const e = Math.hypot(Math.max(qa, 0), Math.max(qs, 0), Math.max(qy, 0)) + Math.min(Math.max(qa, qs, qy), 0); if (e < d) d = e; }
  return d;
}
// the renderer's hash, so stalactites and stalagmites collide exactly where they are drawn
const hu = x => { let v = (Math.imul(x >>> 0, 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22) ^ v) >>> 0; };
const h3 = (x, y, z) => hu((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) * 2.3283064e-10;
function spikeDist(x, y, z) {
  let dc = 99, bx = 0, by = 0, bz = 0, br = 1;
  for (const C of CSYS) { if (Math.hypot(x - C.x, y - C.y, z - C.z) > C.R + 42) continue;
    for (const q of C.segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ex + py * ey + pz * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4), 0, 1), cx = ax + ex * t, cy = ay + ey * t, cz = az + ez * t;
      let e, r; if (q[3] < 0) { const R = -q[3]; r = -q[7]; e = (Math.hypot(x - cx, (y - cy) * R / r, z - cz) - R) * (r / R); } else { r = q[3] + (q[7] - q[3]) * t; e = Math.hypot(x - cx, y - cy, z - cz) - r; }
      if (e < dc) { dc = e; bx = cx; by = cy; bz = cz; br = r; } } }
  const av = 1.7 * br - 9; if (dc > 3.5 || av < 3) return 99;  // spikes only where there is at least 9 m of headroom left
  const ix = Math.floor(x / 2.6), iz = Math.floor(z / 2.6), hs = h3(ix, iz, 77), ccx = (ix + .5 + (h3(ix, iz, 5) - .5) * 1.1) * 2.6, ccz = (iz + .5 + (h3(ix, iz, 9) - .5) * 1.1) * 2.6;
  const rad = (.35 + .6 * h3(ix, iz, 13)) * Math.max(1, br / 6), L = Math.min(br * (.3 + .55 * hs), av * .62), top = by + br * .85, bot = by - br * .85, q = Math.hypot(x - ccx, z - ccz), sh = A && A.hS ? A.hS(ccx, ccz, 1) : 0; let d = 99;
  if (hs > .4 && top + 1.6 < sh) { const tt = clamp((top - y) / L, 0, 1); d = Math.min(d, Math.max(q - rad * (1 - tt) - .05, y - top - 1.5, top - L - y) * .6); }
  if (hs < .65 && bot - 1.6 < sh) { const L2 = Math.min(L * .55, av * .38), tt = clamp((y - bot) / L2, 0, 1); d = Math.min(d, Math.max(q - rad * 1.25 * (1 - tt) - .05, bot - 1.5 - y, y - bot - L2) * .6); }
  return d;
}
function sdfT(g, x, y, z) { // toroidal 32 m blocks streamed from the renderer
  const gx = x / 2, gz = z / 2, gy = clamp((y + 64) / 2, 0, 31.999), ix = Math.floor(gx), iz = Math.floor(gz), iy = gy | 0, fx = gx - ix, fy = gy - iy, fz = gz - iz, S = g.a, K = g.k;
  let r = 0;
  for (let c = 0; c < 8; c++) { const a = ix + (c & 1), b = iy + ((c >> 1) & 1), e = iz + (c >> 2), kx = a >> 4, kz = e >> 4, s = (kx & 7) + ((kz & 7) << 3);
    if (K[s * 2] !== kx || K[s * 2 + 1] !== kz) return 99;
    r += S[s * 8448 + (a & 15) + 16 * (b + 33 * (e & 15))] * ((c & 1) ? fx : 1 - fx) * ((c & 2) ? fy : 1 - fy) * ((c & 4) ? fz : 1 - fz); }
  return r;
}
function sdf(x, y, z) { // soft terrain (collision grid window from the renderer)
  const g = A && A.gw, S = g && g.a; if (!S) return 99; if (g.tor) return sdfT(g, x, y, z); const N = g.n;
  let gx = (x - g.ox) / g.c, gy2 = (y + 64) / 2, gz = (z - g.oz) / g.c; if (gx < 0 || gz < 0 || gx > N - 1.001 || gz > N - 1.001) return 99; gy2 = clamp(gy2, 0, 31.999);
  const ix = gx | 0, iy = gy2 | 0, iz = gz | 0, fx = gx - ix, fy = gy2 - iy, fz = gz - iz, i = ix + N * (iy + 33 * iz), sz = N * 33;
  const a = S[i] * (1 - fx) + S[i + 1] * fx, b = S[i + N] * (1 - fx) + S[i + N + 1] * fx, c = S[i + sz] * (1 - fx) + S[i + sz + 1] * fx, d = S[i + sz + N] * (1 - fx) + S[i + sz + N + 1] * fx;
  return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
}

// ------------------------------------------------------------------ flow
let pendingDive = null;
function profBench() { if (PHONE_RES || LS.get('profAuto', null) || (ST.prof && ST.prof !== 'auto') || !A.gpuBench) return;  // phone screens stay on Phone; no benchmark
  setTimeout(async () => { if (G.st !== 'menu' || ST.q > 0 && A.profile() === 'pc') return;  // only on the menu, and not when the player picked a higher PC quality
    const cur = A.profile(), r = await A.gpuBench(cur === 'phone' ? 3 : 1, 90); let pick = cur;
    if (cur === 'phone' && r.median < 21) pick = 'pc';         // still ~50 fps while drawing the scene 3x over: PC detail will hold up
    else if (cur === 'pc' && r.median > 28) pick = 'phone';    // under ~36 fps at PC low: the light renderer will be smoother
    LS.set('profAuto', { pick, ms: +r.median.toFixed(1), was: cur });
    if (pick !== cur && G.st === 'menu') { const l = $('#ld'); l.innerHTML = 'This device suits <b>' + (pick === 'pc' ? 'PC' : 'Phone') + '</b> graphics. '; const b = document.createElement('button'); b.textContent = 'Switch now'; b.onclick = () => location.reload(); l.appendChild(b); } }, 4500); }
async function startDive(i) { endlessSubmit();
  if (!A) { pendingDive = i; G.st = 'loading'; scr('#load'); $('#ldt').textContent = 'Waking the sea… (first start compiles the graphics, it is much quicker next time)'; return; }
  G.di = i; if (worldDive !== i || !worldFull) { G.st = 'loading'; cgTick(); cg('loadingStart'); scr('#load'); $('#ldt').textContent = 'Shaping ' + DIVES[i].n + '…'; G.regenning = 1;
    const g = buildGMAP(i); const r = await A.regen(g, 0, 0); A.hS = r.hS; A.SDG = r.SDG; worldDive = i; worldFull = true; G.regenning = 0; cg('loadingStop'); } else buildDive(i);
  D = DIVES[i];
  populate(); if (!D.free) { PROG.rtot[G.di] = RINGS.length; saveProg(); } G.rDone = 0; G.cplTold = diveDone(G.di); for (const gt of GROT) { gt.open = gt.lock === 0; gt.seen = 0; gt.pearl = !D.free; } for (const L of LMK) L.told = 0; TT.fill(0); G.secrets = 0;
  G.x = 0; G.z = 0; G.y = Math.min(-10, gy(0, 0) + 12); G.yaw = rnd() * TAU; G.vy = 0; drawMapBase(); if (D.free) { whaleSpawn(WHL[0], true); whaleSpawn(WHL[1], true); MG.on = 0; MG.cd = 25; MNT.forEach(m => m.on = 0); }
  swimStart(); G.hsDone = 0;
  G.n = 0; G.whth = 0; G.cutEv = 0; G.cutCd = 0; G.warn = 0; G.streak = 0; G.graze = 99; G.grazeCd = 0; G.grazes = 0; G.score = 0; G.cuts = 0; G.cash = 0; G.biggest = 0; G.pearls = 0; G.t = 0; G.v = 12; G.flare = 0; G.stun = 0; G.hurtT = 0; G.warned = 0; G.dist = 0; nL = 0; G.whth = 0;
  for (let k = 0; k < nW; k++) WS[k] = 0;
  crumbReset(); for (let k = 0; k < MAXT; k++) { TF[k * 3] = G.x; TF[k * 3 + 1] = G.y; TF[k * 3 + 2] = G.z; }
  CP[0] = G.x - Math.sin(G.yaw) * 9; CP[1] = G.y + 3; CP[2] = G.z - Math.cos(G.yaw) * 9;
  hudShow(true); updHud(true); hint('', 0);
  G.st = 'intro'; const T = D.T; $('#hud').classList.toggle('free', !!D.free);
  if (D.free) { card(D.n + ' · ' + SEA_NAME, `<p class=small style="color:#bfe">Today's sea, ${SEA_DATE}. Tomorrow the tide brings a new one.</p><p>${D.intro}</p>`, '', [['Swim!', () => { G.st = 'play'; G.aimY = G.yaw; G.aimP = 0; G.aimT = 0; lockPointer(); }], ['Main menu', menu]]); return; }
  card((i + 1) + '. ' + D.n, `<p>${D.intro}</p><p class=small>Pearls at <b>${T[0]}</b> · ${T[1]} · ${T[2]} points. Reach the first pearl before the sun sets.</p>`, '',
    [['Swim!', () => { G.st = 'play'; G.aimY = G.yaw; G.aimP = 0; G.aimT = 0; lockPointer(); tutStart(); }]]);
}
function ringFilled() { if (D.free) return; const i = G.di; G.rDone = ringsDone(); if (G.rDone > (PROG.rings[i] || 0)) { PROG.rings[i] = G.rDone; saveProg(); } checkComplete(); }
function checkComplete() { if (D.free || G.cplTold) return; const i = G.di, T = D.T;  // this run's progress folded into the saved best, mid-dive
  const p = G.score >= T[2] ? 3 : 0, ok = Math.max(PROG.pearls[i], p) >= 3 && Math.max(PROG.rings[i] || 0, G.rDone) >= RINGS.length && Math.max(PROG.secrets[i] || 0, G.secrets) >= GROT.length;
  if (ok) { G.cplTold = 1; pop('✦ DIVE COMPLETE', '#7fffe0', 1); SFX.pearl(2); } }
function finish() {
  G.st = 'end'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); hint('', 0); const T = D.T, pearls = G.score >= T[2] ? 3 : G.score >= T[1] ? 2 : G.score >= T[0] ? 1 : 0, win = pearls > 0, i = G.di;
  if (win) { PROG.pearls[i] = Math.max(PROG.pearls[i], pearls); SFX.win(); } else SFX.lose();
  const nb = G.score > PROG.best[i]; PROG.best[i] = Math.max(PROG.best[i], G.score); PROG.secrets[i] = Math.max(PROG.secrets[i] || 0, G.secrets); PROG.rings[i] = Math.max(PROG.rings[i] || 0, G.rDone); saveProg(); const cpl = diveDone(i); const mx = metaFinish(pearls);
  const stats = `<p><b style="font-size:26px">${G.score}</b> points${nb && G.score ? ' · new best!' : ''}<br><small>${G.cash} cash-in${G.cash === 1 ? '' : 's'} · longest tail ${G.biggest} · ${G.grazes} graze${G.grazes === 1 ? '' : 's'} · ${G.cuts} cut${G.cuts === 1 ? '' : 's'}<br>rings filled: ${G.rDone} of ${RINGS.length} · secret pearls found: ${G.secrets} of ${GROT.length}</small></p>` + mx + (cpl ? '<p style="color:#7fffe0"><b>✦ Dive complete</b>: all three pearls, every ring and every secret.</p>' : `<p class=small style="color:#bfe">To complete this dive: ${[PROG.pearls[i] < 3 ? 'all three pearls' : '', PROG.rings[i] < RINGS.length ? 'fill every ring (best ' + PROG.rings[i] + '/' + RINGS.length + ')' : '', (PROG.secrets[i] || 0) < GROT.length ? 'find every secret (best ' + (PROG.secrets[i] || 0) + '/' + GROT.length + ')' : ''].filter(Boolean).join(' · ')}</p>`);
  if (win) card(i === 2 ? 'The whale sings with you' : 'Sunset', stats + (i === 2 ? '<p>All three dives done. Chase three pearls everywhere, or take a Free Swim.</p>' : ''), '◆'.repeat(pearls) + '◇'.repeat(3 - pearls),
    i < 2 ? [['Next dive', () => startDive(i + 1)], ['Retry', () => startDive(i)], ['Main menu', menu]] : [['Retry', () => startDive(i)], ['Main menu', menu]]);
  else card('The sun has set', stats + `<p>You needed <b>${T[0]}</b>. Payouts grow fast with tail length: one 40-fish cash-in (820) is worth more than ten 8-fish ones (360). Skip a ring to keep growing.</p>`, '', [['Try again', () => startDive(i)], ['Main menu', menu]]);
}
const fmt = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------ tutorial hints (event driven, first dive or first time)
let hintT = 0, tut = 0;
function hint(t, d) { const h = $('#hint'); if (!t) { h.style.opacity = 0; hintT = 0; return; } h.textContent = t; h.style.opacity = 1; hintT = d; }
function tutStart() { tut = G.di === 0 && !PROG.tutDone ? 1 : 64 | 128 | 256 | 5; if (G.di === 0) { PROG.tutDone = 1; saveProg(); }
  if ((tut & 63) === 1) hint(TOUCH ? 'Drag on the right side to steer toward the reticle (or use the stick on the left). Swim into the glowing fish.' : 'Click, then move the mouse to steer toward the reticle (or A/D to turn, W/S to climb/dive). Swim into the glowing fish.', 8);
  else if (G.di === 1) { hint((ST.ft ? 'Press' : 'Hold') + ' HOVER (' + (TOUCH ? 'button' : 'Space') + ') to turn tight through the stone gates.', 6); $('#bflare').classList.add('pulse'); setTimeout(() => $('#bflare').classList.remove('pulse'), 8000); }
  else hint(D.intro.split('.').slice(0, 2).join('.') + '.', 7); }
function tutEvent(e) { if (D.free) return;
  if (!tut) return;
  if (e === 'join' && (tut & 63) === 1 && G.n >= 3) { tut = (tut & ~63) | 2; hint('Every fish makes you faster. Fly through a ring to cash in your tail.', 6); }
  else if (e === 'cash' && (tut & 63) <= 3) { tut = (tut & ~63) | 4; hint('Bigger tails pay far more: 10 fish = 55, 30 fish = 465. Try skipping a ring.', 6); }
  else if (e === 'cut' && (tut & 63) < 5) { tut = (tut & ~63) | 5; hint('Cut! The scattered fish blink: grab them back quickly. Cuts also reset your clean streak.', 5); }
  else if (e === 'key' && !(PROG.keyTip)) { PROG.keyTip = 1; saveProg(); hint('A key fish joined your tail. Keep it safe: a cut or a cash-in sends it home. Find the lock it opens.', 6); }
  else if (e === 'warn' && !(tut & 256)) { tut |= 256; hint('A red ! means your line is about to hit rock: move the reticle away, or HOVER to slow down and turn tighter.', 5); }
  else if (e === 'streak' && !(tut & 64)) { tut |= 64; hint('Clean streak! Every cash-in without a cut raises the multiplier, up to ×3.', 5); }
  else if (e === 'graze' && !(tut & 128)) { tut |= 128; hint('Graze! Skimming close past rock or a jelly without touching adds a fish.', 4); }
}

// ------------------------------------------------------------------ input
let flareTog = false, joyId = -1, jx0 = 0, jy0 = 0, glId = -1, gx0 = 0, gy0 = 0, mouseDown = false, flareTouch = false, joyX = 0, joyY = 0;
addEventListener('keydown', e => { auInit(); K[e.code] = 1;
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !$('#card').classList.contains('hide')) { const b = $('#cb button'); if (b) { e.preventDefault(); b.click(); return; } }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (e.target && e.target.closest && e.target.closest('select,input')) return; if (G.st === 'pause' && !$('#sets').classList.contains('hide')) { togglePause(); togglePause(); return; } togglePause(); }
  if (e.code === 'KeyR' && G.st === 'play' && !e.repeat) startDive(G.di);
  if (e.code === 'Space') e.preventDefault();
  if (!ST.free && G.st === 'play' && !e.repeat) { const n = { KeyA: [2.5, 0], ArrowLeft: [2.5, 0], KeyD: [-2.5, 0], ArrowRight: [-2.5, 0], KeyW: [0, 2.5], ArrowUp: [0, 2.5], KeyS: [0, -2.5], ArrowDown: [0, -2.5] }[e.code]; if (n) { G.tw = clamp(G.tw + n[0], -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty + n[1] * (ST.inv ? -1 : 1), G.fln + 1.8, -9); } }
  if (ST.ft && G.st === 'play' && !e.repeat && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) flareTog = !flareTog; });
addEventListener('keyup', e => { K[e.code] = 0; });
let gJ = 0, lJ = 0, cJ = 0, PHOTO = null; addEventListener('keydown', e => { if (e.code === 'KeyX' && e.ctrlKey && e.shiftKey && G.st === 'play' && D.free) { e.preventDefault(); mantaSpawn(true); MG.by = Math.max(-24, Math.min(-10, G.y)); MG.y = MG.by; MNT.forEach(m => m.y = MG.y); return; }
  if ((e.code === 'KeyI' || e.code === 'KeyM') && e.ctrlKey && e.shiftKey && G.st === 'play' && D.free) { e.preventDefault(); const I = findIsland(G.x, G.z); if (!I) return; const a = Math.atan2(G.x - I[0], G.z - I[1]); G.x = I[0] + Math.sin(a) * (I[2] + 120); G.z = I[1] + Math.cos(a) * (I[2] + 120); G.y = -14; G.yaw = a + Math.PI; G.aimY = G.yaw; G.aimP = 0; }
  if (e.code === 'KeyC' && e.ctrlKey && e.shiftKey && G.st === 'play' && CSYS.length) { const C = CSYS[cJ++ % CSYS.length], q = C.segs[1] || C.segs[0]; G.x = q[0]; G.y = q[1]; G.z = q[2]; G.yaw = Math.atan2(q[4] - q[0], q[6] - q[2]); G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } if (e.code === 'KeyK' && e.ctrlKey && e.shiftKey && G.st === 'play') { G.x += Math.sin(G.yaw) * 700; G.z += Math.cos(G.yaw) * 700; G.y = -24; e.preventDefault(); } if (e.code === 'KeyP' && e.ctrlKey && e.shiftKey && LMK.length) { const LL = [...LMK, ...MARKS], L = LL[(lJ++) % LL.length]; PHOTO = { x: L.x, z: L.z, a: .6, r: 40 }; if (G.st === 'play') togglePause(); scr(null); e.preventDefault(); }
  if (e.code === 'KeyO' && e.ctrlKey && e.shiftKey) { PHOTO = null; e.preventDefault(); } if (e.code === 'KeyH' && e.ctrlKey && e.shiftKey) { $('#hud').style.visibility = $('#hud').style.visibility === 'hidden' ? '' : 'hidden'; $('#hint').style.visibility = $('#hud').style.visibility; e.preventDefault(); } if (e.code === 'KeyL' && e.ctrlKey && e.shiftKey && G.st === 'play' && LMK.length) { const LL = [...LMK, ...MARKS], L = LL[lJ++ % LL.length]; G.x = L.x - 34; G.z = L.z; G.y = Math.min(-10, gy(L.x, L.z) + 22); G.yaw = Math.PI / 2; G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } if (e.code === 'KeyG' && e.ctrlKey && e.shiftKey && G.st === 'play' && GROT.length) { const gt = GROT[gJ++ % GROT.length], a = gt.pts[0], m = gt.pts[1]; G.x = a[0] + (a[0] - m[0]) * .3; G.y = a[1]; G.z = a[2] + (a[2] - m[2]) * .3; G.yaw = Math.atan2(m[0] - a[0], m[2] - a[2]); G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } });
addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const tc = $('#tc'), joy = $('#joy'), knob = $('#knob');
tc.addEventListener('pointerdown', e => { auInit(); if (e.target.tagName === 'BUTTON') return;
  if (ST.tc === 1 && e.clientX < innerWidth * .5 && joyId < 0) {  // joystick scheme only; drag-to-aim is the default
 joyId = e.pointerId; jx0 = e.clientX; jy0 = e.clientY; joy.style.transform = `translate(${jx0}px,${jy0}px)`; joy.classList.remove('hide'); knob.style.transform = ''; }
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
let hadLock = 0, noLock = 0; document.addEventListener('pointerlockchange', () => { if (A && document.pointerLockElement === A.cv) { hadLock = 1; return; } if (hadLock && G.st === 'play') togglePause(); hadLock = 0; });
document.addEventListener('pointerlockerror', () => { if (!noLock) { noLock = 1; hint('The mouse cannot be captured here: hold the left button and drag to steer.', 5); } });
const pend = e => { if (e.pointerId === joyId) { joyId = -1; joyX = joyY = 0; joy.classList.add('hide'); } if (e.pointerId === glId) glId = -1; };
addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
addEventListener('mousedown', e => { if (e.button === 2) K.Mouse2 = 1; else { mouseDown = true; if (G.st === 'play' && A && !e.target.closest('button,select,input,label,.scr')) lockPointer(); } });
addEventListener('mouseup', e => { if (e.button === 2) K.Mouse2 = 0; else mouseDown = false; });
addEventListener('contextmenu', e => { if (G.st === 'play') e.preventDefault(); });
const bf = $('#bflare');
bf.addEventListener('pointerdown', e => { if (ST.ft) { flareTog = !flareTog; bf.classList.toggle('on', flareTog); e.preventDefault(); return; } flareTouch = true; bf.classList.add('on'); e.preventDefault(); auInit(); });
const fUp = () => { if (ST.ft) return; flareTouch = false; bf.classList.remove('on'); }; bf.addEventListener('pointerup', fUp); bf.addEventListener('pointerleave', fUp); bf.addEventListener('pointercancel', fUp);

// ------------------------------------------------------------------ UI flow
const scr = id => { for (const s of ['#menu', '#levels', '#how', '#sets', '#card', '#load', '#swim', '#best', '#achs']) $(s).classList.toggle('hide', s !== id); $('#hud').classList.toggle('dim', !!id); };
function hudShow(v) { $('#hud').classList.toggle('hide', !v); }
function card(title, html, stars, btns) {
  scr('#card'); $('#ct').textContent = title; $('#cs').innerHTML = html; $('#cst').textContent = stars;
  const cb = $('#cb'); cb.innerHTML = ''; for (const [l, f] of btns) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { SFX.click(); auInit(); scr(null); f(); }; cb.appendChild(b); }
}
function menu() { endlessSubmit(); G.st = 'menu'; metaUI(); hudShow(false); scr('#menu'); $('#mplay').textContent = nextDive() > 0 ? 'Continue (dive ' + (nextDive() + 1) + ')' : 'Play'; }
function levels() {
  scr('#levels'); const el = $('#lvl'); el.innerHTML = ''; { const s = SWIM[META.sel], lb = $('#lsw'); lb.textContent = 'Swimmer: ' + s.n + ' · ' + (META.inkSel && META.ink ? 'Boiling Ink' : SKINS[META.sel][META.skin[META.sel] || 0]) + '  ›'; lb.onclick = () => { SFX.click(); swimScreen(levels); }; }
  DIVES.forEach((l, i) => { const b = document.createElement('button'), lock = i + 1 > PROG.unlocked; if (lock) b.style.opacity = .5;
    b.innerHTML = l.free ? `<b>${l.n}</b><br><small>${l.tag}</small><br><span style="color:#9ef;font-size:20px">≈</span><br><small style="color:#bfe">Today's sea: <b>${SEA_NAME}</b><br>${SEA_DATE} · a new sea every day</small>` : `<b>${i + 1}. ${l.n}</b><br><small>${l.tag}</small><br><span style="color:#ffe680;font-size:20px">${'◆'.repeat(PROG.pearls[i])}${'◇'.repeat(3 - PROG.pearls[i])}</span><br><small>${lock ? 'locked' : 'best ' + PROG.best[i] + '<br>rings ' + (PROG.rings[i] || 0) + '/' + (PROG.rtot[i] || '?') + ' · secrets ' + (PROG.secrets[i] || 0) + '/' + l.locks.length}</small>${diveDone(i) ? '<br><b class=cpl>✦ complete</b>' : ''}`; if (!l.free && diveDone(i)) b.classList.add('cpl');
    b.onclick = () => { SFX.click(); auInit(); if (lock) { b.querySelector('small').textContent = 'Earn a pearl in dive ' + i + ' first'; return; } scr(null); startDive(i); }; el.appendChild(b); });
}
function togglePause() {
  if (G.st === 'play') { G.st = 'pause'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); card('Paused', `<p>${D.free ? D.n + ' · ' + SEA_NAME + '' : D.n + ' · ' + G.score + ' points · ' + fmt(DIVE_T - G.t) + ' left'}</p>`, '', [['Resume', () => { G.st = 'play'; lockPointer(); }], ['Settings', () => { scr('#sets'); }], ['Restart dive', () => startDive(G.di)], ['Main menu', menu]]); }
  else if (G.st === 'pause') { scr(null); G.st = 'play'; }
}
$('#bp').onclick = () => { SFX.click(); togglePause(); };
$('#mplay').onclick = () => { SFX.click(); auInit(); scr(null); startDive(nextDive()); };
$('#mlev').onclick = () => { SFX.click(); auInit(); levels(); };
$('#mfree').onclick = () => { SFX.click(); auInit(); scr(null); startDive(DIVES.findIndex(d => d.free)); };
$('#msea').innerHTML = `Today's sea: <b>${SEA_NAME}</b> · ${SEA_DATE}<br><small style="opacity:.75">the endless sea is reshaped every day</small>`;
$('#mhow').onclick = () => { SFX.click(); auInit(); scr('#how'); };
$('#mset').onclick = () => { SFX.click(); auInit(); profNote(); scr('#sets'); };
$('#mswim').onclick = () => { SFX.click(); auInit(); swimScreen(); };
$('#mbest').onclick = () => { SFX.click(); auInit(); bestScreen(); };
$('#mach').onclick = () => { SFX.click(); auInit(); achScreen(); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { SFX.click(); if (G.st === 'pause') { G.st = 'play'; togglePause(); } else scr('#menu'); };
if (ST.inkm == null) ST.inkm = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 2 : 0;  // reduced motion: Boiling Ink stays still
const sim = $('#sim'); sim.value = String(ST.inkm); sim.onchange = () => { ST.inkm = +sim.value; LS.set('set', ST); };
const sq = $('#sq'), smu = $('#smu'), ssf = $('#ssf'), sse = $('#sse'), sin = $('#sin'), sgs = $('#sgs'), sft = $('#sft');
$('#stc').value = String(ST.tc || 0); sgs.value = String(ST.gs); sft.value = String(ST.ft); sq.value = ST.q; smu.value = ST.music; ssf.value = ST.sfx; sse.value = ST.sens; sin.checked = !!ST.inv;
const save = () => { ST.q = +sq.value; ST.music = +smu.value; ST.sfx = +ssf.value; ST.sens = +sse.value; ST.inv = sin.checked ? 1 : 0; ST.gs = +sgs.value || 1; ST.ft = +sft.value || 0; ST.tc = +$('#stc').value || 0; LS.set('set', ST); setVol(); };
const spf = $('#spf'); spf.value = ST.prof || 'auto';
function profNote() { const p = LS.get('profAuto', null), cur = A && A.profile ? A.profile() : '…'; $('#spn').innerHTML = 'Running: <b>' + (cur === 'phone' ? 'Phone' : cur === 'pc' ? 'PC' : cur) + '</b>' + (PHONE_RES && !(ST.prof && ST.prof !== 'auto') ? ' · phone screen detected' : p ? ' · benchmark ' + p.ms + ' ms/frame → ' + (p.pick === 'phone' ? 'Phone' : 'PC') : ' · benchmark pending') + ' '; const b = document.createElement('button'); b.textContent = 'Re-test'; b.onclick = () => { LS.set('profAuto', null); location.reload(); }; $('#spn').appendChild(b); }
spf.onchange = () => { ST.prof = spf.value; LS.set('set', ST); $('#sqn').textContent = 'Device profile applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
sq.onchange = () => { save(); $('#sqn').textContent = 'Graphics change applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
smu.oninput = ssf.oninput = sse.oninput = sin.onchange = sgs.onchange = sft.onchange = $('#stc').onchange = save;

// ------------------------------------------------------------------ simulation

function cut(k, why) { // fish k..n-1 scatter; lost keys swim back home
  if (k >= G.n) return; if (shellBlock()) return; onCut(); if (keyIn(0) >= k || keyIn(1) >= k || keyIn(2) >= k) pop('KEY LOST: it swam home', '#ffb0b0');
  loseKeys(k); const v = G.v, fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  for (let i = k; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], fx * v * .35 + (Math.random() - .5) * 6, (Math.random() - .3) * 3, fz * v * .35 + (Math.random() - .5) * 6, 0); }
  const lost = G.n - k; G.n = k; G.cuts++; G.cutEv++; G.cutCd = .8; if (G.streak) setTimeout(() => pop('streak lost', '#ff9ce8'), 350); G.streak = 0; SFX.cut(); G.hurtT = .45; pop('✂ TAIL CUT  −' + lost + (G.streak ? '' : ''), '#ff9ce8', 1); tutEvent('cut');
}
function cashIn(m) {
  const n = G.n; if (n === 0) { SFX.empty(); return; }
  loseKeys(0);
  const dash = SWI === 2 && G.dashWin, dm = dash ? 1.5 : 1;  // Sailfin: a ring passed during a Dash pays x1.5 (x3 on gold)
  const sm = 1 + .5 * Math.min(G.streak, 4), val = Math.round(n * (n + 1) / 2 * m * dm * sm); G.score += val; G.streak++; G.cash++; G.biggest = Math.max(G.biggest, n);
  for (let i = 0; i < n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], (Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4, 1); }
  G.n = 0; SFX.cash(n, m); pop('+' + val + (m * dm > 1 ? '  ×' + m * dm : '') + (dash ? ' DASH' : '') + (sm > 1 ? '  streak ×' + sm : ''), m > 1 ? '#ffd24a' : '#fff1b8'); onCash(n, val, m, dash); tutEvent(G.streak >= 2 ? 'streak' : 'cash');
  const T = D.T; let p = 0; for (let i = 0; i < 3; i++) if (G.score >= T[i]) p = i + 1; if (p > G.pearls) { for (let i = G.pearls; i < p; i++) SFX.pearl(i); G.pearls = p; pop('◆ pearl ' + p, '#ffe680', 1); } checkComplete();
}
function endlessUpdate() { const k = Math.floor(G.x / CELL) + ',' + Math.floor(G.z / CELL); if (k === cellKey) return; const g = buildGMAP(G.di, G.x, G.z); A.content(g); freeJellies(G.x, G.z); }
function step(dt) {
  if (D.free && G.st === 'play') endlessUpdate();
  G.violet = D.free || keyIn(1) >= 0; G.cyan = keyIn(0) >= 0;
  G.t += dt; G.hurtT = Math.max(0, G.hurtT - dt); G.stun = Math.max(0, G.stun - dt);
  // input
  let tx = joyX + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ty = joyY * (ST.inv ? -1 : 1) + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
  const flare = ST.ft ? !!flareTog : !!(K.Space || K.ShiftLeft || K.ShiftRight || K.Mouse2 || flareTouch);
  const pitchNow = Math.atan2(G.vy, Math.max(G.v, 1));
  if (Math.abs(tx) > .05 || Math.abs(ty) > .05) { G.aimY = G.yaw; G.aimP = pitchNow; G.aimT = 0; G.idle = 0; }
  else { G.idle += dt;
    if (!mouseDown && glId < 0 && !(A && document.pointerLockElement === A.cv)) { const kk = Math.exp(-dt * 1.4); G.aimY = G.yaw + wrapA(G.aimY - G.yaw) * kk; G.aimP *= kk; }
    const dyaw = wrapA(G.aimY - G.yaw); tx = clamp(-dyaw * 2.4, -1, 1); ty = clamp((G.aimP - pitchNow) * 4.5, -1, 1); G.aimT = Math.max(0, G.aimT - dt); }
  if (AUTO) { const r = autopilot(); tx = r[0]; ty = r[1]; G.aimY = G.yaw; G.aimP = pitchNow; }
  tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1);
  let flr = flare; if (SWI === 2) { if (flare && !G.dashHeld && G.dashCd <= 0) { G.dashT = .5; G.dashCd = 5; SFX.flare(); } G.dashHeld = flare; flr = false; if (ST.ft) flareTog = false; }  // the Sailfin's button is DASH
  if (flr && !G.flare) SFX.flare(); G.flare = flr ? 1 : 0;
  // speed and turning (greed widens your lines); the Shellback hovers to a near-stop and turns on the spot
  const hS = SWI === 1 ? .3 : .55, hR = SWI === 1 ? .2 : .35;
  const vT = sp() * (G.flare ? hS : 1) * (G.stun > 0 ? .55 : 1) * (G.dashT > 0 ? 1.8 : 1); G.v += (vT - G.v) * (1 - Math.exp(-dt * (G.dashT > 0 ? 10 : 2.2)));
  const Rt = (6 + 14 * clamp((G.v - 13) / 14, 0, 1)) * (G.flare ? hR : 1) * (SWI === 2 && G.v > 25 ? 1.2 : 1);
  G.turn += (tx - G.turn) * (1 - Math.exp(-dt * 8)); G.yaw -= G.turn * G.v / Rt * dt;  // positive turn = toward screen right
  G.climb += (ty - G.climb) * (1 - Math.exp(-dt * 8)); G.vy = G.climb * Math.max(7.5, G.v * .75);
  const px = G.x, py = G.y, pz = G.z;
  G.x += Math.sin(G.yaw) * G.v * dt; G.z += Math.cos(G.yaw) * G.v * dt; G.y += G.vy * dt;
  // the edge of the world: a soft current turns you back
  const rw = Math.hypot(G.x, G.z); if (rw > WR) { G.x *= WR / rw; G.z *= WR / rw; const inw = Math.atan2(-G.x, -G.z); G.yaw += wrapA(inw - G.yaw) * Math.min(1, dt * 1.5); G.aimY = G.yaw; if (!G.edgeT) { G.edgeT = 1; hint('A strong current turns you back: this is the edge of the dive.', 3); } } else if (rw < WR - 30) G.edgeT = 0;
  // locked grotto mouths
  for (const gt of GROT) { if (gt.open) continue; const m1 = gt.pts[1], m4 = gt.pts[4], d1 = Math.hypot(G.x - m1[0], G.y - m1[1], G.z - m1[2]), d4 = Math.hypot(G.x - m4[0], G.y - m4[1], G.z - m4[2]), m = d1 < d4 ? m1 : m4, dm = Math.min(d1, d4); if (dm > 9) continue;
    const need = gt.lock === 1 ? 0 : gt.lock === 2 ? 2 : 1, ki = keyIn(need);
    if (gt.lock === 3) continue;  // jelly-guarded mouths are open; the jellies are the lock
    if (ki >= 0) { gt.open = true; gt.openT = G.t; onGrotto(gt.lock); if (gt.lock === 2) { tone(70, 40, 1.4, .35, 'sawtooth'); tone(110, 55, 1.2, .2, 'triangle'); } else tone(300, 900, .9, .12, 'sine'); if (gt.lock === 2) { KEYS[TT[ki] - 1].taken = 2; dropTail(ki); } SFX.pearl(1); pop(gt.lock === 2 ? 'THE DOOR OPENS' : 'THE VEIL LIFTS', '#9ff', 1); }
    else { const ox = G.x - m[0], oy = G.y - m[1], oz = G.z - m[2], l = Math.hypot(ox, oy, oz) || 1; G.x = m[0] + ox / l * 9.2; G.y = m[1] + oy / l * 9.2; G.z = m[2] + oz / l * 9.2; G.yaw += Math.PI * .8; G.aimY = G.yaw; G.stun = .4;
      if (!gt.toldT || G.t - gt.toldT > 4) { gt.toldT = G.t; tone(160, 90, .3, .3, 'triangle'); hint(gt.lock === 2 ? 'A sealed stone door. Carry a GOLD key fish in your tail and fly into it.' : 'A dark veil. Carry a CYAN key fish to lift it.', 4); } } }
  { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); for (const R of RINGS) { if (R.gone || R.off || (R.grotto && !R.grotto.open)) continue; const den = fx * R.nx + fz * R.nz; if (Math.abs(den) < .35) continue; const t = ((R.x - G.x) * R.nx + (R.z - G.z) * R.nz) / den; if (t < 0 || t > 22) continue;
      const tt = t / Math.max(G.v, 1), ox = G.x + fx * t - R.x, oy = G.y + G.vy * tt - R.y, oz = G.z + fz * t - R.z, off = Math.hypot(ox, oy, oz); if (off > R.rad * 2.2 || off < .3) continue;
      const k = Math.min(1, dt * 1.6) * (1 - t / 26); G.x -= ox * k; G.y -= oy * k; G.z -= oz * k; break; } }
  const fl = gy(G.x, G.z);
  const d0 = sdf(G.x, G.y, G.z); if (d0 < 1.5) { const e = .8, gx = sdf(G.x + e, G.y, G.z) - sdf(G.x - e, G.y, G.z), gy = sdf(G.x, G.y + e, G.z) - sdf(G.x, G.y - e, G.z), gz = sdf(G.x, G.y, G.z + e) - sdf(G.x, G.y, G.z - e), gl = Math.hypot(gx, gy, gz) || 1;
    const pu = (1.5 - d0) * (d0 < 0 ? 1 : Math.min(1, dt * 14)); G.x += gx / gl * pu; G.y += gy / gl * pu; G.z += gz / gl * pu; }
  if (D.free && ISL.length && fl > G.y - .5) { // an island's cliff rises above the swim ceiling: slide off it sideways, downhill
    const gx2 = gy(G.x + 3, G.z) - gy(G.x - 3, G.z), gz2 = gy(G.x, G.z + 3) - gy(G.x, G.z - 3), gl2 = Math.hypot(gx2, gz2) || 1, k2 = Math.min(fl - G.y + 1, 6) * Math.min(1, dt * 8); G.x -= gx2 / gl2 * k2; G.z -= gz2 / gl2 * k2; }
  else if (G.y < fl + 1.6 && d0 < -2.5) G.y += Math.min(fl + 1.6 - G.y, 20 * dt); if (G.y > -8) G.y = -8; if (G.y < -60) G.y = -60;
  G.warn = 0; { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); for (let i = 1; i <= 4; i++) { const t = i * .3, x2 = G.x + fx * G.v * t, y2 = G.y + G.vy * t, z2 = G.z + fz * G.v * t; if (hardDist(x2, y2, z2) < 1.2) { G.warn = t; G.wx = x2; G.wy = y2; G.wz = z2; break; } } }
  if (G.warn && !G.warnS) { G.warnS = 1; tone(1200, 900, .12, .06, 'square'); tutEvent('warn'); } else if (!G.warn) G.warnS = 0;
  after(dt, px, py, pz);
}
function after(dt, px, py, pz) {
  const mv = Math.hypot(G.x - px, G.y - py, G.z - pz); G.dist += mv; crumbPush(px, py, pz, G.x, G.y, G.z);
  // the whale roams in a wide circle (in the night dive it carries a x3 ring on its back)
  G.whth += dt * (D.whale ? 6.5 : 3.5) / (230 * (D.free ? 1 : WR / 440)); if (D.free) { G.wcx = (G.wcx || 0) + (G.x - (G.wcx || 0)) * Math.min(1, dt * .05); G.wcz = (G.wcz || 0) + (G.z - (G.wcz || 0)) * Math.min(1, dt * .05); } const wr2 = (230 + 40 * Math.sin(G.whth * 2.3)) * (D.free ? 1 : WR / 440), wx = Math.cos(G.whth) * wr2 + (D.free ? G.wcx : 0), wz = Math.sin(G.whth) * wr2 + (D.free ? G.wcz : 0), wy = D.whale ? Math.min(-12, gy(wx, wz) + 14) : -6;
  G.wdx = -Math.sin(G.whth); G.wdz = Math.cos(G.whth); G.whx = wx; G.whz = wz; G.why += (wy - G.why) * Math.min(1, dt);
  if (D.free) { whalesFree(dt); mantasFree(dt); }
  if (D.whale) { const R = RINGS[RINGS.length - 1]; if (R && R.m === 3) { R.x = G.whx; R.z = G.whz; R.nx = G.wdx; R.nz = G.wdz; ringKeep(R, G.why + 5.5); }
    G.wst = Math.max(0, (G.wst || 0) - dt); if (Math.hypot(G.whx - G.x, G.whz - G.z) < 60 && !G.whSang) { G.whSang = 1; G.wst = SFX.whale() || 4; } else if (Math.hypot(G.whx - G.x, G.whz - G.z) > 90) G.whSang = 0;
    G.wsg = (G.wsg || 0) + ((G.wst > 0 ? 1 : 0) - (G.wsg || 0)) * Math.min(1, dt * 1.6); }
  // jellies drift in slow circles
  for (let i = 0; i < JEL.length; i++) { const j = JEL[i], a = j.ph + G.t * j.w; if (j.fy === 0 && Math.abs(j.cx - G.x) + Math.abs(j.cz - G.z) < 380) { j.fy = 1; j.cy = Math.min(gy(j.cx, j.cz) + 10, -12); } j.x = j.cx + Math.cos(a) * j.R; j.z = j.cz + Math.sin(a) * j.R; j.y = j.cy + j.h + Math.sin(G.t * .7 + j.ph) * 1.2; }
  // key fish and secret pearls
  for (let k = 0; k < KEYS.length; k++) { const K2 = KEYS[k]; if (K2.taken) continue; const d = Math.hypot(K2.x - G.x, K2.y - G.y, K2.z - G.z); if (d < 170) K2.seen = 1;
    if (d < 4.6 && G.n < MAXT) { const t = G.n * 3; TF[t] = K2.x; TF[t + 1] = K2.y; TF[t + 2] = K2.z; TT[G.n] = k + 1; TJ[G.n] = G.t, G.n++; K2.taken = 1; SFX.pearl(0); pop(KEYN[K2.t].toUpperCase() + ' KEY FISH', ['#8ff', '#d9a0ff', '#ffd24a'][K2.t], 1); tutEvent('key'); } }
  for (const K2 of KEYS) { if (K2.taken === 1 && !TT.subarray(0, G.n).includes(KEYS.indexOf(K2) + 1)) K2.taken = 0;
    if (K2.taken === 2) { K2.rt = (K2.rt || 0) + dt; if (K2.rt > 10 && GROT.some(gt => !gt.open && [-1, 0, 2, 1][gt.lock] === K2.t)) { K2.taken = 0; K2.rt = 0; if (Math.hypot(K2.x - G.x, K2.z - G.z) < 200) pop(KEYN[K2.t].toUpperCase() + ' KEY FISH IS BACK', ['#8ff', '#d9a0ff', '#ffd24a'][K2.t]); } } }
  for (const L of LMK) if (!L.told && Math.hypot(L.x - G.x, L.z - G.z) < 70) { L.told = 1; TOLD.add(Math.round(L.x) + ',' + Math.round(L.z)); pop(L.n, '#ffe9c0', 1); }
  for (const C of CSYS) if (!C.told && Math.hypot(C.ex - G.x, C.ez - G.z) < 60) { C.told = 1; TOLD.add(Math.round(C.ex) + ',' + Math.round(C.ez)); pop('A CAVE SYSTEM', '#9fe', 1); }
  for (const M of MARKS) if (!M.told && Math.hypot(M.x - G.x, M.z - G.z) < 70) { M.told = 1; TOLD.add(Math.round(M.x) + ',' + Math.round(M.z)); pop(MKN[M.kind], '#ffe9c0', 1); }
  for (const gt of GROT) { const dm = Math.hypot(gt.x - G.x, gt.z - G.z); if (dm < 160 && !gt.seen) { gt.seen = 1; SEEN.add(Math.round(gt.x) + ',' + Math.round(gt.z)); }
    if (gt.pearl) { const a = gt.pts[2], b = gt.pts[3], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2 - 3, cz = (a[2] + b[2]) / 2; if (Math.hypot(cx - G.x, cy - G.y, cz - G.z) < 3.5) { gt.pearl = false; G.secrets++; onSecret(); G.score += 500; SFX.win(); pop('SECRET PEARL  +500', '#fff', 1); } } }
  // head against hard things: the whole tail is cut and you bounce
  let hd = hardDist(G.x, G.y, G.z); const hdI = HDI; G.grazeCd = Math.max(0, G.grazeCd - dt);
  { const sl = Math.hypot(G.x - px, G.y - py, G.z - pz); if (sl > 1.2) { const ns = Math.min(10, Math.ceil(sl / 1.2)); for (let q = 1; q < ns; q++) { const u = q / ns; hd = Math.min(hd, hardDist(px + (G.x - px) * u, py + (G.y - py) * u, pz + (G.z - pz) * u)); } } }  // swept: fast swimmers can't tunnel through gates
  if (hd < 2.2 && hd >= .7) { if (hd < G.graze) G.gzId = hdI; G.graze = Math.min(G.graze, hd); } else if (hd >= 2.2 && G.graze < 2.2) { if (G.grazeCd <= 0 && G.cutCd <= 0 && G.n < MAXT && G.v >= 10 && G.t - (GZ.has(G.gzId) ? GZ.get(G.gzId) : -99) > 10) { GZ.set(G.gzId, G.t); const t = G.n * 3; TF[t] = G.x; TF[t + 1] = G.y; TF[t + 2] = G.z; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; G.grazes++; SFX.join(G.n); pop('GRAZE +1', '#9ff', 1); tone(1400, 1800, .08, .06, 'sine'); G.grazeCd = 1; tutEvent('graze'); onGraze(); } G.graze = 99; }
  if (G.stun <= 0 && hd < .7) { G.graze = 99; const lost = G.n; if (lost) cut(0); else { G.streak = 0; } SFX.ram(); G.stun = .7; G.hurtT = .6; if (ST.free) { G.yaw += Math.PI * .5 * (Math.random() < .5 ? -1 : 1) * .5; G.x = px; G.y = py; G.z = pz; } else { G.wv = (G.wv > 0 ? -1 : 1) * 5; } }
  // the tail swims along your trail
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  for (let i = 0; i < G.n; i++) { trailAt(1.8 + i * .85, TP); const o = i * 3, ph = G.wt * 3 + i * .7, r = .25 + .1 * Math.sin(i * 1.3);
    const tx2 = TP[0] + Math.cos(ph) * r * fz, ty2 = TP[1] + Math.sin(ph * 1.3) * r, tz2 = TP[2] - Math.cos(ph) * r * fx, k = 1 - Math.exp(-dt * 14);
    TF[o] += (tx2 - TF[o]) * k; TF[o + 1] += (ty2 - TF[o + 1]) * k; TF[o + 2] += (tz2 - TF[o + 2]) * k; }
  // cuts: hard objects or your own head touching the tail
  G.cutCd = Math.max(0, G.cutCd - dt);
  for (let i = 0; i < G.n && G.cutCd <= 0; i++) { const o = i * 3, x = TF[o], y = TF[o + 1], z = TF[o + 2];
    { const a = G.t - TJ[i]; if (a >= 0 && a < 1.4) continue; }  // a fish that just joined is still swimming to its place in the tail
    if (hardDist(x, y, z) < .35) { cut(i); break; }
    if (i >= 8 && Math.abs(x - G.x) < 1.1 && Math.abs(z - G.z) < 1.1 && Math.hypot(x - G.x, y - G.y, z - G.z) < .95) { cut(i); break; } }
  // gather wild fish
  for (let i = 0; i < nW; i++) { if (WS[i] > 0) { WS[i] -= dt; if (WS[i] <= 0) { const o = i * 4; if (Math.hypot(WF[o] - G.x, WF[o + 2] - G.z) < 30) WS[i] = 1; } continue; }
    const o = i * 4, dx = WF[o] - G.x, dy = WF[o + 1] - G.y, dz = WF[o + 2] - G.z; if (Math.abs(dx) > 3.4 || Math.abs(dz) > 3.4) continue;
    if (dx * dx + dz * dz + dy * dy * .5 < 3.3 * 3.3 && G.n < MAXT) { const t = G.n * 3; TF[t] = WF[o]; TF[t + 1] = WF[o + 1]; TF[t + 2] = WF[o + 2]; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; G.biggest = Math.max(G.biggest, G.n); WS[i] = 32; SFX.join(G.n); onFish(); tutEvent('join'); } }
  // loose fish: re-catchable for 2.5 s; flyers swim up to the whale
  for (let i = nL - 1; i >= 0; i--) { const o = i * 8; LF[o + 6] += dt;
    if (LF[o + 7] === 0) { const dr = Math.exp(-dt * 1.6); LF[o + 3] *= dr; LF[o + 4] *= dr; LF[o + 5] *= dr; LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt;
      if (LF[o + 6] > 2.5) { killLoose(i); continue; }
      const dx = LF[o] - G.x, dy = LF[o + 1] - G.y, dz = LF[o + 2] - G.z; if (dx * dx + dy * dy + dz * dz < 2.8 * 2.8 && G.n < MAXT) { const t = G.n * 3; TF[t] = LF[o]; TF[t + 1] = LF[o + 1]; TF[t + 2] = LF[o + 2]; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; SFX.join(G.n); killLoose(i); } }
    else { const dx = G.whx - LF[o], dy = G.why - LF[o + 1], dz = G.whz - LF[o + 2], l = Math.hypot(dx, dy, dz) + 1e-3, s = Math.min(30, 6 + LF[o + 6] * 10);
      LF[o + 3] += (dx / l * s - LF[o + 3]) * Math.min(1, dt * 2); LF[o + 4] += (dy / l * s - LF[o + 4]) * Math.min(1, dt * 2); LF[o + 5] += (dz / l * s - LF[o + 5]) * Math.min(1, dt * 2);
      LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt; if (l < 3 || LF[o + 6] > 9) killLoose(i); } }
  // rings: crossing the ring plane inside its radius cashes in
  for (let r = 0; r < RINGS.length; r++) { const R = RINGS[r]; if (R.gone || R.off) continue; const s0 = (px - R.x) * R.nx + (pz - R.z) * R.nz, s1 = (G.x - R.x) * R.nx + (G.z - R.z) * R.nz;
    if ((s0 < 0) !== (s1 < 0)) { const u = s0 / (s0 - s1), ix = px + (G.x - px) * u - R.x, iy = py + (G.y - py) * u - R.y, iz = pz + (G.z - pz) * u - R.z; if (Math.hypot(ix, iy, iz) < R.rad + .3) { R.used = G.t + 4; if (G.n > 0) { R.gone = G.t; ringFilled(); } cashIn(R.m); }; } }
  // sunset
  if (D.free) return;
  if (!G.warned && DIVE_T - G.t < 30) { G.warned = 1; SFX.warn(); hint('The sun is setting: 30 seconds. Cash in!', 3); }
  if (G.t >= DIVE_T) finish();
}
// test autopilot: follow the centre line, drift toward fish ahead
function autopilot() {  // ?auto: follows fish strings, hops to the next string ahead, and takes a long tail through a ring
  let tx = G.x + Math.sin(G.yaw) * 20, ty = gy(G.x, G.z) + 10, tz = G.z + Math.cos(G.yaw) * 20, best = 1e9; if (Math.hypot(G.x, G.z) > WR - 40) { tx = 0; tz = 0; }
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), R = G.n >= 16 && !D.free ? nextRing() : null;
  if (R && Math.hypot(R.x - G.x, R.z - G.z) < 140) { tx = R.x; ty = R.y; tz = R.z; }
  else { for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, f = dx * fx + dz * fz; if (f < 3 || f > 22) continue; const d = dx * dx + dz * dz; if (d < best) { best = d; tx = WF[o]; ty = WF[o + 1]; tz = WF[o + 2]; } }
    if (best > 1e8) for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / Math.max(d, 1); if (d > 110 || f < .35) continue; const sc = d * (1.6 - f); if (sc < best) { best = sc; tx = WF[o]; ty = WF[o + 1]; tz = WF[o + 2]; } } }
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
let lsKy = '', lsSe = -1, lsRg = -1, lsK = -1, lsS = -1, lsN = -1, lsV = -1, lsT = -1, lsSun = -1;
const MB = document.createElement('canvas'); MB.width = MB.height = 256; const mbx = MB.getContext('2d'), mmc = $('#mmap').getContext('2d'); let MBS = 256 / (2 * (WR + 25)), MBX0 = -(WR + 25), MBZ0 = -(WR + 25), MBV = 0; const MAPK = 100 / 300;  // map shows ~300 m around the manta
function drawMapBase() { if (D.free && A && A.hw) { const h = A.hw; MBS = 1 / h.c; MBX0 = h.ox; MBZ0 = h.oz; MBV = A.winVer; } else { MBS = 256 / (2 * (WR + 25)); MBX0 = MBZ0 = -(WR + 25); MBV = A ? A.winVer : 0; } const im = mbx.createImageData(256, 256), d = im.data; for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const x = MBX0 + i / MBS, z = MBZ0 + j / MBS, o = (j * 256 + i) * 4; if (!D.free && Math.hypot(x, z) > WR + 20) { d[o + 3] = 0; continue; }
    const h = clamp((gy(x, z) - D.floor + 18) / 40, 0, 1); d[o] = 10 + h * 70; d[o + 1] = 40 + h * 120; d[o + 2] = 70 + h * 110; d[o + 3] = 230; } mbx.putImageData(im, 0, 0); }
let mTh = 0; const MP = [0, 0];
function mp(x, z) { const dx = (x - G.x) * MAPK, dz = (z - G.z) * MAPK, c = Math.cos(mTh), s = Math.sin(mTh); MP[0] = 100 + dx * c - dz * s; MP[1] = 100 + dx * s + dz * c; return Math.hypot(MP[0] - 100, MP[1] - 100) < 96; }
function mapBlocks(L) { const im = mbx.createImageData(16, 16), d = im.data; for (const k of L) { if (!k) continue; const [bx, bz] = k.split(',').map(Number);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const x = (bx * 16 + i + .5) * 4, z = (bz * 16 + j + .5) * 4, o = (j * 16 + i) * 4, h = clamp((gy(x, z) - D.floor + 18) / 40, 0, 1); d[o] = 10 + h * 70; d[o + 1] = 40 + h * 120; d[o + 2] = 70 + h * 110; d[o + 3] = 230; }
    mbx.putImageData(im, (bx & 15) * 16, (bz & 15) * 16); } }
function drawMap() { if (D.free && A) { if (MBV !== -2) { mbx.clearRect(0, 0, 256, 256); MBV = -2; } if (A.hmBlocks && A.hmBlocks.length) mapBlocks(A.hmBlocks.splice(0)); } else if (A && A.winVer !== MBV) drawMapBase(); const c = mmc; c.clearRect(0, 0, 200, 200); mTh = -Math.PI / 2 - Math.atan2(Math.cos(G.yaw), Math.sin(G.yaw));
  c.save(); c.beginPath(); c.arc(100, 100, 99, 0, 6.29); c.clip(); c.fillStyle = '#021018'; c.fillRect(0, 0, 200, 200);
  c.translate(100, 100); c.rotate(mTh);
  if (D.free) { c.scale(MAPK * 4, MAPK * 4); const px = G.x / 4, pz = G.z / 4; c.translate(-px, -pz); const kx = Math.floor((px - 128) / 256), kz = Math.floor((pz - 128) / 256); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) c.drawImage(MB, (kx + a) * 256, (kz + b) * 256); }
  else { c.scale(MAPK / MBS, MAPK / MBS); c.translate(-(G.x - MBX0) * MBS, -(G.z - MBZ0) * MBS); c.drawImage(MB, 0, 0); } c.restore();
  c.fillStyle = '#ffd24acc'; for (const S of SCH) { let k = 0; for (let i = S.i0; i < S.i0 + S.n; i++) if (WS[i] <= 0) k++; if (k < 3) continue; if (mp(S.x, S.z)) { c.beginPath(); c.arc(MP[0], MP[1], 1.6 + k * .08, 0, 6.29); c.fill(); } }
  for (const R of RINGS) { if (R.grotto || R.gone || R.off) continue; if (!mp(R.x, R.z)) continue; c.strokeStyle = R.m === 3 ? '#e2a6ff' : R.m === 2 ? '#ffd24a' : '#fff'; c.lineWidth = 1.6; c.beginPath(); c.arc(MP[0], MP[1], 3.2, 0, 6.29); c.stroke(); }
  for (const gt of GROT) if (gt.seen && mp(gt.mx, gt.mz)) { const x = MP[0], y = MP[1], L = gt.open ? 0 : gt.lock; c.lineWidth = 2; c.strokeStyle = ['#7fffe0', '#6ff', '#ffb24a', '#d9a0ff'][L]; c.setLineDash(L === 1 ? [2, 2] : []); c.beginPath();
    if (L === 2) c.rect(x - 5, y - 5, 10, 10); else if (L === 3) { c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.lineTo(x - 6, y); c.closePath(); } else c.arc(x, y, 5.5, 0, 6.29); c.stroke(); c.setLineDash([]);
    if (!gt.pearl) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2, 0, 6.29); c.fill(); } }
  for (const K2 of KEYS) if (K2.seen && !K2.taken && mp(K2.x, K2.z)) { c.fillStyle = ['#6ff', '#d9a0ff', '#ffd24a'][K2.t]; c.font = 'bold 13px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✦', MP[0], MP[1]); }
  for (const L of [...LMK, ...MARKS]) if (L.told && mp(L.x, L.z)) { c.fillStyle = '#ffe9c0'; c.font = '12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⌂', MP[0], MP[1]); }
  if (D.free) { const cc = Math.cos(mTh), ss = Math.sin(mTh); c.fillStyle = '#cfeeff'; for (const m of MNT) { if (!m.on || !mp(m.x, m.z)) continue; // wild mantas: a small wing shape pointing where it swims
      const fx = Math.sin(m.h), fz = Math.cos(m.h), ux = fx * cc - fz * ss, uy = fx * ss + fz * cc, a = Math.atan2(uy, ux); c.save(); c.translate(MP[0], MP[1]); c.rotate(a); c.beginPath(); c.moveTo(3.5, 0); c.lineTo(-2, 4.5); c.lineTo(-.8, 0); c.lineTo(-2, -4.5); c.closePath(); c.fill(); c.restore(); } }
  for (const C of CSYS) for (const e of C.ents) if (mp(e[0], e[1])) { c.strokeStyle = '#7fffe0'; c.lineWidth = 2; c.beginPath(); c.arc(MP[0], MP[1], 4, 0, 6.29); c.stroke(); c.beginPath(); c.arc(MP[0], MP[1], 1.5, 0, 6.29); c.stroke(); }
  if (mp(G.whx, G.whz)) { c.fillStyle = '#cde'; c.beginPath(); c.arc(MP[0], MP[1], 3.5, 0, 6.29); c.fill(); }
  c.fillStyle = '#ffe9a0'; c.beginPath(); c.moveTo(100, 92); c.lineTo(105, 105); c.lineTo(100, 102); c.lineTo(95, 105); c.closePath(); c.fill();
  c.strokeStyle = '#9ef6'; c.lineWidth = 1; c.beginPath(); c.arc(100, 100, 99, 0, 6.29); c.stroke(); }
function blocked(x, y, z) { const dx = x - cam.p[0], dy = y - cam.p[1], dz = z - cam.p[2], L = Math.hypot(dx, dy, dz); for (let t = 3; t < L - 3; t += 3) { if (sdf(cam.p[0] + dx / L * t, cam.p[1] + dy / L * t, cam.p[2] + dz / L * t) < 0) return true; } return false; }
function ringOff(R) { lane(R.x, R.z, LN); return [G.cave ? 0 : LN[0] - G.tw, R.y - G.ty]; }
function onLine(R) { // would the current heading carry you through this ring?
  if (!ST.free) { if (G.cave) return false; const o = ringOff(R); return Math.hypot(o[0], o[1]) < R.rad; }
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), den = fx * R.nx + fz * R.nz; if (Math.abs(den) < .2) return false; const t = ((R.x - G.x) * R.nx + (R.z - G.z) * R.nz) / den; if (t < 0 || t > 70) return false;
  const tt = t / Math.max(G.v, 1), px = G.x + fx * t - R.x, py = G.y + G.vy * tt - R.y, pz = G.z + fz * t - R.z; return Math.hypot(px, py, pz) < R.rad; }
function nextRing() { let best = null, bd = 1e9; const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); for (const R of RINGS) { if (R.gone || R.off || R.m === 3 || (R.grotto && !R.grotto.open) || R.used > G.t) continue; const dx = R.x - G.x, dz = R.z - G.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); const sc = d * (1.6 - f * .6); if (d > 8 && sc < bd) { bd = sc; best = R; } } return best; }
const TG = { x: 0, y: 0, z: 0, l: '' };
function nextTarget() {
  if (D.free) { let best = null, bd = 1e9; if (G.ftg && !G.ftg.told) { best = G.ftg; bd = Math.hypot((best.ex != null ? best.ex : best.x) - G.x, (best.ex != null ? best.ez : best.z) - G.z) * .6; } for (const L of LMK) { if (L.told) continue; const d = Math.hypot(L.x - G.x, L.z - G.z); if (d < bd) { bd = d; best = L; } }
    for (const M of MARKS) { if (M.told) continue; const d = Math.hypot(M.x - G.x, M.z - G.z); if (d < bd) { bd = d; best = M; } }
    for (const C of CSYS) { if (C.told) continue; const d = Math.hypot(C.ex - G.x, C.ez - G.z); if (d < bd) { bd = d; best = C; } }
    G.ftg = best; if (!best) return null; const bx = best.ex != null ? best.ex : best.x, bz = best.ex != null ? best.ez : best.z; TG.x = bx; TG.y = Math.min(-10, gy(bx, bz) + 10); TG.z = bz; TG.l = best.ex != null ? 'cave' : best.n || MKN[best.kind]; return TG; }
  for (let t = 0; t < 3; t++) if (keyIn(t) >= 0) { let best = null, bd = 1e9; for (const gt of GROT) { if (gt.open || !gt.seen || [-1, 0, 2, 1][gt.lock] !== t) continue; for (const mi of [1, 4]) { const m = gt.pts[mi], d = Math.hypot(m[0] - G.x, m[2] - G.z); if (d < bd) { bd = d; best = m; } } }
    if (best) { TG.x = best[0]; TG.y = best[1]; TG.z = best[2]; TG.l = ['veil', 'jelly grotto', 'door'][t]; return TG; } }
  if (G.n < 6) { let best = null, bd = 1e9; for (const S of SCH) { let k = 0, sy = 0; for (let i = S.i0; i < S.i0 + S.n; i++) if (WS[i] <= 0) { k++; sy = WF[i * 4 + 1]; } if (k < 4) continue; const d = Math.hypot(S.x - G.x, S.z - G.z); if (d > 12 && d < bd) { bd = d; best = S; best.y = sy; } }
    if (best) { TG.x = best.x; TG.y = best.y; TG.z = best.z; TG.l = 'fish'; return TG; } }
  const R = nextRing(); if (!R) return null; TG.x = R.x; TG.y = R.y; TG.z = R.z; TG.l = R.m > 1 ? 'gold ring' : 'ring'; return TG; }
function updHud(force) {
  const T = D.T; if (G.score !== lsS || force) { lsS = G.score; scv.textContent = G.score; mfill.style.width = Math.min(100, G.score / T[2] * 100) + '%';
    const m = $('#mtr'); m.style.setProperty('--p1', (T[0] / T[2] * 100) + '%'); m.style.setProperty('--p2', (T[1] / T[2] * 100) + '%');
    const nx = T.find(v => v > G.score); mtx.textContent = nx ? 'next pearl ' + nx : 'all pearls!'; }
  if (G.n !== lsN || force) { lsN = G.n; tln.textContent = G.n; }
  const ks = [0, 1, 2].map(t => keyIn(t) >= 0 ? ['<b style=color:#6ff>●</b>', '<b style=color:#d9a0ff>●</b>', '<b style=color:#ffd24a>●</b>'][t] : '').join(''); if (ks !== lsKy || force) { lsKy = ks; $('#kys').innerHTML = ks; }
  if (G.secrets !== lsSe || force) { lsSe = G.secrets; $('#sec').textContent = D.free ? '' : '◇ secret pearls ' + G.secrets + '/' + GROT.length; checkComplete(); }
  if (G.rDone !== lsRg || force) { lsRg = G.rDone; $('#rgs').textContent = D.free ? '' : '○ rings ' + G.rDone + '/' + RINGS.length; }
  if (force || (G.frameN = (G.frameN || 0) + 1) % 3 === 0) drawMap();
  if (G.streak !== lsK || force) { lsK = G.streak; $('#stk').textContent = G.streak ? 'next cash-in ×' + (1 + .5 * Math.min(G.streak, 4)) + ' (clean streak)' : ''; }
  const v = Math.round(G.v), ab = SWI === 1 ? (G.shellCd > 0 ? ' · shell ' + Math.ceil(G.shellCd) + ' s' : ' · shell ready') : SWI === 2 ? (G.dashT > 0 ? ' · DASH' : G.dashCd > 0 ? ' · dash ' + Math.ceil(G.dashCd) + ' s' : ' · dash ready') : '', key = v + ab + G.flare; if (key !== lsV || force) { lsV = key; tsp.textContent = v + ' m/s' + (G.flare ? ' · hovering' : '') + ab; }
  const tl = Math.ceil(DIVE_T - G.t); if (tl !== lsT || force) { lsT = tl; tmr.textContent = fmt(tl); tmr.style.color = tl <= 30 ? '#ff9a8a' : ''; }
  const sa = Math.round(G.t / DIVE_T * 200); if (sa !== lsSun || force) { lsSun = sa; const a = Math.PI * (1 - G.t / DIVE_T); sund.setAttribute('cx', (60 - Math.cos(a) * 52).toFixed(1)); sund.setAttribute('cy', (38 - Math.sin(a) * 30).toFixed(1)); sund.setAttribute('fill', G.t / DIVE_T > .8 ? '#ff8a5a' : '#ffd27a'); }
  flash.style.opacity = G.hurtT > 0 ? G.hurtT * 1.6 : 0;
  // ring payout labels
  const F0 = Math.sin(cam.yaw) * Math.cos(cam.pitch), F1 = Math.sin(cam.pitch), F2 = Math.cos(cam.yaw) * Math.cos(cam.pitch), R0 = -Math.cos(cam.yaw), R2 = Math.sin(cam.yaw);
  const U0 = -R2 * F1, U1 = R2 * F0 - R0 * F2, U2 = R0 * F1, W = innerWidth, H = innerHeight, ty = .57735, tx = ty * W / H;
  let li = 0; const LP = [];
  for (let r = 0; r < RINGS.length && li < LBL.length; r++) { if (RINGS[r].gone || RINGS[r].off) continue; const R = RINGS[r], dx = R.x - cam.p[0], dy = R.y + R.rad + 1.2 - cam.p[1], dz = R.z - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2;
    if (cz < 2 || cz > 110) continue; const cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2, sx = (cx / cz / tx * .5 + .5) * W, sy = (.5 - cy / cz / ty * .5) * H;
    const val = Math.round(G.n * (G.n + 1) / 2 * R.m * (1 + .5 * Math.min(G.streak, 4))); if (!val || sx < -50 || sx > W + 50 || sy < -20 || sy > H || blocked(R.x, R.y, R.z)) continue; const e = LBL[li++];
    R.on = onLine(R); let hintA = ''; if (!ST.free && !R.on && !G.cave) { const o = ringOff(R); if (Math.abs(o[1]) > R.rad * .7) hintA = o[1] > 0 ? '▲ ' : '▼ '; if (Math.abs(o[0]) > R.rad * .7) hintA += o[0] > 0 ? '◀ ' : '▶ '; }
    const txt = (R.on ? '✓ ' : hintA) + ('+' + val) + (R.m > 1 ? ' ×' + R.m : ''); if (e.textContent !== txt) e.textContent = txt; e.style.display = 'block'; let lx = clamp(sx, 70, W - 70), ly = clamp(sy, 110, H); for (const q of LP) if (Math.abs(q[0] - lx) < 90 && Math.abs(q[1] - ly) < 24) ly = q[1] - 26; LP.push([lx, ly]); e.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px) translate(-50%,-100%)`; e.style.color = R.m === 4 ? '#7fffe0' : R.m === 3 ? '#e2a6ff' : R.m === 2 ? '#ffd24a' : '#fff'; }
  for (; li < LBL.length; li++) if (LBL[li].style.display !== 'none') LBL[li].style.display = 'none';
  { const nx = $('#nxr'), R = G.st === 'play' ? nextTarget() : null; let show = false;
    if (R) { const vi = null, tx0 = R.x, ty0 = R.y, tz0 = R.z;
      const dx = tx0 - cam.p[0], dy = ty0 - cam.p[1], dz = tz0 - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2, cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2;
      let px = cz > .5 ? (cx / cz / tx * .5 + .5) * W : (cx >= 0 ? W * 2 : -W), py = cz > .5 ? (.5 - cy / cz / ty * .5) * H : H * .5;
      const on = cz > .5 && px > 30 && px < W - 30 && py > 60 && py < H - 60;
      if (!on) { show = true; const mx = W / 2, my = H / 2; let ex = px - mx, ey = py - my; if (!on) { const k = Math.min((W / 2 - 110) / (Math.abs(ex) || 1e-3), (H / 2 - 130) / (Math.abs(ey) || 1e-3)); ex *= k; ey *= k; }
        nx.style.transform = `translate(${Math.round(mx + ex)}px,${Math.round(my + ey)}px) translate(-50%,-50%)`; nx.firstChild.style.transform = `rotate(${Math.atan2(ey, ex).toFixed(2)}rad)`; nx.lastChild.textContent = R.l + ' ' + Math.round(Math.hypot(dx, dy, dz)) + ' m'; nx.style.color = R.l === 'fish' ? '#ffd27a' : R.l === 'door' ? '#ffb24a' : R.l === 'veil' ? '#7ff' : R.l === 'jelly grotto' ? '#e2a6ff' : '#ffe9a0'; } }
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
const NFI = MAXW + MAXT + MAXL, FI0 = 0, RI0 = NFI * 2, JB = RI0 + NR * 2, HB = JB + MAXJ * 2, DB = HB + 2, ND = 8, ENT = new Float32Array((DB + ND * 2) * 4);
const WG = `
@group(1) @binding(0) var<storage,read> ent:array<vec4f>;
struct EO{@builtin(position) cp:vec4f,@location(0) uv:vec2f,@location(1) col:vec4f,@location(2) wp:vec3f,@location(3) n:vec3f}
fn deadE()->EO{var o:EO;o.cp=vec4f(9.,9.,.5,1.);return o;}
@vertex fn vsFi(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${FI0}u+ii*2u];let b=ent[${FI0}u+ii*2u+1u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;let dist=distance(a.xyz,u.cam.xyz);let s=max(a.w,dist*u.misc.y*3.)*select(1.,1.6,b.w>=2.&&b.w<3.);let thin=select(.9,(1.3+dist*.006)/max(s*1.6,1.),b.w>=8.);
var d=b.xyz;if(dot(d,d)<1e-4){d=vec3f(0.,0.,1.);}d=normalize(d);let vw=normalize(a.xyz-u.cam.xyz);var sd=cross(d,vw);if(dot(sd,sd)<1e-4){sd=u.rgt.xyz;}sd=normalize(sd);
o.uv=c;o.col=vec4f(0.,0.,0.,b.w);o.wp=a.xyz;o.cp=u.vp*vec4f(a.xyz+d*c.x*s*1.6+sd*c.y*s*thin,1.);return o;}
@fragment fn fsFi(i:EO)->@location(0) vec4f{let k=i.col.w;let p=i.uv;let t=u.cam.w;let hud=smoothstep(70.,130.,i.cp.y);
let body=length(vec2f((p.x-.15)/.62,p.y/.42));let tail=max(abs(p.y)-(-.15-p.x)*.9,p.x+.55)*3.;let f=min(body-1.,tail);
let r=length(p);let win=1.-smoothstep(.55,1.,r);let aa=fwidth(f)+.06;let fill=(1.-smoothstep(-aa,aa,f))*win;var glow=exp(-r*r*5.)*win;
if(k>=2.&&k<3.){glow=(exp(-r*r*3.)*1.2+exp(-r*r*14.))*win;}if(k>=8.){var kc=vec3f(.3,.95,1.);if(fract(k)>.2){kc=vec3f(.85,.45,1.);}if(fract(k)>.5){kc=vec3f(1.,.8,.2);}let ac=exp(-p.y*p.y*4.5);let core=exp(-p.y*p.y*30.);let up=(1.-smoothstep(-.6,1.,p.x))*smoothstep(-1.,-.8,p.x);let mote=.6+.4*sin(p.x*40.-t*3.)*sin(p.x*17.+t*1.3);let al=(ac*.55+core*.6)*up*mote;return vec4f(kc*al*.5*exp(-SV*distance(i.wp,u.cam.xyz)*.07)*hud,0.);}
if(k>=5.){let ex=exp(-SV*distance(i.wp,u.cam.xyz)*.15)*hud;var kc=vec3f(.3,.95,1.);if(fract(k)>.2){kc=vec3f(.85,.45,1.);}if(fract(k)>.5){kc=vec3f(1.,.8,.2);}
if(k<6.){return vec4f(kc*(exp(-r*r*2.5)*1.2+exp(-r*r*16.)*2.5+fill*1.2)*win*(1.+.3*sin(t*6.))*ex,0.);}
if(k<7.){let rg=abs(r-.7);return vec4f(vec3f(1.,.62,.2)*(exp(-rg*rg*120.)*1.6+exp(-r*r*2.)*.25)*win*ex,0.);}
return vec4f(vec3f(1.,.97,.9)*(exp(-r*r*6.)*2.+exp(-r*r*40.)*3.)*win*(1.+.25*sin(t*3.))*ex,0.);}
if(k>=4.){return vec4f(vec3f(.35,.85,1.)*(exp(-r*r*3.)*.9+exp(-r*r*20.)*.8)*win*hud*exp(-SV*distance(i.wp,u.cam.xyz)*.2),0.);}
var c=vec3f(1.,.62,.18)*(1.+.35*sin(t*5.+i.wp.x));var al=1.;let spk=pow(max(1.-abs(p.x)*abs(p.y)*30.,0.),4.)*win*.6;if(k<2.){glow+=spk;}if(k>1.2&&k<2.){c=vec3f(1.,.85,.4)*1.8;}
if(k>=2.&&k<3.){c=vec3f(1.,.5,.12);}
if(k>=3.){c=vec3f(1.,.62,1.);let age=(k-3.)*2.5;al=select(1.,.35,fract(age*4.)>.5&&age>1.2);}
let dist=distance(i.wp,u.cam.xyz);
return vec4f(c*(fill*.9+glow*.55)*al*exp(-SV*dist*.18)*smoothstep(3.5,9.,dist)*hud,0.);}
@vertex fn vsRi(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${RI0}u+ii*2u];let b=ent[${RI0}u+ii*2u+1u];var o:EO;if(b.w<=0.){return deadE();}let q=vi/6u;let c=cr(vi);let t=u.cam.w;
let an=(f32(q%48u)+c.x)/48.*6.2832;let bn=(f32(q/48u)+c.y)/8.*6.2832;let gp0=b.y;let R=a.w*(1.+.8*gp0*gp0);let r=(.16+.05*a.w)*(1.-gp0*.85);
let gp=b.y;let n=normalize(vec3f(b.x,0.,b.z));var s=normalize(cross(n,vec3f(0.,1.,0.)));let up=cross(s,n);
let ring=s*cos(an)+up*sin(an);let lp=ring*(R+cos(bn)*r)+n*sin(bn)*r;
o.wp=a.xyz+lp;o.n=normalize(lp-ring*R);o.uv=vec2f(an,bn);o.col=vec4f(0.,gp,0.,b.w);o.cp=u.vp*vec4f(o.wp,1.);return o;}
@fragment fn fsRi(i:EO)->@location(0) vec4f{let t=u.cam.w;let dist=distance(i.wp,u.cam.xyz);
let m=floor(i.col.w);let on=fract(i.col.w)>.3;var c=vec3f(.8,.95,1.);if(m>1.5){c=vec3f(1.,.78,.25);}if(m>2.5){c=vec3f(.85,.5,1.);}
if(m>3.5){c=vec3f(.3,1.,.85);}
let gp=i.col.y;let p=.65+.35*sin(i.uv.x*8.-t*4.);let k=select(1.,2.2,on)*(1.+5.*gp*(1.-gp)*4.)*(1.-gp);return vec4f(mix(c,vec3f(1.),gp*.6)*p*2.2*k*exp(-SV*dist*.2)*smoothstep(1.5,9.,dist),0.);}
@vertex fn vsHa(@builtin(vertex_index) vi:u32)->EO{let a=ent[${HB}u];let b=ent[${HB + 1}u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;o.uv=c;o.col=b;o.wp=a.xyz;o.cp=u.vp*vec4f(a.xyz+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*a.w,1.);return o;}
@fragment fn fsHa(i:EO)->@location(0) vec4f{let r=length(i.uv);let R=ent[${HB}u].w;let dc=distance(i.wp,u.cam.xyz);return vec4f(i.col.rgb*i.col.w*exp(-r*r*4.)*(1.-smoothstep(.8,1.,r))*smoothstep(R*.9,R*1.8,dc),0.);}
fn doV(vi:u32,ii:u32,want:f32)->EO{let a=ent[${DB}u+ii*2u];let b=ent[${DB}u+ii*2u+1u];var o:EO;if(floor(b.w)!=want){return deadE();}
let q=vi/6u;let c=cr(vi);let t=u.cam.w;let an=(f32(q%32u)+c.x)/32.*6.2832;let rr=(f32(q/32u)+c.y)/16.;let R=a.w;
let op=b.y;let e=op*op*(3.-2.*op);let n=normalize(vec3f(b.x,0.,b.z));let s=normalize(cross(n,vec3f(0.,1.,0.)));let up=cross(s,n);let rad=cos(an)*s+sin(an)*up;
var h=R*(.05*(1.-rr*rr)+.045*(1.-smoothstep(.29,.33,rr))+.03*smoothstep(.9,.94,rr)-.025*(1.-smoothstep(.02,.05,abs(rr-.62))));if(want>1.5){h=sin(rr*11.-t*1.7+sin(an*3.+t*.6)*1.3)*.25*rr+sin(an*5.+t)*.15*rr;}
var off=vec3f(0.);var rot=0.;if(want<1.5){off=s*R*2.15*e-n*R*.25*e;rot=-2.15*e;}let lp=rad*rr*R*1.06+n*h+off;o.wp=a.xyz+lp;o.n=normalize(n+rad*R*.2*rr/R);o.uv=vec2f(rr,an+rot);o.col=vec4f(0.,op,0.,b.w);o.cp=u.vp*vec4f(o.wp,1.);return o;}
@vertex fn vsDo(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{return doV(vi,ii,1.);}
@vertex fn vsVl(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{return doV(vi,ii,2.);}
@fragment fn fsDo(i:EO,@builtin(front_facing) ff:bool)->@location(0) vec4f{let rr=i.uv.x;let an=i.uv.y;let t=u.cam.w;let p=i.wp;var n=normalize(i.n);if(!ff){n=-n;}
let fw=length(fwidth(p));let fnn=normalize(cross(dpdx(p),dpdy(p)));let d1=nd(p*1.3);n=normalize(mix(n,fnn*sign(dot(fnn,n)),.7)+d1.yzw*.15);let dc=distance(p,u.cam.xyz);
let grv=1.-smoothstep(0.,.03,min(abs(rr-.36),abs(rr-.86)));let spk=(1.-smoothstep(0.,.05,abs(fract(an/6.2832*12.)-.5)*2.-.0))*step(.36,rr)*step(rr,.86)*0.;
var alb=mix(vec3f(.2,.18,.16),vec3f(.32,.28,.24),.5+.5*d1.x)*(1.-.45*grv);
let gl=1.-smoothstep(.0,.035,abs(rr-.62)+.02*sin(an*9.));let sig=(1.-smoothstep(.05,.12,abs(fract(an/6.2832*6.)-.5)))*step(.66,rr)*step(rr,.82);
let op=i.col.y;let em=vec3f(1.,.62,.15)*(gl*2.2+sig*1.2+(1.-smoothstep(.08,.22,rr))*1.6)*(.75+.25*sin(t*2.))*(1.+3.*op*(1.-op)*4.)*(1.-op*.8);
return vec4f(fog(lit(p,n,alb,.7,fw),p)+em*exp(-SV*dc*.35),1.);}
@fragment fn fsVl(i:EO)->@location(0) vec4f{let rr=i.uv.x;let an=i.uv.y;let t=u.cam.w;let lit2=fract(i.col.w)>.3;
let rip=.5+.5*sin(rr*26.-t*2.2+sin(an*4.+t*.7)*2.);let edge=smoothstep(.75,1.,rr);
var c=vec3f(.01,.04,.06)+vec3f(.1,.5,.6)*pow(rip,6.)*.35+vec3f(.2,.8,1.)*edge*.25;var al=.93-.25*edge;
if(lit2){c+=vec3f(.3,1.,1.)*(pow(rip,4.)*.8+.4*(1.-rr))*(.7+.3*sin(t*5.));al=.8;}
let op=i.col.y;if(op>0.){let hr=op*1.25-.1;let hole=smoothstep(hr-.06,hr+.06,rr);c=c*hole+vec3f(.5,1.,1.)*(1.-smoothstep(0.,.08,abs(rr-hr)))*2.*(1.-op);al=al*hole*(1.-smoothstep(.85,1.,op));}
let T=exp(-SV*distance(i.wp,u.cam.xyz)*.5);let fc=fog(c,i.wp);return vec4f(fc*al,al*mix(1.,T.g,.3));}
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
  P = { fi: RP(m, [lC, lE], 'vsFi', 'fsFi', { ds: DT, ms: A.MS || 4, b: ADD }), ri: RP(m, [lC, lE], 'vsRi', 'fsRi', { ds: DT, ms: A.MS || 4, b: ADD }), ha: RP(m, [lC, lE], 'vsHa', 'fsHa', { ds: DT, ms: A.MS || 4, b: ADD }),
    je: RP(m, [lC, lE], 'vsJe', 'fsJe', { ds: DT, ms: A.MS || 4, b: PRE }), dr: RP(m, [lC, lE], 'vsDo', 'fsDo', { ds: A.DS, ms: A.MS || 4 }), vl: RP(m, [lC, lE], 'vsVl', 'fsVl', { ds: DT, ms: A.MS || 4, b: PRE }) };
}
function fillEnt() {
  const act = G.st === 'play' || G.st === 'pause';
  let f = 0; const put = (x, y, z, s, dx, dy, dz, k) => { const e = (FI0 + f * 2) * 4; ENT[e] = x; ENT[e + 1] = y; ENT[e + 2] = z; ENT[e + 3] = s; ENT[e + 4] = dx; ENT[e + 5] = dy; ENT[e + 6] = dz; ENT[e + 7] = k; f++; };
  if (act) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), tvy = G.vy / Math.max(G.v, 1);
    for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, ph = WF[o + 3] + G.wt * 1.3, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, t = dx * fx + dz * fz;
      let hi = 0; if (G.st === 'play' && t > 0 && t < 30) { if (!ST.free) { lane(WF[o], WF[o + 2], LN); const lw = LN[0] - G.tw, ly = WF[o + 1] - G.ty; if (lw * lw + ly * ly * .5 < 3.1 * 3.1) hi = .5; } else { const lx = dx - fx * t, lz = dz - fz * t, ly = WF[o + 1] - (G.y + tvy * t); if (lx * lx + lz * lz + ly * ly * .5 < 3.1 * 3.1) hi = .5; } }
      put(WF[o] + Math.sin(ph) * .3, WF[o + 1] + Math.sin(ph * 1.7) * .25, WF[o + 2] + Math.cos(ph) * .3, hi ? .56 : .46, Math.cos(ph), 0, -Math.sin(ph), 1 + hi); }
    for (const gt of GROT) { const a = gt.pts[0], m = gt.pts[1];
      if (gt.open) put(a[0], a[1] + 5, a[2], .9, 0, 0, 1, 4);
      else if (gt.lock === 3) put(a[0], a[1] + 5, a[2], 1.5, 0, 0, 1, 5.3);
      if (gt.pearl) { const p = gt.pts[2], q = gt.pts[3]; put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 3, (p[2] + q[2]) / 2, 1.1, 0, 0, 1, 7); } }
    for (const K2 of KEYS) if (!K2.taken) { put(K2.x, K2.y + Math.sin(G.wt * 2 + K2.x) * .3, K2.z, .8, Math.cos(G.wt), 0, Math.sin(G.wt), 5 + [0, .3, .6][K2.t]); { const y0 = gy(K2.x, K2.z), y1 = -7, hl = (y1 - y0) / 2; put(K2.x, y0 + hl, K2.z, hl / 1.6, 0, 1, 0, 8 + [0, .3, .6][K2.t]); } put(K2.x, K2.y, K2.z, 2.6, 0, 0, 1, 4); }
    for (let i = 0; i < G.n; i++) { const o = i * 3, p = i ? (i - 1) * 3 : -1; const dx = p < 0 ? G.x - TF[o] : TF[p] - TF[o], dy = p < 0 ? G.y - TF[o + 1] : TF[p + 1] - TF[o + 1], dz = p < 0 ? G.z - TF[o + 2] : TF[p + 2] - TF[o + 2]; put(TF[o], TF[o + 1], TF[o + 2], TT[i] ? .6 : .38, dx, dy, dz, TT[i] ? 5 + [0, .3, .6][KEYS[TT[i] - 1].t] : 2); }
    for (let i = 0; i < nL; i++) { const o = i * 8; put(LF[o], LF[o + 1], LF[o + 2], .34, LF[o + 3], LF[o + 4], LF[o + 5], LF[o + 7] ? 2 : 3 + Math.min(.99, LF[o + 6] / 2.5)); }
  }
  for (let i = f; i < NFI; i++) ENT[(FI0 + i * 2) * 4 + 3] = 0;
  { let di = 0; if (act) for (const gt of GROT) { const op = gt.open ? (gt.openT != null ? (G.t - gt.openT) / 1.8 : 9) : 0; if (op >= 1 || gt.lock === 0 || gt.lock === 3) continue; for (const [mi, oi] of [[1, 0], [4, 5]]) { if (di >= ND) break; const m = gt.pts[mi], o = gt.pts[oi], dx = o[0] - m[0], dz = o[2] - m[2], l = Math.hypot(dx, dz) || 1, e = (DB + di * 2) * 4;
      ENT[e] = m[0] + dx / l * 1.5; ENT[e + 1] = m[1]; ENT[e + 2] = m[2] + dz / l * 1.5; ENT[e + 3] = 9.5; ENT[e + 4] = dx / l; ENT[e + 5] = op; ENT[e + 6] = dz / l; ENT[e + 7] = gt.lock === 2 ? 1 : (G.cyan ? 2.5 : 2); di++; } }
    for (; di < ND; di++) ENT[(DB + di * 2) * 4 + 7] = 0; }
  for (let r = 0; r < NR - 1; r++) { const e = (RI0 + r * 2) * 4, R = act ? RINGS[r] : null; if (!R || R.off) { ENT[e + 7] = 0; continue; } ENT[e] = R.x; ENT[e + 1] = R.y; ENT[e + 2] = R.z; ENT[e + 3] = R.rad; ENT[e + 4] = R.nx; ENT[e + 5] = R.gone ? Math.min(1, (G.t - R.gone) / 1.2) : 0; ENT[e + 6] = R.nz; ENT[e + 7] = R.gone && G.t - R.gone > 1.2 ? 0 : R.m + (R.on ? .5 : 0); }
  { const e = (RI0 + (NR - 1) * 2) * 4; if (false) { lane(G.x, G.z, LN); const fy = floorAt(LN[2]); ENT[e] = G.x; ENT[e + 1] = Math.max(fy + .4, G.y - 30); ENT[e + 2] = G.z; ENT[e + 3] = 1.3; ENT[e + 4] = 0; ENT[e + 5] = 1; ENT[e + 6] = 0; ENT[e + 7] = 4; } else ENT[e + 7] = 0; }
  for (let j = 0; j < MAXJ; j++) { const e = (JB + j * 2) * 4, J = act ? JEL[j] : null; if (!J) { ENT[e + 7] = 0; continue; } ENT[e] = J.x; ENT[e + 1] = J.y; ENT[e + 2] = J.z; ENT[e + 3] = j; ENT[e + 4] = .55; ENT[e + 5] = .2; ENT[e + 6] = 1; ENT[e + 7] = 1.3; }
  const h = HB * 4; // shoal glow: a soft light that grows with the tail
  if (act && G.n > 0) { const mid = Math.min(G.n - 1, G.n >> 1) * 3; ENT[h] = TF[mid]; ENT[h + 1] = TF[mid + 1]; ENT[h + 2] = TF[mid + 2]; ENT[h + 3] = 3 + Math.sqrt(G.n) * 1.4; ENT[h + 4] = 1; ENT[h + 5] = .6; ENT[h + 6] = .25; ENT[h + 7] = .05 + Math.min(G.n, 40) * .006; } else ENT[h + 3] = 0;
}

// ------------------------------------------------------------------ hooks for the renderer
let menuAng = 0;
window.__GAME = {
  prog(t) { const l = $('#ld'); if (l && G.st === 'load') l.textContent = t + ' You can pick a dive already.'; if (G.regenning) $('#ldt').textContent = t; },
  ready(api) {
    A = api; initGfx(); G.st = 'menu'; cg('loadingStop'); buildDive(worldDive); D = DIVES[worldDive];
    $('#ld').textContent = TOUCH ? 'Tap Play. Headphones recommended.' : 'Headphones recommended.'; $('#mplay').disabled = false; $('#mfree').disabled = false; profBench(); if (pendingDive != null) { const pd = pendingDive; pendingDive = null; startDive(pd); } else menu(); if (BOOT && BOOT.go && !!DIVES[BOOT.d].free === !!DIVES[worldDive].free) startDive(BOOT.d);
    window.gameState = () => ({ state: G.st, dive: G.di + 1, diveName: D.n, score: G.score, pearlsAt: D.T, pearls: G.pearls, tail: G.n, speed: +G.v.toFixed(1), flare: !!G.flare, timeLeft: +(DIVE_T - G.t).toFixed(1),
      cashIns: G.cash, cuts: G.cuts, streak: G.streak, grazes: G.grazes, longestTail: G.biggest, looseFish: nL, keys: [0, 1, 2].filter(t => keyIn(t) >= 0).map(t => KEYN[t]), secrets: G.secrets + '/' + GROT.length, pos: [+G.x.toFixed(1), +G.y.toFixed(1), +G.z.toFixed(1)], gameSpeed: SPEED });
    window.__ready = 1; if (Q.has('debug')) window.__dbg = { G, DIVES, RINGS, PRM, JEL, CAVES, startDive, sdf, hardDist, gy, GROT, KEYS, WHL, MG, MNT, mantaSpawn, whaleSpawn, SCH, WF, WS, get nW() { return nW; }, nextRing, get META() { return META; }, get SWI() { return SWI; }, metaSave, DE, achGive, get A() { return A; },
      tailPose(n, bend) { const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw); for (let i = 0; i < n; i++) { const d = 2.4 + i * 1.55, b = bend * Math.sin(d * .06) * d * .35; TF[i * 3] = G.x - sy * d + cy * b; TF[i * 3 + 1] = G.y + .9 * Math.sin(d * .11) - d * .03; TF[i * 3 + 2] = G.z - cy * d - sy * b; TT[i] = 0; TJ[i] = -99; } G.n = n; } };  // promo captures
  },
  frame(dt, c) {
    cgTick(); metaTick(Math.min(dt, .1) * (ST.gs || 1));
    const sdt = Math.min(dt, .12) * SPEED * (ST.gs || 1); G.wt += sdt; G.fdt = sdt;
    { // wingbeat follows the swim: faster flaps at speed, bigger strokes when climbing or accelerating, wings held up and still while flaring
      const acc = clamp((sp() - G.v) * .25, 0, .5), cl = clamp(G.climb, 0, 1) * .35, glide = G.v > 21 && !G.flare ? .55 + .45 * Math.abs(Math.sin(G.wt * .45)) : 1;
      G.flareK += ((G.flare ? 1 : 0) - G.flareK) * (1 - Math.exp(-sdt * 6)); G.flapPh += sdt * (2.4 + G.v * .16) * (1 - G.flareK * .6);
      const aT = ((.95 + G.v * .03 + acc * 1.4 + cl) * glide) * (1 - G.flareK * .65); G.flapA += (aT - G.flapA) * (1 - Math.exp(-sdt * 3)); }
    if (G.st === 'play') { let left = sdt; while (left > 0 && G.st === 'play') { const h = Math.min(left, 1 / 60); step(h); left -= h; } updHud(false); }
    hudTick(dt);
    if (G.st === 'menu' || G.st === 'load' || G.st === 'loading') { menuAng += sdt * .02; const mx = Math.cos(menuAng) * 120, mz = Math.sin(menuAng) * 120; cam.p[0] = mx; cam.p[1] = Math.min(-10, gy(mx, mz) + 16); cam.p[2] = mz; cam.yaw = Math.atan2(-Math.sin(menuAng), Math.cos(menuAng)) + .5; cam.pitch = -.1; G.x = mx + Math.sin(cam.yaw) * 12; G.y = cam.p[1] - 3; G.z = mz + Math.cos(cam.yaw) * 12; G.yaw = cam.yaw; }
    else { // chase camera; glance springs back
      G.glance = 0;
      if (!ST.free && crCount > 30) { trailAt(7.5, TP); const k = 1 - Math.exp(-dt * 6); CP[0] += (TP[0] - CP[0]) * k; CP[1] += (TP[1] + 3.2 - CP[1]) * k; CP[2] += (TP[2] - CP[2]) * k; } else {
      const pitch = Math.atan2(G.vy, G.v) * .85, yw = G.yaw + G.glance, cpp = Math.cos(pitch), spp = Math.sin(pitch), cx = G.x - Math.sin(yw) * (cpp * 7.5 + spp * 3.4), cy = G.y - spp * 7.5 + cpp * 3.4, cz = G.z - Math.cos(yw) * (cpp * 7.5 + spp * 3.4), k = 1 - Math.exp(-dt * 5);
      CP[0] += (cx - CP[0]) * k; CP[1] += (cy - CP[1]) * k; CP[2] += (cz - CP[2]) * k; }
      if (A.SDG) { const hx = G.x, hy = G.y + 1.2, hz = G.z, dx = CP[0] - hx, dy = CP[1] - hy, dz = CP[2] - hz, L = Math.hypot(dx, dy, dz) || 1; let t = 0, lim = L;
        while (t < L) { if (sdf(hx + dx / L * t, hy + dy / L * t, hz + dz / L * t) < 1.1) { lim = Math.max(1.2, t - .8); break; } t += .5; }
        if (lim < L) { CP[0] = hx + dx / L * lim; CP[1] = hy + dy / L * lim; CP[2] = hz + dz / L * lim; } }
      cam.p[0] = CP[0]; cam.p[1] = CP[1]; cam.p[2] = CP[2];
      const lp2 = Math.atan2(G.vy, G.v) * .85, lx = G.x + Math.sin(G.yaw) * 6 * Math.cos(lp2) - CP[0], ly = G.y + 1 + Math.sin(lp2) * 6 - CP[1], lz = G.z + Math.cos(G.yaw) * 6 * Math.cos(lp2) - CP[2]; cam.yaw = Math.atan2(lx, lz); cam.pitch = Math.atan2(ly, Math.hypot(lx, lz)); }
    if (PHOTO) { PHOTO.a += dt * .05; const f = D.floor, tx = PHOTO.x, ty = f + 10, tz = PHOTO.z, r = PHOTO.r; cam.p[0] = tx + Math.cos(PHOTO.a) * r; cam.p[2] = tz + Math.sin(PHOTO.a) * r; cam.p[1] = Math.min(-9, Math.max(gy(cam.p[0], cam.p[2]) + 4, f + 22));
      const lx = tx - cam.p[0], ly = ty - cam.p[1], lz = tz - cam.p[2]; cam.yaw = Math.atan2(lx, lz); cam.pitch = Math.atan2(ly, Math.hypot(lx, lz)); }
    c.p[0] = cam.p[0]; c.p[1] = cam.p[1]; c.p[2] = cam.p[2]; c.yaw = cam.yaw; c.pitch = cam.pitch;
    musicTick(dt); fillEnt(); A.dev.queue.writeBuffer(entB, 0, ENT);
    return G.wt;
  },
  uni(UF) {
    const k = !D.free && (G.st === 'play' || G.st === 'pause' || G.st === 'end') ? clamp(G.t / DIVE_T, 0, 1) : 0; UF[74] = (D.light[0] + (D.light[1] - D.light[0]) * k) * (G.hurtT > 0 ? 1 - G.hurtT * .25 : 1);
    UF[108] = G.whx; UF[109] = G.why; UF[110] = G.whz; UF[111] = D.free ? (WHL[0].on ? WHL[0].sg || 0 : 0) : D.whale ? G.wsg || 0 : 0; UF[112] = G.wdx || 0; UF[113] = 0; UF[114] = G.wdz || 1; UF[115] = 1;
    for (let k = 0; k < 5; k++) { const m = MNT[k], o = 144 + k * 8, on = D.free && m.on; UF[o] = on ? m.x : 0; UF[o + 1] = on ? m.y : -5000; UF[o + 2] = on ? m.z : 0; UF[o + 3] = on ? m.bk : 0; UF[o + 4] = on ? Math.sin(m.h) : 0; UF[o + 5] = 0; UF[o + 6] = on ? Math.cos(m.h) : 1; UF[o + 7] = 0; }
    if (D.free && G.w2x != null) { UF[136] = G.w2x; UF[137] = G.w2y; UF[138] = G.w2z; UF[139] = WHL[1].on ? WHL[1].sg || 0 : 0; UF[140] = G.w2dx; UF[141] = 0; UF[142] = G.w2dz; UF[143] = 1; } else UF[143] = 0;
    const pitch = Math.atan2(G.vy, G.v), cp = Math.cos(pitch); UF[116] = G.x; UF[117] = G.y; UF[118] = G.z; UF[119] = G.turn * .62;
    UF[120] = Math.sin(G.yaw) * cp; UF[121] = Math.sin(pitch); UF[122] = Math.cos(G.yaw) * cp; UF[123] = G.st === 'menu' || G.st === 'load' || G.st === 'loading' ? 0 : PHOTO ? 1e-4 : swim().scale;
    UF[186] = SWI; UF[187] = skinCode(); UF[188] = SWI === 1 && G.shellCd <= 0 ? 1 : 0; UF[189] = G.shellFx || 0; UF[190] = [12, 4, 0][ST.inkm] || 0; UF[191] = G.dashT > 0 ? 1 : 0;
    UF[128] = D.sun[0] + (D.sun[1] - D.sun[0]) * k; UF[129] = 0;
    UF[124] = G.flapPh; UF[125] = G.flapA; UF[126] = clamp(G.turn * .45, -.5, .5); UF[127] = G.flareK;
  },
  draw(r) { if (!P) return; r.setBindGroup(1, gE); r.setPipeline(P.dr); r.draw(32 * 16 * 6, ND); r.setPipeline(P.vl); r.draw(32 * 16 * 6, ND); r.setPipeline(P.ha); r.draw(6); r.setPipeline(P.ri); r.draw(48 * 8 * 6, NR); r.setPipeline(P.je); r.draw((10 * 24 + 12 * 10 + 4 * 12) * 6, MAXJ); r.setPipeline(P.fi); r.draw(6, NFI); }
};
/*META*/
scr('#menu');
})();
