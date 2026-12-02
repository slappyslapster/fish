// LUMEN TIDE: a manta explores open seabeds, sweeps glowfish into a blazing tail, cashes it in at rings and hunts key fish for hidden grottos.
// Game layer over the shared WebGPU reef renderer (index.src.html). Each dive regenerates its own looping valley.
(() => {
'use strict';
var ROAD, HAZ, RUNMETA;  // Tide Run modules (game/road.js, hazards.js, runmeta.js) assign these at the bottom; null or undefined = not present
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem('cs_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cs_' + k, JSON.stringify(v)); } catch (e) {} } };
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), SPEED = Math.max(.25, Math.min(16, +(Q.get('speed') || 1)));
let TOUCH = matchMedia('(pointer:coarse)').matches || Q.has('touch');  // a first guess; on CrazyGames the SDK's device type replaces it (setTouch)
const ST = Object.assign({ q: 0, music: .7, sfx: .8, sens: 1, inv: 0, gs: 1, ft: 0, free: 1, tc: 0, mc: 0 }, LS.get('set', {}));  // mc: 1 = capture the mouse (pointer lock); 0 = point to steer (the default since the retention pass)
// High keeps full resolution and plant density but Medium's chunk size: at lod 1 the seabed wanted ~240 chunks for the renderer's 160 slots,
// so patches of terrain (and cave walls) were never built
const QP = [{ lod: 2, dens: 1.55, scale: .6, parts: 12000 }, { lod: 1.5, dens: 1.2, scale: .8, parts: 20000 }, { lod: 1.5, dens: 1, scale: 1, parts: 30000 }];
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
      try { const dv = S.user && S.user.systemInfo && S.user.systemInfo.device && S.user.systemInfo.device.type; if (dv && !Q.has('touch')) setTouch(dv !== 'desktop'); } catch (e) {}
      const q = CG.q.splice(0); for (const [f, a] of q) cg(f, ...a); cgProgress(); metaCloud(); }).catch(off); };
  cg('loadingStart');  // the game starts loading now (shaders, the first seabed); loadingStop once the menu is usable
  if (window.CrazyGames && window.CrazyGames.SDK) go(); else { const e = document.createElement('script'); e.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'; e.async = true; e.onload = go; e.onerror = off; document.head.appendChild(e); } })();
// anonymous counters (tools/stats.php or tools/stats_worker.js): one 'boot' per page load and one 'nogpu' with the reason, browser and OS
// family only (no IDs, no cookies). Off until STATS_URL is set to the hosted endpoint; never sent with ?debug
const STATS_URL = '';
function beacon(e, r = '') { if (!STATS_URL || Q.has('debug')) return; try { const ua = navigator.userAgent,
    b = /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other',
    o = /Android/.test(ua) ? 'android' : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Windows/.test(ua) ? 'windows' : /CrOS/.test(ua) ? 'chromeos' : /Mac OS X/.test(ua) ? 'mac' : /Linux/.test(ua) ? 'linux' : 'other',
    u = STATS_URL + (STATS_URL.includes('?') ? '&' : '?') + 'e=' + e + '&r=' + encodeURIComponent(r) + '&b=' + b + '&o=' + o;
  if (!(navigator.sendBeacon && navigator.sendBeacon(u))) fetch(u, { mode: 'no-cors', keepalive: true }).catch(() => {}); } catch (x) {} }
beacon('boot');
// gameplayStart while the player is actually swimming; gameplayStop on every break (intro card, pause, end card, menus, loading)
// Tide Run: the gift card, the Retry overlay and the hold while a retry streams the road start back in are still gameplay (no gameplayStop)
function cgTick() { const p = G.st === 'play' || G.st === 'gift' || G.st === 'runover' || (G.st === 'intro' && G.keepCG); if (p !== CG.play) { CG.play = p; cg(p ? 'gameplayStart' : 'gameplayStop'); } }
// completion: the three dives, each worth a third, split evenly between its pearls, rings and secrets; 100 only when every dive is complete
function cgProgress() { let t = 0; for (let i = 0; i < 3; i++) { const L = DIVES[i].locks.length, rt = PROG.rtot[i]; t += (Math.min(PROG.pearls[i], 3) / 3 + (rt ? Math.min((PROG.rings[i] || 0) / rt, 1) : 0) + (L ? Math.min((PROG.secrets[i] || 0) / L, 1) : 1)) / 9; }
  let pct = Math.floor(t * 100 + 1e-6); pct = [0, 1, 2].every(diveDone) ? 100 : Math.min(pct, 99); if (pct !== CG.pct) { CG.pct = pct; cg('reportGameCompletedPercentage', pct); } }
const saveProg = () => { LS.set('prog', PROG); cgProgress(); };
const PROG = Object.assign({ best: [0, 0, 0, 0, 0], pearls: [0, 0, 0, 0, 0], secrets: [0, 0, 0, 0, 0], rings: [0, 0, 0, 0, 0], rtot: [0, 0, 0, 0, 0], tut: 0 }, LS.get('prog', {})); if (!PROG.secrets) PROG.secrets = [0, 0, 0, 0, 0]; if (!PROG.rings) PROG.rings = [0, 0, 0, 0, 0]; if (!PROG.rtot) PROG.rtot = [0, 0, 0, 0, 0]; PROG.unlocked = 5;  // every dive is open from the start
// a dive is complete when all three pearls (score targets), every ring and every secret pearl have been earned (best run of each)
const ringsDone = () => RINGS.reduce((n, R) => n + (R.gone && !R.bonus && !R.starter ? 1 : 0), 0);
const diveDone = i => PROG.pearls[i] >= 3 && PROG.rtot[i] > 0 && PROG.rings[i] >= PROG.rtot[i] && (PROG.secrets[i] || 0) >= DIVES[i].locks.length;
const nextDive = () => { const i = PROG.pearls.slice(0, 3).findIndex(p => p === 0); return i < 0 ? 0 : i; };
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ------------------------------------------------------------------ dives: open seabeds, each with its own landmark, grottos and keys
// lock kinds: 0 open cave (lantern), 1 hidden (cyan key lights it), 2 sealed door (gold key opens it), 3 jelly-guarded (violet key calms them)
// terrain: tr = [hills, canyon depth, ridge height, terraces] , tq = [canyon edge (lower = wider), roughness, biome mixing, crag noise]
const DIVES = [
  { n: 'Kelp Plains', tag: 'Late sun · rolling plains', marks: ['fluke', 'arch'], lms: [0, 1, 2], seed: 3.1, floor: -38, tr: [.7, 7, 5, 0], tq: [.82, .8, 0, 1], sun: [1, .75], light: [1, .62], mesas: 6, spires: 22, arches: 3, jel: 1, isles: 0, whale: 0, locks: [0, 0, 2], T: [800, 2200, 4200],
    intro: 'Rolling plains under a late sun. Glowfish join your tail and make you faster; fly through a ring to cash the tail in. A sinkhole leads down into the Kelp Warrens: follow the fish to the gold ring in the great chamber; two side passages hide secret pearls. A sealed grotto in a mesa opens for a gold key fish.' },
  { n: 'Wreck Canyons', tag: 'Deep canyons · the sunken ship', marks: ['ship', 'temple'], lms: [3, 4, 5], seed: 21.9, floor: -30, tr: [1, 28, 6, 0], tq: [.66, 1.1, 0, 1.5], cx: [1.9, 1, 24, .7], sun: [.85, .55], light: [.9, .56], mesas: 7, spires: 26, arches: 3, jel: 3, isles: 0, whale: 0, locks: [0, 0, 2, 1], T: [1900, 4200, 7000],
    intro: 'A maze of deep canyons cut through a high reef, with the old sunken ship somewhere below. Two cave systems run under the canyons, each with a gold ring and a secret pearl. Two grottos in the mesas are locked: one by a sealed door (gold key), one by a hidden veil (cyan key). Four secrets to find.' },
  { n: 'Night of the Isles', tag: 'Night · terraces · the whale', marks: ['ribs'], lms: [6, 7, 8, 9], seed: 33.3, floor: -40, tr: [1.1, 10, 16, .85], tq: [.8, 1, 0, 1], sun: [.12, .08], light: [.85, .7], mesas: 7, spires: 18, arches: 2, jel: 4, isles: 14, whale: 1, locks: [0, 0, 2, 1, 3], T: [2600, 5600, 9000],
    intro: 'Night over stepped basalt terraces and floating isles. The whale roams with a ×3 ring on its back, and two cave systems wind beneath the terraces. Three mesa grottos hold secrets: one behind a sealed door (gold key), one behind a hidden veil (cyan key), and one guarded by jellies: slip past them. Five secrets to find.' },
  { n: 'Free Swim', tag: 'Endless · no timer', free: 1, kelp: -.12, wr: 1320, marks: ['fluke', 'arch', 'ship', 'temple', 'ribs'], lms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], seed: 47.5, floor: -36, tr: [1, 18, 12, .5], tq: [.75, 1, 1, 1.2], sun: [1, .7], light: [.95, .6], mesas: 20, spires: 46, arches: 8, jel: 6, isles: 14, whale: 1, locks: [0, 0, 0, 0, 0, 0], T: [0, 0, 0],
    intro: 'An endless sea, built around you as you swim. Plains, canyons, ridges and terraces drift into one another, with landmarks, caves, the sunken ship and the whale. Schools of fish, jellies and whales drift by. Nothing to catch, no rings, no clock: just swim. Pause (Esc) to leave.' },
  // Tide Run (PLAY): today's streamed sea with Free Swim's terrain settings, plus fish, rings, the sun/light meter, hazards and gifts along the tide road
  { n: 'Tide Run', tag: "Today's tide road · keep the sun up", free: 1, run: 1, kelp: -.12, wr: 1320, marks: ['fluke', 'arch', 'ship', 'temple', 'ribs'], lms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], seed: 47.5, floor: -36, tr: [1, 18, 12, .5], tq: [.75, 1, 1, 1.2], sun: [1, .7], light: [.95, .6], mesas: 20, spires: 46, arches: 8, jel: 6, isles: 14, whale: 1, locks: [0, 0, 0, 0, 0, 0], T: [0, 0, 0],
    intro: 'Follow the tide road. Gather glowfish and fly them through rings: every cash-in lifts the sun. When the sun sets, the run is over.' },
  // Riptide (Canyon Rush, code flag rush): one endless forward canyon, faster the further you go; your shoal guards you
  { n: 'Riptide', tag: "Today's canyon · how far can the current take you", free: 1, run: 1, rush: 1, kelp: -.12, wr: 1320, marks: ['fluke', 'arch', 'ship', 'temple', 'ribs'], lms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], seed: 47.5, floor: -36, tr: [1, 18, 12, .5], tq: [.75, 1, 1, 1.2], sun: [1, .7], light: [.95, .6], mesas: 20, spires: 46, arches: 8, jel: 6, isles: 14, whale: 1, locks: [0, 0, 0, 0, 0, 0], T: [0, 0, 0],
    intro: 'Swim the canyon as far as the current takes you. Steer through the gaps; your shoal guards you.' }
];
const RUNI = DIVES.findIndex(d => d.run && !d.rush), RSHI = DIVES.findIndex(d => d.rush);
const DIVE_T = 360; let WR = 440;  // seconds per dive, playable radius (free swim is wider)
const KEYC = [[.3, .95, 1], [.85, .45, 1], [1, .8, .2]], KEYN = ['cyan', 'violet', 'gold'];
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
let D = DIVES[0];
// ------------------------------------------------------------------ Tide Run state (shapes fixed in lt_features/tiderun_contract.md)
var RUN = { hq: [], tl: {}, on: 0, light: 70, lightMax: 120, zone: 1, beat: 'rest', biome: 'open', dist: 0, s: 0, t: 0, gifts: [], second: 0, cashN: 0, cause: '', best: 0, runs: 0,
  grace: 0, rings: 0, first: 0, dusk: 0, shown: 70, gain: 0, gainT: 0, res: null };  // extras: grace (Last light s left), rings (cash-ins), first (run 1 ever), shown (the sun gauge, eased)
var MOD = { catchR: 1, lightPerCash: 1, drain: 1, ringMag: 1, ringRad: 1, streakCap: 4, graze2: 0, cutHalf: 0, looseWin: 1, perFish: 1, cdMul: 1, keyRate: 1, nipBlock: 0, currentRide: 1, inkSight: 0, urchinProof: 0, geyserSurf: 0, windTail: 5, restLight: 1 };  // gift knobs (runmeta.js writes them; windTail, restLight are its perks); ls.js reads them at the existing knob sites, only when D.run
const MOD0 = Object.assign({}, MOD);  // the defaults, restored at every run start
// Riptide (Canyon Rush). rushV(s) is the speed envelope the canyon is built for (road.js calls it at build time); the swimmer's real
// speed rises in +1 m/s gears at each Opening and never exceeds it. m: metres down the canyon (best reached this run), tier per tierLen m
var RUSH = { openT: 30, guardCap: 12, armDelay: 15, armT: 0, shedAllTier: 2, armed: 0, graceS: null, idleH: .1, idleV: .7, catchGap: .6,  /* rebuilding after a hit: one fish per catchGap s (the first shoal comes at full rate) */ looseLock: 1.2, pull: 0, lastCatch: -9, k: .004, capAdd: 12, tierLen: 600, m: 0, tier: 0, best: 0, hits: 0, gear: 0, bonus: 0, rings: 0, fish: 0, grace: 0, told: {}, res: null, dir: [0, 1], bestTold: 0 };
function rushSp() { return Math.min(swim().base + RUSH.gear, rushV(RUSH.m)); }  // the swimmer's speed in gears, never above the envelope
function rushV(s) { const b = swim().base; return Math.min(b + RUSH.capAdd, b + RUSH.k * Math.max(0, s)); }
// the seed per mode: Riptide has its own canyon of the day
function roadReset(d) { if (ROAD && ROAD.reset) { if (d.rush) ROAD.reset(DSEED ^ 0x5bd1, { rush: 1 }); else ROAD.reset(DSEED); } }
// ?nolightloss (and ?auto unless ?lightloss): the sun never sets, so autopilot recordings keep going; ?auto&lightloss measures real runs
const NOLL = Q.has('nolightloss') || (AUTO && !Q.has('lightloss'));
// --light-- the light meter as pure functions: tools/tiderun/harness.js cuts this block out and simulates run lengths with it
// The sun is the run's clock: it sinks by `drain` s per s and every cash-in lifts it. Rest beats and dusk (< 15 s) drain slower so a struggling
// player gets a fair last chance; each zone (a full beat cycle) drains 20% faster. Hazards take fish, darkness takes light: cuts cost no light.
// Every light constant lives here (the verifier's light_sim.mjs re-simulates from this table; keys follow its CONTRACT names):
//   start/cap: starting and maximum light (s); refill = clamp(refA + refB·tail, refMin, refMax) × gold on gold (×4 grotto) rings × restLight (perk) on rest beats;
//   graze: s per graze; drainZ: extra drain per zone; first: drain factor for run 1 ever; hold: run 1 ever holds the sun until its first cash-in or this many s;
//   rest, dusk: drain factors on rest beats and below duskAt s; swTail/swT: "Last light" needs a tail this long and gives this many s;
//   lpcMax, drainMin, perFishMax: caps on the stacked gift multipliers (MOD.lightPerCash, MOD.drain, MOD.perFish)
const LIGHT = { start: 70, cap: 120, refA: 2, refB: .5, refMin: 4, refMax: 25, gold: 2, graze: 1, cut: 0, base: 1, drainZ: .25, first: 1, hold: 15, rest: .5, dusk: .7, duskAt: 15, swTail: 5, swT: 8,
  lpcMax: 1.2, drainMin: .85, perFishMax: 1.15 };
function lightGain(n, m, mod, rest) { return clamp(LIGHT.refA + LIGHT.refB * n, LIGHT.refMin, LIGHT.refMax) * Math.min(mod.lightPerCash, LIGHT.lpcMax) * (m >= 2 ? LIGHT.gold : 1) * (rest ? mod.restLight || 1 : 1); }
function lightDrain(light, zone, beat, hazMul, firstRun, mod) { return LIGHT.base * Math.max(mod.drain, LIGHT.drainMin) * (1 + LIGHT.drainZ * (zone - 1)) * hazMul * (beat === 'rest' || beat === 'rest2' ? LIGHT.rest : 1) * (light < LIGHT.duskAt ? LIGHT.dusk : 1) * (firstRun ? LIGHT.first : 1); }
// without game/road.js the beats come from the distance swum: one cycle (a zone) is rest, build, peak, rest, peak, ~2 min at run speed
const FBEAT = [['rest', 450], ['build', 550], ['peakA', 500], ['rest2', 400], ['peakB', 500]], FCYC = 2400;
function fallbackBeat(d) { const z = Math.floor(d / FCYC), r = d - z * FCYC; let a = 0; for (const [b, L] of FBEAT) { a += L; if (r < a) return { beat: b, zone: z + 1, biome: b === 'peakA' ? 'canyon' : b === 'peakB' ? 'cave' : b === 'build' ? 'spires' : 'open' }; } return { beat: 'peakB', zone: z + 1, biome: 'cave' }; }
// --/light--

// world content of the current dive
const MAXW = 800, MAXT = 140, MAXL = 200, NR = 40, MAXJ = 40;
const WF = new Float32Array(MAXW * 4), WS = new Float32Array(MAXW), WGF = new Uint8Array(MAXW);  // WGF: Tide Run golden-shoal fish  // wild fish: home xyz + phase, state (>0 = respawn timer)
let nW = 0;
const SCH = [], RINGS = [], PRM = [], JEL = [], MESAS = [], GROT = [], KEYS = [], SPOTS = [], JFIELDS = []; let SHIPB = null, LMA = 0, LMB = 0; const MARKS = []; const CAVES = [];
function prim(kind, x, y, z, b0, b1, b2, yaw) { const q = { k: kind, x, y, z, b0, b1, b2, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; PRM.push(q); return q; }
function addFish(x, y, z) { if (nW >= MAXW) return; for (let k = 0; ; k++) { if (sdf(x, y, z) >= 1.3 && hardDist(x, y, z) >= 1) break; y += 1.5; if (k > 12 || y > -6) return; } WF[nW * 4] = x; WF[nW * 4 + 1] = y; WF[nW * 4 + 2] = z; WF[nW * 4 + 3] = rnd() * TAU; WS[nW] = 0; WGF[nW] = 0; nW++; }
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
  MNT.forEach((m, k) => { if (m.dark || m.wr) return; m.on = k < n ? 1 : 0; m.o = OFF[k]; m.x = MG.x; m.y = MG.y; m.z = MG.z; m.h = MG.h; m.bk = 0; m.lag = .6 + Math.random() * .6; }); }
function mantasFree(dt) {
  if (!MG.on) { MG.cd -= dt; if (MG.cd <= 0) { MG.cd = MANTA_EVERY; if (Math.random() < MANTA_CHANCE) mantaSpawn(); } }
  else { const ax = MG.x + Math.sin(MG.h) * 30, az = MG.z + Math.cos(MG.h) * 30, h0 = MG.h; // weave, steer round high ground
    if (gy(ax, az) > MG.y - 6) MG.h += dt * .8; else MG.h += Math.sin(G.t * .23 + MG.ph) * .22 * dt;
    MG.bk += (Math.max(-.55, Math.min(.55, -(MG.h - h0) / Math.max(dt, 1e-3) * 2.2)) - MG.bk) * Math.min(1, dt * 2);
    MG.x += Math.sin(MG.h) * MG.v * dt; MG.z += Math.cos(MG.h) * MG.v * dt; MG.y += (Math.max(MG.by + Math.sin(G.t * .35 + MG.ph) * 2.5, Math.min(-8, gy(MG.x, MG.z) + 6)) - MG.y) * Math.min(1, dt * .6);
    if (Math.hypot(MG.x - G.x, MG.z - G.z) > 430) { MG.on = 0; MG.cd = MANTA_EVERY; MNT.forEach(m => { if (!m.dark && !m.wr) m.on = 0; }); }
    const sh = Math.sin(MG.h), ch = Math.cos(MG.h);
    for (const m of MNT) { if (!m.on || m.dark || m.wr) continue; const tx = MG.x + ch * m.o[0] + sh * m.o[1], tz = MG.z - sh * m.o[0] + ch * m.o[1], ty = MG.y + m.o[2] + Math.sin(G.t * .5 + m.lag * 7) * .8, k = Math.min(1, dt * m.lag * 1.5);
      const px = m.x, pz = m.z; m.x += (tx - m.x) * k; m.z += (tz - m.z) * k; m.y += (ty - m.y) * k; const vx = m.x - px, vz = m.z - pz; if (vx * vx + vz * vz > 1e-6) m.h = Math.atan2(vx, vz); m.bk += (MG.bk - m.bk) * Math.min(1, dt * 1.5); } } }
function freeJellies(px, pz) { const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), F = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let f = 0; f < 2; f++) { const i = ci + a, j = cj + b; cellRng(i * 29 + 1 + f * 7, j * 31 + 7); if (rnd() > .55) continue; const x = (i + rr(.1, .9)) * CELL, z = (j + rr(.1, .9)) * CELL;
    if (ISL.some(I => Math.hypot(I[0] - x, I[1] - z) < I[2] * 1.1)) continue; const n = 4 + (rnd() * 4 | 0), r = rr(16, 30), J = [];
    for (let k = 0; k < n; k++) J.push({ cx: x, cy: D.floor + 12, cz: z, fy: 0, R: r * (.3 + .7 * rnd()), ph: rnd() * TAU, w: rr(.08, .2) * (rnd() < .5 ? -1 : 1), h: rr(-4, 6), x: 0, y: 0, z: 0, r: 1.5 }); F.push([Math.hypot(x - px, z - pz), J]); }
  F.sort((a, b) => a[0] - b[0]); JEL.length = 0; const cap = D.run ? 24 : MAXJ; for (const [, J] of F) for (const j of J) if (JEL.length < cap) JEL.push(j); }  // runs leave 16 slots for hazards.js jelly blooms
function islandAt(i, j) { cellRng(i * 17 + 9, j * 23 + 3); if (rnd() > .13) return null; const R = rr(110, 190), p = cellSpot(i, j, R * 1.3, R * .8); if (!p || Math.hypot(p.x, p.z) < 450) return null; return [p.x, p.z, R, rr(5, 18)]; }
function findIsland(px, pz) { const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), keep = SPOTS.slice(); let best = null, bd = 1e18;
  for (let r = 0; r <= 8 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; SPOTS.length = 0; SPOTS.push({ x: 0, z: 0, r: 70 }, { x: FX.sx, z: FX.sz, r: 40 }, { x: FX.fx, z: FX.fz, r: 30 }); const I = islandAt(ci + a, cj + b); if (I) { const d = Math.hypot(I[0] - px, I[1] - pz); if (d < bd) { bd = d; best = I; } } }
  SPOTS.length = 0; SPOTS.push(...keep); return best; }
function buildEndless(px, pz) {
  const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL); cellKey = ci + ',' + cj;
  PRM.length = 0; MESAS.length = 0; GROT.length = 0; CAVES.length = 0; SPOTS.length = 0; MARKS.length = 0; LMK.length = 0; LMR.length = 0; LMF.length = 0; CSYS.length = 0; ISL.length = 0;
  SPOTS.push({ x: 0, z: 0, r: 70 }, { x: FX.sx, z: FX.sz, r: 40 }, { x: FX.fx, z: FX.fz, r: 30 });
  SHIPB = { x: FX.sx, z: FX.sz, y: D.floor + 2, yaw: .8 }; MARKS.push({ x: FX.sx, z: FX.sz, yaw: .8, kind: 'ship' }, { x: FX.fx, z: FX.fz, yaw: 2.1, kind: 'fluke' });
  const cells = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cells.push([ci + a, cj + b]);
  // Tide Run: the road's set pieces and caves go in first; it may push SPOTS along its corridor so the generic fill below keeps off it
  if (D.run && ROAD && ROAD.build) ROAD.build(px, pz);
  // rare islands: big seamounts that rise through the surface
 for (const [i, j] of cells) { const I = islandAt(i, j); if (I) { ISL.push(I); SPOTS.push({ x: I[0], z: I[1], r: I[2] * 1.35 }); } }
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
  for (const [i, j] of cells) caveSystem(i, j); if (D.run && ROAD && ROAD.post) ROAD.post(px, pz);  // optional: the road prunes generic pieces that ended up on it
  CSYS.sort((a, b) => (b.road ? 1 : 0) - (a.road ? 1 : 0) || Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)); while (CSYS.length > 8) CSYS.pop();  // road caves (road: 1) keep their slots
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
// a dive's cave systems: a sinkhole shaft, a main gallery through big chambers (a gold ring hangs in the largest), a second shaft out,
// and side loops off the gallery to secret chambers (an open "grotto" with a secret pearl). Everything is planned against the dive's
// measured seabed height (CAVE_HT, sampled once from the generator) so every roof keeps at least ROOF metres of rock above it.
const CAVE_PLAN = [[{ n: 'The Kelp Warrens', s: 2, len: 8, R: [8, 9], V: 4.6, turn: .2, L: [24, 30], sr: 5.6, ch: 2 }], [{ n: 'The Drowned Galleries', s: 1, len: 9, turn: .45 }, { n: 'The Undercroft', s: 1, len: 8, turn: .45 }], [{ n: 'The Moon Hollows', s: 1, len: 9, turn: .45 }, { n: "The Whale's Throat", s: 1, len: 9, turn: .45 }]];
const CAVE_HT = /*CAVEHT*/{0:{o:-480,s:16,n:61,d:"8e/3+PP49fX3/Pr99vPz+/z19fz89vK3sa+wsbGxsbOysrOztMj39fj7/fv2/vv29vfx+Pb09Pr19PT07/vz9fb09/v39PP99/b08vPx9vj03bOzsrGwsLGysrOzs7Kys7OysrXg/P348vX4+/n1+vf19fbw8PPz8fL9+Pf19Pr19PX3/fX19vj08fj4t7Szs7Kwr6+wsrGysrKysbKzsbGvpLK79vj29fn59Pb39fX39/P19fLy+vn29PT68vT3+Pnz8vb88cKztLW0s7KxsK+vsLCwsrGxsbKzs7Kxsaaxs7K68fX5+fb09/b09fz19fTz9PT19PT1+PL2+Pj08fH117W0tLS1tbSzsrGxsLGxsLGxsbGytLOysbOlrLa0s7P2+fz69fn38/L79vLx9Pj89fX3+Pr08/b6+ff5zrW1tLS1tbW1tbOzsbGxsbGxsbGys7W0s7Ozqqivtra3tvb79/f8/Pv5+PH3+/vz/Pf6+PT88/D0/Pjqtra1tbW1tre2tra1tbOysrGwsLCxsrO0tbS0ta+prrq7t7a3tun18vL1/Pn49/j79fr2+vn0+/T2+fzEuLe3tra3t7e3t7a2tbW1tLOxr7CwsbK0tLS0tLSyrK26vLu3t7a2yvH1+fz59fb4+vb39/r49Pf09/jrubm4t7e3uLi3t7e2trW0tLSzsbCxsLGztLW0s7W2sKyuubu9uLa2trb1+fz89/P2+Pj39fr69/Tz8/Lmv7y6ubi4uLm4tra1tba2tLS0s7GxsbCxsrS0s7S0rqqrtLu7vrm2t7a2te77+vP09/j29/34+/z59PLOusC9u7q5ubi4ubi2tLO0tLSzs7KxsrGxsbK0s7OwqKaosbu7vb26ubi2tra4w/Lz+Pj29PX89/T09/nruru/wbu7ure1tbS3trSzs7SzsrKxsLGysrSzs7SzqKaos7S5ur27urm4t7e2tba48vbz8vT6+fjy8vb1ubq6v8C7u7i1tbSztLa1s7SzsrKxsLGysrKzs7Oyq6aostDAtbm8uLm4uLe3t7W3t8P09fb29vj28vL2urm6urq/vbu3tbO0tbS4tbS0s7OxsbCwsLGztLKwrKajrO3u7ezv7c25ubi3t7e4t7i58vf69/T49PLz5Lq6urq7wL+8t7Ozt7S0urq5uba1tLOysLGzsrGvrKekpbPu7u/u7+7uuLi3t7e4uLm5us/3+/r1+Pv29rq5urq7u7/Av7mytLSzt727u7q4tbW0tbSys7Kwqqeioqu17e/v7+/u7re3tra3ubi6urq7+Pb2+PT29cG4uLm6urq7vcHDvbe0try9u7u4ubS0tLa4t7W2saqko6Sv2u3v7+/w7u62tra2t7i6uru6utfz8fP2+eq4uLe3ubi2tbe9wcHAvL6+vLu5u7i1tra2uLi5trmvpaSnsrPt7u/u7e6+tre3t7i5ury8u7u69fLz+Pq3t7e2tre1s7S0tru7urm6ubm3ubm4tbWzsrOysrCxsKioqLGztO7t7e3tt7e4uLm5uru8vLu7uvbz8/f5t7e3tra2tcq+tbW4urm4uLeztbW0tLW0sK+wsLCvsK2lqKuws7TZ7uzszre5ubm6urq7vLy6urq69fPw3ba2tbW2tbXPs7e1uLm5uLe1srCxs7Gzs7Gvr6+usK+upqOpsbe0tLe5t7e4urq5ubm7u7u6ubm6uub89Le2tbS0tbS1tcu1tbi4uLi1tLKwsbGwsbGwsK+vrq6uraahpq26tbS2t7i4uru7ubm5urq6ubi3ubnB/uK1trW0tLW2s7S2tba4t8Hj49iysbGxsbGxsLCvr6+urqqkoaSotrq0tri4uru7u7q5ubi5uLe4uLe3uPfTsLK1tbW3uLe3tLKxs93j4uPhs7O0tLOys7GurKyqqqimoqKkp7C3tba3uLq7vLy7urq4t7a1tra3uLf1yKWpsba2t8Pdt7avqqvj4uLi4tG1tbW1sa6ppqOkoqKjoqOipauysrC1t7m7vLy9vLu5uLW0tLW1tra28K6npquytr3m5OW2rKir4+Li4eHisrOxrKmnpaWko6OioqKho6musrGvsri6u7u8vLu6ube0s7O0tbW1tcKoqKeqs7/m5eTltamo4+Pj4+PhsKurq6inpqSjo6Kin6GhoaSqr7S1trW4urq7vLu7urm4tbS0tbW1tbTArKmnqbPl4+bl5bOmp+Pj4uLio6aop6aopqajoaKhoaOioaKlrLG5ubq4ubm7vLy7urm4t7W1tba2tra1u7Srpaex5OTm5uXRp6arrqqmo6Slpqiqq66sqKGioaSko6KipKmzu729vLm5uru7urm4uLa1tbW2tre3t7mzq6SnseXk5ubl56alrbCuqKenpaaqr66urq2ioKGnqKaio6Wos7i7wb66ubq5ubq4t7i2tLS1t7e3uLi5tKqiqrPj5ebm5+enpqyytbWupqimq66vrq6tpZ6iqaqlo6OlqbO4ur2+ubm7ubi5t7a3t7W1tra4uLm5ubSrpa2ysrLk5ebTqaiytLO0s6ympKmtr66uraagoqmpqKKjpaezt7m+vbfU4eG4uLa1tra2tra2uLi5uLe0r6SqsbGxscvksayqtbKztLSup6Onq66urq2noaKkpKSjpaWttLW5vcne3uDg4Le3t7a2t7i4uLe5uLe2tLKlqLGwsLCwsbCurbS1s7O1saimqKirra2sqKOioaOioaWss7OztrrQ3d7g4t+3tra2t7m5uLi4uLe3t7S0pqWpsbGxsbGxr6yxtrS0taumqaaop6iqqqmqqauno6SnsLSzs7a6tODf4OHht7e2trm5ubm4uLi4uLe/tbGmpamwsrGysrCqqbCzsqynp6alpaSkpKirrrGysqulqLKzs7KzuLW62+Dfybe3tra4ubq5uLi3uLi/+7W2r6ekqbK1tLKqpaWnqKmnpaamo6WjoaKnq7CysrKvpaausrOysre1tba4vri4uLe3uLm5ube3t7e31vm2tbWwqKWnq6yopKenqqupqKapqKmnpqejo6musrKzsamnp6mvs7a7tra2t7i4ubm4uLm5ubi4uLWzsu32tra1tbOtqaipra6wsbGysa+tq6mqqqmopaWmrLKysrCsp6anpqezu7m2tre3uLm6urq5urm3t7OwsK3897m2tra2tre3tLS1tbW2urqzq6amqKeoqqmsqaiprq+vsa+wr6mmq7W2tba2tbS4urq6urq5t7awrrCu+PzeuLi4uLe4t7W1trW1uLq2s66ppKamqausrKyrrKurrbO0tbWzq62wsK+uqamqrauyubq5uLSxsLCw3PD39Le4ubi4uLe0tbq2tra2t7a1rqusrrKztLGuqqmorK603+Xl5Navq6mqq6uvtbSvrq+wr66sra6vsvjz9fLNubm4uLi3tLS0uLO1uLi3uLWxsrW2t7e3trOvq6imsuLl5OPkuaioqautt7u8urOwrqyrqquqq9P58vTw87m5uLe4uLa1tbS1uLm4uLq6tre6ube3uLe3tLKup6jl4+Tky6uqqazF1ru8vLy5tbKurq2uqqr4+PT08fDDubm4uLi4uLa5vbi4ubm7u7q6urq4uLi3trW0r6il5OPk4bSsqamt5eTk5ea9vby7ubu7u7jH8/f59vr8+bq6urm3uLzBw7y5uLm5u7y8vLq5uLi5uLa1sLCqpuTj4+Kzsa+wt9jj4+Tl0b69vLy8vLy69PX9+vj79fK/urm4uLjAw765urm5ubu7vLu7urm5uLe1tK+qqai+rbWwtLa2t7nd5OPk5eS8vL29vby79/Py9Pf59vb29Lq5uLi5wMC6urm5ubi5uru8u7u5ube2tbW1r6mqqamrr7W4t7i45OLi4+XNu7y9vb280ffy8fTz+fT4+vm8ubi5vb+5uLm5uLi4uLq7vLu7uri2tbOzsrSqrK2rrbS5uLi4uLjU0uO7u7y9v77BwvT29fT19Pn1+vv247q5t7+9uLi4uLe3t7i5uru7urm5trW0tbOzraqsrK+1t7e3t7i4uLi4ubu7u73CwvTz9/r69vf6/Pv49Pbsv7q/vbi4uLi3tra4uLm5ubi4uba0tbW2saurra2xuLi3t7i4uLe4ubq6vL/Bwfbz9fr29Pb38fXz8vP1+/fvvL27tre2tra3t7i4uLi3uLm3tbSys6+rqqyuuLm5ubm4uLi3t7m5u77Cwvj39Pn09ff6+fH59vb4+fr6+PW8u7m2tba2t7a1tra2tre4tK2urq6srayvtLm5ubi5uLe3t7i5u7vAwen5+PP3+fr6+vry+/n5+/z6+fby57y6t7W1tra1s7Ozs7W2t7Cqqaytra6xtLe4ubm4ubi3t7e4ubu9wcz4+vjy9Pj5+fj89Pr5+Pn8/Pby8fPpt7a1tLW1tLKxsrK0tLWvq6mprayvsra3uLi4uLm4uLe2uLm7vuz5+/v48/Lz9PX3+/nz8/f7+PX08vDx7/K3tbW1tLOysrKzs7Kvq6ioqaisr7S1t7e4t7e3t7e3t7i40vf0/PLz9vz69vb18/f18/T29vTx9vj38vn19Me0s7OysrKysrKsqKmpp6emqq6xtbi5uLa2t7e4ubi5+vz38fX38/Hy9fT39/b5+Pb39vT39PX3+PX29/j41rWxsbGxsbGspqamqKanp6msrbC1uLe2tre4ubrB8ff39/f0+PXy8fP39/bz8/f19vTz+/f39/f59Pj7+fL19LWxsbCwqKOipKinqaqqq6qorbG3tba2ucfn9vHz9Pb59vb29fT0+Pj18vTw8PLy8vz5+vn3+vX4+vj38/P3++zJsKujoqOmp6msraqmp6irtLW13u749/Dz8vT29vjx9vr79vX39/T67/Pz9Pf6+/Tz9fL69PP6+fj08/f49ff3saKkp6mrrq+qpKSmp7Pz8Pz29vf5/fLz9fX18fb48/r39PX78g=="},1:{o:-480,s:16,n:61,d:"8e/3+PP49fX3/Pr99vPz+/z19fz89vK5s7zBvqiIgoudppyctdT39fj7/fv2/vv29vfx+Pb09Pr19PT07/vz9fb09/v39PP99/b08vPx9vj0zYSeur/DxMPBqoyFhIiBgYqwvMfo/P348vX4+/n1+vf19fbw8PPz8fL9+Pf19Pr19PX3/fX19vj08fj4qZSElLbDw8PDwb6lkIGDgYKBorq7u73N9vj29fn59Pb39fX39/P19fLy+vn29PT68vT3+Pnz8vb876yvt7Kgh460wsLCwsK/vrKcjo+Pg5K6ubq7vMHG8vX5+fb09/b09fz19fTz9PT19PT1+PL2+Pj08fH1vYqJkbK2n4WPtsHBwsPCwcG/vrasoIuFk7O5ury9wrv2+fz69fn38/L79vLx9Pj89fX3+Pr08/b6+ff5u4uJi4iRlY6Gj7zBwMHBwcLCwcC/vKyQiYWCq7u7vMbAwPb79/f8/Pv5+PH3+/vz/Pf6+PT88/D0/PjsvbWjmKCXjYeFh5O/wsHBwcLDwsHCwL2ukIyRiJC7urnAvr+qjuL18vL1/Pn49/j79fr2+vn0+/T2+fzKxMCtl5Kdpaipk4WZwMHAwcLDw8TDwcC/t56PiIKHo7K5v7y1qqCQo/H1+fz59fb4+vb39/r49Pf09/jqvMK3l4qHkaS6wKOKncHBwMHCw8XFxMLBwcC3m4eCg4WNq7+2p6qyqY31+fz89/P2+Pj39fr69/Tz8/LhsLe7q5KKiouOpLGRiqLAv8DBwsTGxsTDw8Pj5OOPhoSFg5+/rqGtubighOP7+vP09/j29/34+/z59PKxkqSvqpaSoqmjkYiKiYyjv7+/wMPFxMXE4eHj5OTk4pGGg4mVqaigrbi4pIuHofLz+Pj29PX89/T09/nih4mXrJubvMTCxLuViYaJnr++vsLEz8XFxuLi4+Tj5OO1jJCOjIqdm6izsaCLg4qr8vbz8vT6+fjy8vb1h5OUhpqeu8XFxcPBpJKMiKHAwMDDxM7FxcXD4uTk4+PijJKcmYyFi5Khr6+di4iLrcn09fb29vj28vL2ho2XmpuRtsPIx8XDup2SkoeswsLBxMTVxMXFwuLj5eTi4o6ltK6ZioaLn7G0pI6Hi6y/8vf69/T49PLz44WJlZWYtcHEx8XEwKWTj5eJtMLCwsPExNbFw8Di4+Xk4+KfusG8opCJio+trqKVhYWfv9H3+/r1+Pv29ouEiIeNlqDCxcPPxL2dkZWji77ExMPExMPDw8K/qbLi5OLiob+yo6KVi4uQo5uTlpSIjLm++Pb2+PT29ayGhYqMhYuTssXFxMK/s6ittY/ExcXExcbEwcHDwb/AwMvhpo2skYuUl5GZqpyLiZWjloikvtnz8fP2+emrjYmXp5+Mh4+rtrmupcTCw5+bxMXGx8fGxcPExMLBwMDBuJaIloqKjaShsLaWjYyWrKWJmr2/9fLz+Pq8t5qWoqynl4yHiI2PmJ2ZuaqLscPGxsbHx8XEw8TBwMHAwKeKi4uLi46fpK60opCRoa6mjpq+wfbz8/f5vb6xp6epopeQjomGi5CclZCPpsTGxsfHycjGxcTDwsLDw6WNiYyMjomSlKjBm5mWnKeqoY+fwsTA9fPw3r2/vru1sKafmpWPj42QkpGSlqjHx8fIysjIx8XEwsTExL+RjI2PjYyMnebl5syIh4iLjpKSnbLCvd789L2+wMC/wMC8ta6npKWimZusupiUmLnIysnIyMfFxMTGxsW/k4yQlZOOj+bl5+bkjpKRk5WSko+OpLql/uO9vsHCw8LCwsPCwL+/vri2ws3Kp5OSlLLIyMjHxsbGx8nHxZ2QlJmXkJba5+nn5+aRk5GQj5CbkpCynffXvcDCxMXEwsLCxMTGxsbGxsnDy8rGqJSVlbbIyMjHx8nIwKOVnJmnkpGS4Ojp5ufmko2Pj4+PlqGPpZ710L6/wsTGxcXDwsPGxcbGxcSynanPycnHr5OUrcfIyMfJvqCSnamdt6CUlsHk6Ofm55aOj5CQk5aaj5qe68O+wMLGx8bd3cbFxsXExMTEtJGZuszJyMfDl5e8yMjIyLeXkaqXq8rLxcvR0eXo6Z6dkpCPj5SWl4yWm6zDwsTDxsbk5OPkx8bFw8PExLaUlKS+ycnIx8OTl8fHx8rBpJOal8PQz8/P0tXJvJ2UlZKQkZCRlZiNkZ+twsLAwtDj4uXk5MfHxcTExMS9oKStucbKysnIrpG7x8jKybqelKTDztDLzs/Qy7+omJOUkZKPjJCYlZGgsb+/wMHi4uPl5cfHyMbFxcXFx8bIxsjHy8vMy8qUlcfIysrFqJSXqba6vLq/xMK5rqWVppKPkI6PmJ+VlbK+v7/Cwtzj5eXFxcfIx8XGxsXGx8zMzcvMzs3NrJK8wsjIwqaSlZ6gpKWkp6ytqKSkl6iSj5KOj5aYlZSsvr7AwcPW5NjGxsXIyMbGxsXExsfLytDOz8/OzcuSmMPAvKyYkZegm52cnJycmpeVl5WZkpCRjo6UlJOcrL6/wsLDw8TGxcfGyMnIxsbFxcXHy8vR0tHPzszLr5Sct6GSkZGjqZ+amp2ck5KVmJyWlJeZkI2QlI+Vn6a+v8DBwsHCxMXGx8jP6+LGxcXFxsnO0tHRzsvMyMick5eOjJ2Rm7ipm5qbmJKSlqSlr7G9vbCalZCOkZSXv769v7/AwcLFxcjr6urrzsbFxsnL0tHS0czKycfFxZqTi5idjZKktaCZmZiQkpOinLvDw8bEtJeOjpCSk6ahsb2+vr/AxMXp6uvr6+zNxcXGztPPzc3MysTFxsSxj5KRjYuOm6ajmJiVlJaTmaC+xODhxb+fjo2Pko+ah4iju76+v8Cs6+vr6+vrycbFxMzSz8zKwpiOkJWdn4ubjYmPkJSak5eUkZGTkJGWvcbY5sbAnIyMjIyl+6KLipqnqZ+OhsHq6+vr7rymp7/L0c/LvpiRpJiPjI2KiJSTlJKRkZKjnpiWlo+Oj7TFxcXFsIyJioyN1fmHg4SEh4eNl5ef6Orq6u3ckI2cr7qzn42Wqa6rsrukjai7upKUko+Wsru1q7KompajsMLBtJyLiImJku32hIaFg4aXtb66sbu/v8LGwbObj4+Wj5OtwcK7vb27rY6PsLy2kpKQosTLzMbHxLanp42brKiUiYyLi6P895mUiIOCh5+0u76/v7/AwcPEu6CYnZetsLK0tbW2tbCZiY2ZoqGOk7LFxsvLx8fGz9OmiZakkImNip29+PzbmYiCg4OTo6uttbu6s6ursbOro5ySpqCepKiqq6uuppeNjJOTlZSYm7jHycrI4OLh4b6JiYqMipy+6PD39KOLgoGDipOWlp+lnJCOjZCUkIiSio6NjJCVmZyiqaiciouMor/Cn5SZmJ2r4ePi4OHi2o+LkaG+w/jz9fLFkYWDhIKDhIiKjYaDh4mIiIiKj4uLio2KiYiKkZeViY2Pn7fGxcXCuKKZ1uPj4+Pg4uLIjae+w9358vTw85SMh4uKhISGhoSFg4iIhoaIiY2Ik6OxsJ6LiJaosKmqi67F4Onq38DBwN3h4+Ph4eHjkaPDysX4+PT08fCljpOcoZeLhIiHhoWJiIaFhYyOiZS5wcG7pJa4xcXEvZazyenq6+vkwsG/4+Pj4uHjoJGzyc7g8/f59vr8+ZGXn6GXioOHiISIhYeFgoSOnJOGrMHAvqqswcTFxMSkp8Pn6Ovr68PBwNLi4+Hg4oiNt8TG9PX9+vj79fKMjI+PhoWKlJWLg4ODhYaSmqSuipa/v7OXrdjZ2NjYto/A6Orq6+vCwcHBw97g4tSHl8DF9/Py9Pf59vb28oaEgoGPp7W1ppKKhYSImaOnrYyZt7KgiqLGxMPEwr+Hrefr6uvmwsC/vr6/wKuPiJ241vfy8fTz+fT4+vmKhIiar7e4uLivmIaHhI2cpaOHrqqhj4iUt8LEwba5ip/Ex+vfwsDAv76/wcKzj4mJj/T29fT19Pn1+vv24IWas7e1tre4n4aOnomBhZWQkqSflYuHjZ+lpZ2lq4mau8XGxcPAv763mY+WmouLkfTz9/r69vf6/Pv49Pbqtrm4tre3oIOLo9To6Oi8io+SkYyKhoqTi4WJp5qHl7PDxcTCv7/AnYqSjYuMifbz9fr29Pb38fXz8vP1+/fwubi6rY6BmbDS6efm6YqHiImHhomIjImEh6SQh522wsTEw8G/uIucr6OZpfj39Pn09ff6+fH59vb4+fr6+PW8taaIg6u5yOjo6Onpi4eIiIeIhYqHiIeWj4ecvMPDxMPCs5OKscC+uej5+PP3+fr6+vry+/n5+/z6+fby56uhi4i1uLzn6enrlJmRiIaIhoaKjYmEipuIk7rBwcLCvZGImbrBwc34+vjy9Pj5+fj89Pr5+Pn8/Pby8fPoo4eGtLq6xOjoioSooJOHhoeIjIyHhIeijYqis77BwLmPiZa4wuz5+/v48/Lz9PX3+/nz8/f7+PX08vDx7/KJg6W5vLy/tKODpLGfkYeJiYqKhoOIpZuJh4qZtL66qY+Kw/f0/PLz9vz69vb18/f18/T29vTx9vj38vn19MGPqbrAw8C0iqW4ppSQiIeFhoaEjaGlj4eJi6Ozvbyj+Pz38fX38/Hy9fT39/b5+Pb39vT39PX3+PX29/j41ZWtwcK7rYKttqWWkYmHhIeEgoaUl4qKio+mr7W47vf39/f0+PXy8fP39/bz8/f19vTz+/f39/f59Pj7+fL19KqjoJGFt6+dkouIiIiBgoWCiIeKjIydqL3n9vHz9Pb59vb29fT0+Pj18vTw8PLy8vz5+vn3+vX4+vj38/P3++yvqbmpm5GIipCWi4WDg4KFi4yc2Ov49/Dz8vT29vjx9vr79vX39/T67/Pz9Pf6+/Tz9fL69PP6+fj08/f49ff3uaOYjI2bjISEhIKGiJDz8Pz29vf5/fLz9fX18fb48/r39PX78g=="},2:{o:-480,s:16,n:61,d:"8e/3+PP49fX3/Pr99vPz+/z19fz89vK0u729vby8u764sLGyuc339fj7/fv2/vv29vfx+Pb09Pr19PT07/vz9fb09/v39PP99/b08vPx9vj00qWwsK+5ur21sbKxsK+xsrO1t8Ll/P348vX4+/n1+vf19fbw8PPz8fL9+Pf19Pr19PX3/fX19vj08fj4m5efrLCwsa+wsK6urq+xsLGxsbKysrS79vj29fn59Pb39fX39/P19fLy+vn29PT68vT3+Pnz8vb877Skl5mZmKOlq6qno6OjpqitsLCwsLGwsbGxpKS48fX5+fb09/b09fz19fTz9PT19PT1+PL2+Pj08fH10qmlmpmYl5iYl5mZmpmYl5mjq6+wsLCxsLCxpaSmtrj2+fz69fn38/L79vLx9Pj89fX3+Pr08/b6+ff5y62klpiZlpaXl5eYmJmZmJiYmaGvsLCxsbGxqqOjrre8uvb79/f8/Pv5+PH3+/vz/Pf6+PT88/D0/PjpsKqgl5iYl5SYmJWYmJmXmJiampeYpbCwsbGzsKSlp7CysrCwrun18vL1/Pn49/j79fr2+vn0+/T2+fy8sLCkmJiYl5iYmpmYlZeXlpqhpqKXmJyssLCwr6WkpK+xsrCvqqmwxPH1+fz59fb4+vb39/r49Pf09/josLCwpZyYmZiXl5uel5iZmaGqrK2nmpeXoqquq6WipKuyuLmzsK+vq7H1+fz89/P2+Pj39fr69/Tz8/LksLCwsLCrpJmZmZiYmJiamJ+usLOwrZ6XmJmdoZ2aoKWttLu7vLu3sLK4u/D7+vP09/j29/34+/z59PLJsLCwsLCwsLCpo5iZmZiZmZijsbO2sbCnl5aYmZianJ+kr7W7vLy9vb7Hvryyt/Lz+Pj29PX89/T09/nqsK+wsK+wsLC8srGkm5iYl5mYo6+ws8SvppiXmpiZl5ihpK+3u7y8vcXL1Mawo6Oj8vbz8vT6+fjy8vb1sLCwsLCvsLHf4eLi4qajnpydnKCusbqyr6ahoaKgoaSlpaaxtbzQz8PJ0ci9tK+qpbT09fb29vj28vL2pa6wsLCwsLHk4eHh5OSwr6ynpqypq6+wr6+xsq6opayvr7Cvs7nj5OPky8a8u7u8u7Gt8vf69/T49PLz5KaxsbCwsa/a5OLi4uHisLCwsK+wsLCxsbGzuri2sbKyu769u7rC5eTk5OXkvLy8vLy8tMj3+/r1+Pv29qaptbKxsLGy3eLi4uDg4LCwsLCxr7CvsLGxsLW7ubu6u76/vby83+bl4+Xj4r28vLy8vLuv+Pb2+PT29a6ksLq2sLC3t7ay4eLh4uKwsLCvsa+trKyppqmvr6+wsrKzurq71ubl5OPk4+LhvLy8vLy7sdHz8fP2+eWhpLa6u7u6t7i8urLa49SwsbCwsLCvraqoqKiop62vsLGvr7CxsOTk5OTi4uHjvLGxuby8urGr9fLz+Pqlnay4vca8srGwt721sbGwsLCwsODo5+GrpqaqqamrsLCwr7CwsLGw4+Xj4uLj4r2xq7GxtrixsPbz8/f5mJy2xMjBuK+wsLK6ubCxsbG45+jn5ujovaioq6unqq+wr66wsLCwsLPX4+Hi5OOzu6uosbO4ta+l9fPw0JmvvsnIv7GwsrCvtbewsbDW6enn5+bo6eipqqyppaerrq6usLCwsLCwsKiwpqSjpLe7q7GzubqxpN389KKvsb/HyL+ysbKxvLa2sbGx3ufn6Ojn6OfpqqqtqKepq6yusLCwsLCwrqSko6WkpKSuvLGxs7a3sa+t/uKwsbC9ycnGuLGysrO5srG0sbHn5ubo6Ojp6KmsrKunrK+vr7CwsLCwqaOkpKWko6WjrL21sbO0tLCyrffUsK+wvcTKycK5tLS4trS2t7OxzeXm6Onp6r2sqqapqq2vsLCwsLCwsKWjpKOlpKOmo6q+u7Gzs7GxsK/1ya2vsb27vr22sLCwsbG4uLm0sbC0vOPo6emtrKimqa2vsLCwsbGwsa+kpaSko6Sko6Gsvb2ysrKxsLCw77exsrS6vLy3sbCwsbGytri3srGwr7Cv6Oqxraynpaetr7CwsLGwsbKypKSlp6imo6Wkrb3BvLOxsLCusse8vsG8vL28sq+wsLGxsbGztbizr7CwsK+tq62sp6SmrbCwsLCxsLGxtqejo6iurrClp7C9x729vry8vb7RusTHyMa8ta+wsLCxsLGxsbG8t7GwsLCwsK+wrqyoq6+wsLCwsLCwsbWwo6Sjr7CysLGxt8G/vr27vbzBzrG6wsjGv7KwsLGwsrCxsbC0u7SxsLCwsLCwsLCwr7CwsLCwsLCwsLKzsaOkpLCwuLqzsLG6vL67vLy9xMqusLzCv76ur7OwsLGxsLGxubu1r7CwsLCwsLCwsLCwsLCwsLCwsLCxsLCkoaSrury7saukqrCzs7CxuL7Gra69v729sa6vsbGxsLCwsb69t7GwsLCwsLCwsLCwsLCwsLCwsLGxsbGwpJyntbu8sKWlpKWosLGxsbG7w6yvvb/Av7ixsrCwsbCwsLW8u7qwsLCwsLCwsLCwsLCwsbCwsLCwsLGwsKWnr7Oxr6ikoqOlpa+vrq6tsbyvs7y8vb29tbGxsbCwsa+8w8W7sbCxsbCwsLCwsLCwsbCwsLCwsLCwsLGwsLGwr6+rpqSlpaywsK+lpaqxl6m5vr29vbmwr7CwsK+xvMPIvrOxsbCwsLCwsLCwsLCwsLCwsLCwsLGxvLeuq6+xsbKppqmysLCkoZilsZ+lr7e/vb29s7Kvr7CvsrvSx72ysLCxsbCwsLCwsLGwsLCwsK+wsLCwsL25r62zurexsK6usLGmn56dpK28srGxtr+9vbGxr7CwsLDa4eDhu7GwrqSgn6WwsLCwsbGxsLCwsLCwsLCyvK+wvby9tbGvsq+mpKKeoaO2+7yzsLK8vr2ysLCwr7CxvuPj4eKwsKWcmJiao7CwsLCwsLCwr7CvsLCwsLSxu729vrKxsK+lpKOloqOj1fm6sbGutLu3sbGwsLCwsbvj4+Li26abmpuamJikr7CwsLCroZ2jrrCwsLCxpK67vLmvsLGtoqWjpKSgpO32s7GvsLCxsa+wsLGxsbLj4uPi4uGfnp2joaGYnKavsK6jl5ial5mvsLCwsKSms7uzsLK5p6WkpKKko6L897OztrOysLCwsLGxs7W3xOPi4tWfmJqip7Cmmpqkq6qfmJ2prKKXoK+wsLCxsbCysbK6uq+npKOipKOj+Pzgvbq2srCwsLGwtbi5u7vF2tqlm5qdpaywrJ6ZoqWlmp+vra2vo5elsLCxsa+wsq+wuLGxr6Olpaap2/D39Luzsq+ysKeqr7S7u7u8vLqto5uamqKmsauemJumo56oq6ipr6+bmaWssbDKsrGnpqiwsLCjpKSrsfjz9fLRu7q4samkpb24uuK+vLy3saSfnZyZpKmjnp6qr7Gurammqa6wq5mZpK+ur7CyoZilsLCtoqOjqNT58vTw872+vLKmpOHi4eHh0Ly7urCwpqKcmpqioJqnsLW6sa+ppqqvsLGws56rrrGwrJqbpbGwpqOemqT4+PT08fDTycSxpajh4uHh4eG8urizsbGvp6GYmZeZq7awr7qwqKWpseDg4eLkqaWppp6jpKampaSimZqw8/f59vr8+dPIt6Op3uDg4eLivbq1sbCwsK+wpZeZnKuvu7uwsKilqbHg4OLg4eKzmKCjqqemo6Skn5qZ9PX9+vj79fLewrSmpdvf4OLi47C4s7GwsLG2urGpnpejsK+vr6umpauv3+Lh4uPinZqkrq+tpKKZnJ6c9/Py9Pf59vb29bu4ra+v4OHj5MelsLGysbC5uru5sa2cmaCqqqqmpaivr9/i4uLjpZmbqa+vrqSZl5iZvffy8fTz+fT4+vm4urSztbbN5OOlpaaws7S109zMtLCypZqWmJidpaWlra++3uPiyKGXoKyura2lmpmZmPT29fT19Pn1+vv25Ma+u7i1tLWxpaWkrrC33uLi4rCvsbGmpJeXl6CkqquusLCvsKWdmKGor62lpJmZmPTz9/r69vf6/Pv49Pbuyby6tLSwp6WjpKWkr+Di4uKlpaOqraaloZ+kp7CvsKysq6ilmZiZpa6rpKKZmvbz9fr29Pb38fXz8vP1+/fvtbOzraSkpaSkrb/f4ePitaSlpqeqq6akpayvsrGspaelpJmZmaOlpqWjn/j39Pn09ff6+fH59vb4+fr6+PW0saWjpaitsLGxxuLj46SjpaWmsLOvq6aqsLKvsqWjpJyYl5eepKalpOP5+PP3+fr6+vry+/n5+/z6+fby5LCjo6izurOwsLDiy6Wlpqakp7G7uq+sqqarsLGkmZiYmJefpaeqqrj4+vjy9Pj5+fj89Pr5+Pn8/Pby8fPno6iwuru2tK+vqaOkpKWkpaaus7GwqKWlqrGuo5eZmZiipKuuq+j5+/v48/Lz9PX3+/nz8/f7+PX08vDx7/Kxt7y7t7OupaWkpKaqpqOlpqOsrK+vsru9uKmho6Slqa+vy/f0/PLz9vz69vb18/f18/T29vTx9vj38vn19Me7vLCtpqSioaOwsbKmpKSjqaexvLy8u7uxsbCwr6+v+vz38fX38/Hy9fT39/b5+Pb39vT39PX3+PX29/j42LqwpaWjoqKtvL26r6uwtLCuu769vb28sLCwsLG48Pf39/f0+PXy8fP39/bz8/f19vTz+/f39/f59Pj7+fL19KienZ+ksr/HvLKxvbuwr7zBvLq9u7CwsMHn9vHz9Pb59vb29fT0+Pj18vTw8PLy8vz5+vn3+vX4+vj38/P3++y/pbe+w7uxsb29sKSwur28vLKv3Oz49/Dz8vT29vjx9vr79vX39/T67/Pz9Pf6+/Tz9fL69PP6+fj08/f49ff3xbi0srO8taaanbG4vLzz8Pz29vf5/fLz9fX18fb48/r39PX78g=="}}, ROOF = 4.5, BED = -62.5;
let CHT = null; function caveHt(di) { const e = CAVE_HT[di]; if (!e) return null; const raw = atob(e.d), n = e.n, A = new Float32Array(n * n); for (let i = 0; i < A.length; i++) A[i] = ((raw.charCodeAt(i) << 24) >> 24) / 2; return { o: e.o, s: e.s, n, A }; }
function htAt(x, z) { const H = CHT; if (!H) return D.floor; const gx = clamp((x - H.o) / H.s, 0, H.n - 1.001), gz = clamp((z - H.o) / H.s, 0, H.n - 1.001), i = gx | 0, k = gz | 0, fx = gx - i, fz = gz - k, A = H.A, n = H.n;
  return (A[k * n + i] * (1 - fx) + A[k * n + i + 1] * fx) * (1 - fz) + (A[(k + 1) * n + i] * (1 - fx) + A[(k + 1) * n + i + 1] * fx) * fz; }
function htMin(x, z, r) { let m = htAt(x, z); for (let k = 0; k < 8; k++) m = Math.min(m, htAt(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r)); return m; }
function diveCaves(di) { CSYS.length = 0; if (Q.has('nocave')) return; CHT = caveHt(di); const rs0 = rs; rs = 9157 + di * 3301;
  const plan = CAVE_PLAN[di] || [], NODES = [], foot = []; let li = 0; const NOPEN = D.locks.filter(l => !l).length;
  // deepest a cave centre may sit (rock floor stays above the generator's bedrock) and highest (ROOF metres of rock above the widest point)
  const yAt = (x, z, Rh, V) => Math.min(D.floor - 6 - V, htMin(x, z, Rh + 3) - V - ROOF), fits = (x, z, Rh, V) => yAt(x, z, Rh, V) >= BED + V;
  const free = (x, z, r = 0) => { const d = Math.hypot(x, z); if (d > WR - 45 - r || d < 55) return false; for (const M of MESAS) if (Math.hypot(x - M.x, z - M.z) < M.r + 10 + r) return false; for (const q of NODES) if (Math.hypot(x - q[0], z - q[2]) < 26 + r) return false; return true; };
  for (const P of plan) { const RR = P.R || [4.6, 6.2], VV = P.V || 0, TU = P.turn || .7, LL = P.L || [16, 22], SR = P.sr || 4.2, flat = VV > 0;
    const vOf = r => flat ? VV : r;
    // the main gallery: a walk that keeps clear of mesas, the dive's edge and the other caves, and only goes where the seabed is thick enough; the longest of several tries wins
    const r0 = RR[1]; let p = null, nodes = null;
    for (let tr = 0; tr < 10 && !(nodes && nodes.length > P.len * .85); tr++) { let c = null; for (let t = 0; t < 120 && !c; t++) { const q = spot(110, WR - 110, SPOTS, 50); if (free(q.x, q.z, 10) && fits(q.x, q.z, r0, vOf(r0))) c = q; } if (!c) break;
    const nd = [[c.x, Math.max(BED + vOf(r0), yAt(c.x, c.z, r0, vOf(r0))), c.z, r0]]; let a = Math.atan2(-c.z, -c.x) + rr(-1, 1);
    for (let k = 0; k < P.len; k++) { const nodes = nd, q = nodes[nodes.length - 1]; let ok = null;
      for (let t = 0; t < 18 && !ok; t++) { const a2 = a + rr(-TU, TU) * (1 + t * .3), L = rr(LL[0], LL[1]), x2 = q[0] + Math.cos(a2) * L, z2 = q[2] + Math.sin(a2) * L, r2 = rr(RR[0], RR[1]), V2 = vOf(r2);
        if (!free(x2, z2) || !fits(x2, z2, r2, V2)) continue; const y2 = Math.max(BED + V2, Math.min(yAt(x2, z2, r2, V2), q[1] + L * .3), q[1] - L * .3);
        const mx = (q[0] + x2) / 2, mz = (q[2] + z2) / 2; if (yAt(mx, mz, r2, V2) < (q[1] + y2) / 2 - .5 || y2 > yAt(x2, z2, r2, V2) + .01) continue; ok = [x2, y2, z2, r2, a2]; }
      if (!ok) break; a = ok[4]; nodes.push([ok[0], ok[1], ok[2], ok[3]]); }
    if (!nodes || nd.length > nodes.length) { nodes = nd; p = c; } }
    if (!nodes || nodes.length < 5) continue; SPOTS.push({ x: p.x, z: p.z, r: 30 });
    for (const q of nodes) { NODES.push(q); foot.push(q); }
    const N = nodes.length, segs = [], ents = [[p.x, p.z]], cham = [], fishS = [], ch = new Set();
    // big chambers where the rock is thick enough; the walk prefers a few nodes in
    for (const want of [3, N - 4, Math.round(N / 2) + 1].slice(0, P.ch || 3)) for (const k of [want, want + 1, want - 1]) { if (k < 2 || k > N - 2 || ch.has(k) || ch.has(k - 1) || ch.has(k + 1)) continue; const B = nodes[k]; if (fits(B[0], B[2], 15, 7.5)) { ch.add(k); break; } }
    segs.push([p.x, -8, p.z, r0 + 1.5, nodes[0][0], nodes[0][1], nodes[0][2], r0]); fishS.push(0);  // the sinkhole
    const tun = (A, B) => flat ? [A[0], A[1], A[2], -Math.min(A[3], B[3]), B[0], B[1], B[2], -VV] : [A[0], A[1], A[2], A[3], B[0], B[1], B[2], B[3]];
    for (let k = 1; k < N; k++) { const A = nodes[k - 1], B = nodes[k];
      if (ch.has(k)) { const R = rr(14, 18), V = clamp(yAt(B[0], B[2], R, 8) >= BED + 8 ? rr(7, 8.5) : 6.5, 6, 8.5); B[1] = clamp(Math.min(B[1], yAt(B[0], B[2], R, V)), BED + V, 0); }
      fishS.push(segs.length); segs.push(tun(A, B));
      if (ch.has(k)) { const dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, R = rr(14, 18), V = Math.min(8.5, B[1] - BED, htMin(B[0], B[2], R + 3) - ROOF - B[1]), hl = rr(3, 6);
        segs.push([B[0] - dx / l * hl, B[1], B[2] - dz / l * hl, -R, B[0] + dx / l * hl, B[1], B[2] + dz / l * hl, -Math.max(5.5, V)]); cham.push({ x: B[0], y: B[1], z: B[2], nx: dx / l, nz: dz / l, R }); } }
    const E = nodes[N - 1]; fishS.push(segs.length); segs.push([E[0], E[1], E[2], E[3], E[0] + rr(-3, 3), -8, E[2] + rr(-3, 3), r0 + 1]); ents.push([E[0], E[2]]);  // the way out
    // side loops to the secret chambers (open: no locks in dive caves)
    const cand = []; for (let i = 1; i + 2 < N; i++) for (const w of [2, 3]) if (i + w < N && !ch.has(i) && !ch.has(i + w)) cand.push([i, w]);
    const used = new Set(), CR = SR + 4.6, CV = SR + 1.6;
    for (let s2 = 0; s2 < P.s && li < NOPEN; s2++) { let done = false;
      for (const [i, w] of cand.sort(() => rnd() - .5)) { if (done) break; if ([...used].some(u => Math.abs(u - i) < 2)) continue; const A = nodes[i], B = nodes[i + w], ax = B[0] - A[0], az = B[2] - A[2], al = Math.hypot(ax, az) || 1, ux = ax / al, uz = az / al;
        for (const off of [26, 32, 38, 46, 56]) for (const sg of [1, -1]) { if (done) break; const mx = (A[0] + B[0]) / 2 - uz * sg * off, mz = (A[2] + B[2]) / 2 + ux * sg * off; if (Math.hypot(mx, mz) > WR - 40) continue; let bad = !fits(mx, mz, CR, CV); for (const M of MESAS) if (Math.hypot(mx - M.x, mz - M.z) < M.r + 8) bad = true; for (const q of NODES) if (Math.hypot(mx - q[0], mz - q[2]) < 10 + CR + (q[3] > 0 ? q[3] * .5 : 0)) bad = true; if (bad) continue;
          const my = Math.max(BED + CV, Math.min((A[1] + B[1]) / 2, yAt(mx, mz, CR, CV))), c2 = [mx - ux * 4.5, my, mz - uz * 4.5, SR + .2], c3 = [mx + ux * 4.5, my, mz + uz * 4.5, SR + .2], lerp = (P0, P1, t) => [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t, P0[2] + (P1[2] - P0[2]) * t, SR];
          const a0 = [A[0], A[1], A[2], SR], b0 = [B[0], B[1], B[2], SR], m1 = lerp(a0, c2, .55), m4 = lerp(b0, c3, .55);
          if ([m1, m4, lerp(a0, c2, .25), lerp(b0, c3, .25), lerp(a0, c2, .8), lerp(b0, c3, .8)].some(m => yAt(m[0], m[2], SR, SR) < m[1] - .3)) continue;  // the passages need their roof too
          segs.push([a0[0], a0[1], a0[2], SR + .2, m1[0], m1[1], m1[2], SR], [m1[0], m1[1], m1[2], SR, c2[0], c2[1], c2[2], SR + .2], [c2[0], c2[1], c2[2], -CR, c3[0], c3[1], c3[2], -CV], [c3[0], c3[1], c3[2], SR + .2, m4[0], m4[1], m4[2], SR], [m4[0], m4[1], m4[2], SR, b0[0], b0[1], b0[2], SR + .2]);
          const pts = [a0, m1, c2, c3, m4, b0]; li++; NODES.push([mx, my, mz, CR]); foot.push([mx, my, mz, CR]);
          GROT.push({ lock: 0, pts, x: a0[0], y: a0[1], z: a0[2], open: true, found: false, pearl: true, mx, mz, my, cave: 1, lr: 6, dr: 5.4, pp0: [mx, my - CV * .35, mz] }); used.add(i); done = true; } } }
    // secrets that found no loop: a dead-end alcove off the gallery instead
    for (let need = Math.min(P.s, NOPEN) - used.size; need > 0 && li < NOPEN; need--) { let done = false;
      for (let i = 1; i < N - 1 && !done; i++) { if (ch.has(i) || [...used].some(u => Math.abs(u - i) < 2)) continue; const A = nodes[i], B = nodes[i + 1], ax = B[0] - A[0], az = B[2] - A[2], al = Math.hypot(ax, az) || 1, ux = ax / al, uz = az / al;
        for (const off of [22, 28, 34]) for (const sg of [1, -1]) { if (done) break; const mx = A[0] - uz * sg * off, mz = A[2] + ux * sg * off; if (Math.hypot(mx, mz) > WR - 40 || !fits(mx, mz, CR, CV)) continue; let bad = false; for (const M of MESAS) if (Math.hypot(mx - M.x, mz - M.z) < M.r + 8) bad = true; for (const q of NODES) if (q !== A && Math.hypot(mx - q[0], mz - q[2]) < 8 + CR + (q[3] > 0 ? q[3] * .5 : 0)) bad = true; if (bad) continue;
          const my = Math.max(BED + CV, Math.min(A[1], yAt(mx, mz, CR, CV))), m1 = [(A[0] + mx) / 2, (A[1] + my) / 2, (A[2] + mz) / 2, SR]; if (yAt(m1[0], m1[2], SR, SR) < m1[1] - .3) continue;
          const tx = -uz * sg, tz = ux * sg, c2 = [mx - tx * 3, my, mz - tz * 3, SR + .2], c3 = [mx + tx * 3, my, mz + tz * 3, SR + .2], a0 = [A[0], A[1], A[2], SR];
          segs.push([a0[0], a0[1], a0[2], SR + .2, m1[0], m1[1], m1[2], SR], [m1[0], m1[1], m1[2], SR, c2[0], c2[1], c2[2], SR + .2], [c2[0], c2[1], c2[2], -CR, c3[0], c3[1], c3[2], -CV]);
          li++; NODES.push([mx, my, mz, CR]); foot.push([mx, my, mz, CR]); GROT.push({ lock: 0, pts: [a0, m1, c2, c3, c3, c3], x: a0[0], y: a0[1], z: a0[2], open: true, found: false, pearl: true, mx, mz, my, cave: 1, pp0: [mx, my - CV * .35, mz] }); used.add(i); done = true; } } }
    let cx = 0, cz = 0; for (const q of segs) { cx += q[0] + q[4]; cz += q[2] + q[6]; } cx /= segs.length * 2; cz /= segs.length * 2;
    let R2 = 0, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of segs) for (const o of [0, 4]) { const rh = q[3] < 0 ? -q[3] : q[o + 3], rv = q[3] < 0 ? -q[7] : q[o + 3]; R2 = Math.max(R2, Math.hypot(q[o] - cx, q[o + 2] - cz) + rh + 6); b[0] = Math.min(b[0], q[o] - rh); b[1] = Math.min(b[1], q[o + 1] - rv); b[2] = Math.min(b[2], q[o + 2] - rh); b[3] = Math.max(b[3], q[o] + rh); b[4] = Math.max(b[4], Math.min(-6, q[o + 1] + rv)); b[5] = Math.max(b[5], q[o + 2] + rh); }
    CSYS.push({ x: cx, z: cz, y: -48, R: R2 + 12, segs, b, ents, n: P.n, told: 0, ex: p.x, ez: p.z, cham, fishS, dive: 1 }); }
  for (const q of foot) SPOTS.push({ x: q[0], z: q[2], r: q[3] + 8 });  // spires, arches and isles keep off the caves
  rs = rs0;
  // keyed grottos (and any open secret the caves could not seat) go into the mesas, one per mesa, farthest from the start first
  { const rs1 = rs; rs = 6007 + di * 811; const Ms = [...MESAS].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)); let mi = 0;
    for (; li < D.locks.length && Ms.length; li++) caveIn(Ms[mi++ % Ms.length], D.locks[li]); rs = rs1; } }
// the door of a locked mesa grotto: walk the tunnel axis from outside (a) through the nominal mouth (b) toward the chamber (c) and seat the
// door at the first point where the rock closes all round the opening (every ray from the axis meets rock within 12 m, and a ring 2 m past
// that is solid). Returns its position, the inward direction and the door radius (opening + 2 m, so the rim sits in rock and never pokes
// out of a slanted mesa wall), or null if the collision field is missing.
function findMouth(a, b, c) { const S = []; for (const [A, B] of [[a, b], [b, c]]) { const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], L = Math.hypot(ux, uy, uz) || 1; for (let d = 0; d < L; d += .5) S.push([A[0] + ux * d / L, A[1] + uy * d / L, A[2] + uz * d / L, ux / L, uy / L, uz / L]); }
  let best = null;
  for (let i = 0; i < S.length; i++) { const [x, y, z, ux, uy, uz] = S[i], u = [ux, uy, uz]; let v = [uz, 0, -ux]; { const lv = Math.hypot(v[0], v[2]) || 1; v = [v[0] / lv, 0, v[2] / lv]; } const w = [uy * v[2] - uz * v[1], uz * v[0] - ux * v[2], ux * v[1] - uy * v[0]];
    const at = (r, k, n) => { const t = k / n * TAU, cs = Math.cos(t) * r, sn = Math.sin(t) * r; return [x + v[0] * cs + w[0] * sn, y + v[1] * cs + w[1] * sn, z + v[2] * cs + w[2] * sn]; };
    if (sdf(x, y, z) > 98) return null;
    let R = 0, ok = true; for (let k = 0; k < 16 && ok; k++) { let r = 1; for (; r <= 12; r += .5) { const q = at(r, k, 16); if (sdf(q[0], q[1], q[2]) < 0) break; } if (r > 12) ok = false; R = Math.max(R, r); }
    if (!ok) continue;
    let solid = 0; for (let k = 0; k < 24; k++) { const q = at(R + 2, k, 24); if (sdf(q[0], q[1], q[2]) < -.3) solid++; }
    const cand = { p: [x, y, z], n: u, r: R + 2, open: R }; if (!best) best = cand;
    if (solid >= 23) return cand; }
  return best; }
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
  // landmark set piece
  LMA = PRM.length; MARKS.length = 0; for (const kind of D.marks) { const p = spot(150, WR - 80, SPOTS, 60); SPOTS.push({ x: p.x, z: p.z, r: 40 }); const M = { x: p.x, z: p.z, yaw: rnd() * TAU, kind }; MARKS.push(M);
    if (kind === 'arch') prim(4, p.x, D.floor + 6, p.z, 26, 5, 0, M.yaw);
    if (kind === 'temple') { for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const al = k * 9 - 22, x = p.x + Math.sin(M.yaw) * al + Math.cos(M.yaw) * 9 * sd, z = p.z + Math.cos(M.yaw) * al - Math.sin(M.yaw) * 9 * sd; prim(6, x, D.floor - 4, z, k === 3 && sd > 0 ? 9 : 18, 1.4, 0, 0); }
      for (let k = 0; k < 6; k += 2) { const al = k * 9 - 22; prim(3, p.x + Math.sin(M.yaw) * al, D.floor + 14.9, p.z + Math.cos(M.yaw) * al, 11, .6, 1.3, M.yaw + 1.5708); } }
    if (kind === 'ribs') for (let k = 0; k < 8; k++) { const al = k * 8 - 28, R0 = 15 - Math.abs(k - 3.5) * 1.2; { const q = prim(4, p.x + Math.sin(M.yaw) * al, D.floor + R0 * .3, p.z + Math.cos(M.yaw) * al, R0, 1.2, 0, M.yaw); if (k !== 3) q.nr = 1; } }
    if (kind === 'ship') SHIPB = { x: p.x, z: p.z, y: D.floor + 2, yaw: M.yaw }; }
  LMK.length = 0; LMR.length = 0; LMF.length = 0; for (const t of D.lms) { const p = spot(110, WR - 70, SPOTS, 45); SPOTS.push({ x: p.x, z: p.z, r: 40 }); landmark(t, p.x, p.z, rnd() * TAU); } LMB = PRM.length;
  diveCaves(di);  // cave systems under the seabed; their side chambers hold the dive's secret pearls behind the locks
  // spires (hard), arches (hard), floating isles (hard)
  if (Q.has('nocave')) return;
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
  if (D.run && ROAD && ROAD.gmap) ROAD.gmap(g);  // the road's segment table for the renderer's biome weights
  if (D.free || CSYS.length) { g.cav = []; g.cvh = []; g.caves = []; g.isl = D.free ? ISL.slice(0, 4) : []; g.cvr = []; for (const C of CSYS) { g.cvr.push([g.cav.length / 8, C.segs.length]); for (const q of C.segs) g.cav.push(...q); g.cvh.push([C.x, C.y, C.z, C.R + 30]); g.caves.push(C.b); } }
  return g;
}
// phase B: everything that sits on the generated ground (needs the height map)
const gy = (x, z) => A && A.hS ? A.hS(x, z, 0) : D.floor;
function populate() {
  rs = 777 + G.di * 131; nW = 0; RINGS.length = 0; JEL.length = 0; KEYS.length = 0; JFIELDS.length = 0;
  const taken = SPOTS.slice();
  if (D.run) { SCH.length = 0; CELLS.clear(); RUNX.length = 0; return; }  // Tide Run streams its content per cell (runCells / runStream)
  if (D.free && !D.run) { SCH.length = 0; freeJellies(G.x, G.z); return; }
  // white rings scattered at varied heights; gold rings in tight spots (between spires, inside arches)
  for (let i = 0; i < 6; i++) { for (let tr = 0; tr < 30; tr++) { const p = spot(60, WR - 30, taken, 30), a = rnd() * TAU, nx = Math.cos(a), nz = Math.sin(a); let y = Math.min(-11, gy(p.x, p.z) + rr(8, 20)), ok = false;
      for (let up = 0; up < 5 && y <= -9; up++) { if (ringClear(p.x, y, p.z, nx, nz, 5)) { ok = true; break; } y += 2.5; }
      if (!ok) continue; taken.push({ x: p.x, z: p.z, r: 12 }); RINGS.push({ x: p.x, y, z: p.z, nx, ny: 0, nz, rad: 5, m: 1 }); break; } }
  PRM.filter(p => p.k === 4 && !p.nr).forEach(p => { const eye = p.b0 - p.b1, C = [[Math.max(2.2, eye - 3), p.y]];  // gold ring in the arch's eye; if rock or ground is in the way, shrink it and slide it up or down the eye
    for (let rad = Math.max(2.2, eye - 3.5); ; rad = Math.max(2.2, rad - .6)) { for (const k of [0, .25, -.25, .45, -.45]) C.push([rad, p.y + k * Math.max(0, eye - rad)]); if (rad <= 2.2) break; }
    const c = C.find(([rad, y]) => ringClear(p.x, y, p.z, p.s, p.c, rad, .6)); if (!c) return;
    RINGS.push({ x: p.x, y: c[1], z: p.z, nx: p.s, ny: 0, nz: p.c, rad: c[0], m: 2 }); });
  for (const gt of GROT) { if (gt.cave) continue; const a = gt.pts[2], b = gt.pts[3], L = Math.hypot(b[0] - a[0], b[2] - a[2]); RINGS.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, nx: (b[0] - a[0]) / L, ny: 0, nz: (b[2] - a[2]) / L, rad: 3, m: 4, grotto: gt }); }
  for (const L of LMR) { const y0 = Math.min(L.y, RSURF - ringExt(L.rad) - .2); let y = y0, ok = false; let rad = L.rad; for (const f of [1, .85, .7]) { rad = L.rad * f; for (const dy of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, -8]) { y = Math.min(y0, RSURF - ringExt(rad) - .2) + dy; if (ringClear(L.x, y, L.z, L.nx, L.nz, rad, .5)) { ok = true; break; } } if (ok) break; } if (ok) RINGS.push({ x: L.x, y, z: L.z, nx: L.nx, ny: 0, nz: L.nz, rad, m: 2 }); }
  for (const pts of LMF) for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let d = 0; d < L; d += 2.4) { const u = d / L, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; addFish(x, Math.min(-7, Math.max(gy(x, z) + 1.5, a[1] + (b[1] - a[1]) * u)), z); } }
  if (D.whale) RINGS.push({ x: 0, y: -20, z: 0, nx: 1, ny: 0, nz: 0, rad: 3.4, m: 3 });
  // caves: a gold ring in each system's biggest chamber, and fish strings all along the main galleries to pull you in and through
  for (const C of CSYS) { const big = [...C.cham].sort((a, b) => b.R - a.R)[0]; if (big) for (const dy of [0, 2, -2]) if (ringClear(big.x, big.y + dy, big.z, big.nx, big.nz, 3.6, .5)) { RINGS.push({ x: big.x, y: big.y + dy, z: big.z, nx: big.nx, ny: 0, nz: big.nz, rad: 3.6, m: 2, cave: 1 }); break; }
    for (const j of C.fishS) { const q = C.segs[j]; const L = Math.hypot(q[4] - q[0], q[5] - q[1], q[6] - q[2]); for (let d = j ? 2 : L * .55; d < L - 1; d += 2.9) { const u = d / L; addFish(q[0] + (q[4] - q[0]) * u, q[1] + (q[5] - q[1]) * u - 1, q[2] + (q[6] - q[2]) * u); } } }
  // ring budget per dive: open-water white rings go first, then the landmark and arch gold rings; cave, secret-chamber and whale rings always stay
  { const cap = [10, 12, 14][G.di]; if (cap) while (RINGS.length > cap) { let k = -1; for (let i = RINGS.length - 1; i >= 0 && k < 0; i--) if (RINGS[i].m === 1) k = i; for (let i = RINGS.length - 1; i >= 0 && k < 0; i--) if (RINGS[i].m === 2 && !RINGS[i].cave) k = i; if (k < 0) break; RINGS.splice(k, 1); } }
  // fish strings: arcs, waves and spirals over open ground, along canyons and around spires
  SCH.length = 0; for (let i = 0; i < (CSYS.length ? 34 : 42); i++) { const p = i < 4 ? { x: Math.cos(i * 1.57 + .4) * rr(25, 45), z: Math.sin(i * 1.57 + .4) * rr(25, 45) } : spot(30, WR - 20, [], 0), a = rnd() * TAU, n = 10 + (rnd() * 9 | 0); const pat = rnd(), base = gy(p.x, p.z) + rr(3, 16), A2 = rr(3, 9); SCH.push({ x: p.x, z: p.z, i0: nW, n });
    for (let k = 0; k < n; k++) { const u = k / (n - 1), along = (u - .5) * n * 2.3, side = pat < .4 ? Math.sin(u * Math.PI * 1.6) * A2 : pat < .7 ? Math.cos(u * 6) * 3 : 0, x = p.x + Math.cos(a) * along - Math.sin(a) * side, z = p.z + Math.sin(a) * along + Math.cos(a) * side;
      addFish(x, Math.min(-7, Math.max(gy(x, z) + 2, base + (pat >= .7 ? Math.sin(u * Math.PI) * 7 : 0))), z); } }
  for (const P of PRM.filter(p => p.k === 5).slice(0, 10)) for (let k = 0; k < 10; k++) { const a = k * .7, r = P.b1 + 3.2; addFish(P.x + Math.cos(a) * r, Math.min(-7, gy(P.x, P.z) + 3 + k * 1.6), P.z + Math.sin(a) * r); }
  // secret pearls go where the most rock sits overhead. hS(x, z, 1) is the real top surface; c=0 is the lowest floor, which inside a cave is the cave floor
  for (const gt of GROT) { const c = gt.pts; let best = null, bv = -1e9; if (gt.cave) for (let j = 1; j < 4; j++) for (let u = 0; u <= 1; u += .25) { const x = c[j][0] + (c[j + 1][0] - c[j][0]) * u, y = c[j][1] + (c[j + 1][1] - c[j][1]) * u - 1, z = c[j][2] + (c[j + 1][2] - c[j][2]) * u, v = (A && A.hS ? A.hS(x, z, 1) : 0) - y + (j === 2 ? 3 : 0); if (v > bv) { bv = v; best = [x, y, z]; } }
    const R = RINGS.find(q => q.grotto === gt); gt.pp = R ? [R.x, R.y, R.z] : gt.pp0 || best || [(c[2][0] + c[3][0]) / 2, (c[2][1] + c[3][1]) / 2 - 3, (c[2][2] + c[3][2]) / 2]; }
  // mesa grottos: the mesa wall is noise-warped, so find where each tunnel really enters the rock (doors, veils, jellies and the lock go there)
  for (const gt of GROT) if (!gt.cave) gt.mouths = [findMouth(gt.pts[0], gt.pts[1], gt.pts[2]), findMouth(gt.pts[5], gt.pts[4], gt.pts[3])];
  // grottos: fish strings through the tunnel, a secret pearl in the chamber, jellies guarding the violet-locked ones
  for (const gt of GROT) { const c = gt.pts; for (let j = 0; j < 5; j++) { const a = c[j], b = c[j + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); for (let d = 3; d < L - 2; d += 2.6) { const u = d / L; addFish(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 1.5, a[2] + (b[2] - a[2]) * u); } }
    if (gt.lock === 3) { if (gt.cave) { JFIELDS.push({ x: c[1][0], y: c[1][1] - 1, z: c[1][2], r: 3.2, n: 4 }); JFIELDS.push({ x: c[4][0], y: c[4][1] - 1, z: c[4][2], r: 3.2, n: 4 }); }
      else for (const [k, o] of [[0, c[0]], [1, c[5]]]) { const M = gt.mouths && gt.mouths[k]; if (M) JFIELDS.push({ x: M.p[0] - M.n[0] * 5, y: M.p[1], z: M.p[2] - M.n[2] * 5, r: Math.max(6, M.r), n: 6 }); else JFIELDS.push({ x: o[0], y: o[1], z: o[2], r: 10, n: 6 }); } } }
  // jelly fields drifting in slow circles
  for (let i = 0; i < D.jel; i++) { const p = spot(80, WR - 40, taken, 40); taken.push({ x: p.x, z: p.z, r: 30 }); JFIELDS.push({ x: p.x, y: gy(p.x, p.z) + 10, z: p.z, r: 26, n: 8 }); }
  for (const f of JFIELDS) for (let k = 0; k < f.n && JEL.length < MAXJ; k++) JEL.push({ cx: f.x, cy: f.y, cz: f.z, R: f.r * (.3 + .7 * rnd()), ph: rnd() * TAU, w: rr(.08, .2) * (rnd() < .5 ? -1 : 1), h: f.r < 4 ? rr(-1.2, 1.2) : rr(-4, 6), x: 0, y: 0, z: 0, r: 1.5, guard: f.r < 12 });
  // key fish: one (or two) per door or veil, far from their lock, in awkward places: high, deep in canyons, beside spires, among jellies
  // (jelly-guarded grottos need no key: slip past the jellies)
  GROT.forEach(gt => { if (gt.lock === 0 || gt.lock === 3) return; for (let c = 0; c < (gt.lock === 2 ? 2 : 1); c++) { let p, y; for (let t = 0; t < 60; t++) { p = spot(60, WR - 30, [], 0); if (Math.hypot(p.x - gt.x, p.z - gt.z) > 180) break; }
      const g0 = gy(p.x, p.z); y = rnd() < .4 ? Math.min(-8, g0 + rr(18, 26)) : g0 + rr(1.5, 3); for (let k = 0; k < 14 && (sdf(p.x, y, p.z) < 1.6 || hardDist(p.x, y, p.z) < 1.6); k++) y = Math.min(-7, y + 1.5); KEYS.push({ t: [0, 0, 2, 1][gt.lock], x: p.x, y, z: p.z, taken: 0, seen: 0 }); } });
}

// ------------------------------------------------------------------ Tide Run content streaming
// Every 600 m cell of the 3×3 window owns a list of items (fish strings, rings, hazard sites), made once when the cell enters the window:
// from the road's spots(ci, cj), or without the road from the SCH fish-string patterns and white rings, plus the generic fill's landmark gold rings
// and fish lines (LMR/LMF) and the mesa grottos' ×4 rings. Items only become real fish and rings within ~230 m (the renderer's height window
// is valid there; its collision grid only within ~120 m, so fish and rings are checked again at 110 m) and are dropped beyond ~330 m. That
// keeps the fixed buffers (MAXW 800 fish, NR - 1 = 39 drawn rings) from filling up, without resetting what the player is swimming through.
const CELLS = new Map(), RUNX = [];  // RUNX: items tied to no cell (starter line, golden shoals, Last light rings, the whale ring)
let runSt = 0; const RDBG = { ringOn: 0, ringRej: 0, ringGone: 0, ringCull: 0 }; const MAT_IN = 230, MAT_OUT = 330, SETTLE = 110;
function runCells() { const ci = Math.floor(G.x / CELL), cj = Math.floor(G.z / CELL), keep = new Set();
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = ci + a, j = cj + b, k = i + ',' + j; keep.add(k); if (!CELLS.has(k)) CELLS.set(k, { i, j, items: cellItems(i, j) }); }
  for (const [k, c] of CELLS) if (!keep.has(k)) { for (const it of c.items) itemOff(it); CELLS.delete(k); }
  if (HAZ && HAZ.build) { const S = []; for (const c of CELLS.values()) for (const it of c.items) if (it.k === 'haz') S.push(it.sp); HAZ.build(S); } }
function cellItems(i, j) { const L = [], inC = (x, z) => Math.floor(x / CELL) === i && Math.floor(z / CELL) === j, mid = pts => { let x = 0, z = 0; for (const p of pts) { x += p[0]; z += p[2]; } return [x / pts.length, z / pts.length]; };
  const rs0 = rs; cellRng(i * 41 + 13, j * 43 + 17);
  if (ROAD && ROAD.spots) { for (const q of ROAD.spots(i, j) || []) {
      if (q.k === 'fish' && q.pts && q.pts.length) { const c = mid(q.pts); L.push({ k: 'fish', pts: q.pts, x: c[0], z: c[1], road: 1, gold: q.gold ? 1 : 0 }); }
      else if (q.k === 'whale') L.push({ k: 'whale', x: q.x, y: q.y, z: q.z, nx: q.nx, nz: q.nz });  // where the whale ring goes on the rest beat after a peak
      else if (q.k === 'ring') { const l = Math.hypot(q.nx || 0, q.nz || 0) || 1; L.push({ k: 'ring', x: q.x, y: q.y, z: q.z, nx: (q.nx || 0) / l, nz: (q.nz == null ? 1 : q.nz) / l, rad: q.rad || 5, m: q.m || 1, road: 1 }); }
      else if (q.k === 'haz') L.push({ k: 'haz', sp: q }); } }
  else { // fallback: fish strings (arcs, waves, rising humps) and white rings, kept off the generic set pieces by SPOTS
    for (let k = 0, n = 7 + (rnd() * 4 | 0); k < n; k++) { const p = cellSpot(i, j, 25, 20); if (!p) continue; L.push({ k: 'fish', gen: [p.x, p.z, rnd() * TAU, 10 + (rnd() * 9 | 0), rnd(), rr(3, 12), rr(3, 9)], x: p.x, z: p.z }); }
    for (let k = 0, n = 3 + (rnd() * 2 | 0); k < n; k++) { const p = cellSpot(i, j, 40, 30); if (!p) continue; const a = rnd() * TAU; L.push({ k: 'ring', x: p.x, z: p.z, nx: Math.cos(a), nz: Math.sin(a), rad: 5, m: 1, dy: rr(8, 18), open: 1 }); } }
  for (const R of LMR) if (inC(R.x, R.z)) L.push({ k: 'ring', x: R.x, y: R.y, z: R.z, nx: R.nx, nz: R.nz, rad: R.rad, m: 2, lm: 1 });
  for (const pts of LMF) { const c = mid(pts); if (!inC(c[0], c[1])) continue; const P2 = []; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let d = 0; d < l; d += 2.4) { const u = d / l; P2.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]); } } L.push({ k: 'fish', pts: P2, x: c[0], z: c[1], lm: 1 }); }
  for (const gt of GROT) { if (gt.cave || !inC(gt.mx, gt.mz)) continue; const a = gt.pts[2], b = gt.pts[3], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, P2 = [];
    L.push({ k: 'ring', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, nx: (b[0] - a[0]) / l, nz: (b[2] - a[2]) / l, rad: 3, m: 4, cave: 1 });
    const c = gt.pts; for (let q = 0; q < 5; q++) { const A = c[q], B = c[q + 1], ll = Math.hypot(B[0] - A[0], B[2] - A[2]); for (let d = 3; d < ll - 2; d += 2.6) { const u = d / ll; P2.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - 1.5, A[2] + (B[2] - A[2]) * u]); } }
    L.push({ k: 'fish', pts: P2, x: gt.mx, z: gt.mz, cave: 1 }); }
  rs = rs0; return L; }
// a ring in open water also needs its whole rim above the real top surface (gy is the lowest floor, a cave floor over a cave)
function ringOpen(x, y, z, nx, nz, r, mg) { if (!ringClear(x, y, z, nx, nz, r, mg)) return false; const e = ringExt(r), sx = -nz, sz = nx;
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, px = x + sx * Math.cos(a) * e, py = y + Math.sin(a) * e, pz = z + sz * Math.cos(a) * e; if (topY(px, pz) > py - .5) return false; } return true; }
function fishPts(it) { if (!it.gen) return it.lm ? it.pts.map(p => [p[0], Math.min(-7, Math.max(gy(p[0], p[2]) + 1.5, p[1])), p[2]]) : it.pts;
  const [px, pz, a, n, pat, dy, A2] = it.gen, base = topY(px, pz) + dy, P2 = [];
  for (let k = 0; k < n; k++) { const u = k / (n - 1), along = (u - .5) * n * 2.3, side = pat < .4 ? Math.sin(u * Math.PI * 1.6) * A2 : pat < .7 ? Math.cos(u * 6) * 3 : 0, x = px + Math.cos(a) * along - Math.sin(a) * side, z = pz + Math.sin(a) * along + Math.cos(a) * side;
    P2.push([x, Math.min(-7, Math.max(topY(x, z) + 2, base + (pat >= .7 ? Math.sin(u * Math.PI) * 7 : 0))), z]); } return P2; }
// where a ring item fits: [y, radius] or null. MOD.ringRad scales the radius at placement
function ringFit(it) { const r0 = it.rad * MOD.ringRad;
  if (it.cave) return [it.y, r0];  // grotto chamber rings sit inside the rock by design
  if (it.open) { let y = Math.min(-11, topY(it.x, it.z) + it.dy); for (let up = 0; up < 5 && y <= -9; up++, y += 2.5) if (ringOpen(it.x, y, it.z, it.nx, it.nz, r0)) return [y, r0]; return null; }
  for (const f of [1, .85, .7]) { const rad = r0 * f, y0 = Math.min(it.y, RSURF - ringExt(rad) - .2); for (const dy of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) if (ringClear(it.x, y0 + dy, it.z, it.nx, it.nz, rad, it.lm ? .5 : 1.2)) return [y0 + dy, rad]; }
  return null; }
function itemOn(it) { it.on = 1;
  if (it.k === 'fish') { const P2 = fishPts(it); if (nW + P2.length > MAXW) { it.on = 0; return; } const i0 = nW; for (const p of P2) addFish(p[0], p[1], p[2]); const n = nW - i0; if (!n) { it.on = 0; it.used = 1; return; } if (it.gold) WGF.fill(1, i0, nW); it.sch = { x: it.x, z: it.z, i0, n, y: WF[i0 * 4 + 1] }; SCH.push(it.sch); return; }
  if (RINGS.length >= NR - 1) { it.on = 0; return; } const f = ringFit(it); if (!f) { it.on = 0; it.used = 1; it.rej = 1; RDBG.ringRej++; return; }  // rej: no clear spot (RDBG: debug counts)
  const R = { x: it.x, y: f[0], z: it.z, nx: it.nx, ny: 0, nz: it.nz, rad: f[1], m: it.m, it }; RINGS.push(R); it.R = R; RDBG.ringOn++; }
function fishCut(i0, n) { WF.copyWithin(i0 * 4, (i0 + n) * 4, nW * 4); WS.copyWithin(i0, i0 + n, nW); WGF.copyWithin(i0, i0 + n, nW); nW -= n; for (const S of SCH) if (S.i0 > i0) S.i0 -= n; }
function itemOff(it) { if (!it.on) return; it.on = 0; it.settled = 0;
  if (it.sch) { fishCut(it.sch.i0, it.sch.n); const k = SCH.indexOf(it.sch); if (k >= 0) SCH.splice(k, 1); it.sch = null; }
  if (it.R) { const k = RINGS.indexOf(it.R); if (k >= 0) RINGS.splice(k, 1); if (RUN.wr === it.R) RUN.wr = null; it.R = null; } }
// once the collision grid covers it: lift fish out of rock the height map could not see, nudge or drop rings that clip something
function settle(it) { it.settled = 1;
  if (it.sch) { for (let i = it.sch.i0; i < it.sch.i0 + it.sch.n; i++) { const o = i * 4; let y = WF[o + 1]; for (let k = 0; k < 12 && (sdf(WF[o], y, WF[o + 2]) < 1.3 || hardDist(WF[o], y, WF[o + 2]) < 1); k++) y = Math.min(-6, y + 1.5); WF[o + 1] = y; } return; }
  const R = it.R; if (!R || it.cave || it.lm || R.gone) return; for (let k = 0; k < 4; k++, R.y += 2.5) if (R.y + ringExt(R.rad) <= RSURF && ringClear(R.x, R.y, R.z, R.nx, R.nz, R.rad, .8)) return;
  itemOff(it); it.used = 1; }
// register what starterRun just added (a fish line from index i0, rings from index r0) as cell-less items
function runAdopt(i0, r0) { if (nW > i0) { const sch = { x: (WF[i0 * 4] + WF[(nW - 1) * 4]) / 2, z: (WF[i0 * 4 + 2] + WF[(nW - 1) * 4 + 2]) / 2, i0, n: nW - i0, y: WF[i0 * 4 + 1] }; SCH.push(sch); RUNX.push({ k: 'fish', once: 1, on: 1, settled: 1, sch, x: sch.x, z: sch.z }); }
  for (let r = r0; r < RINGS.length; r++) { const R = RINGS[r], it = { k: 'ring', once: 1, on: 1, settled: 1, R, x: R.x, z: R.z }; R.it = it; RUNX.push(it); } }
function dropFarRing() { let k = -1, bd = -1; for (let r = 0; r < RINGS.length; r++) { const R = RINGS[r], d = Math.hypot(R.x - G.x, R.z - G.z); if (d > bd && !R.last && R !== RUN.wr) { bd = d; k = r; } } if (k < 0) return; const R = RINGS[k]; if (R.it) { itemOff(R.it); R.it.used = 1; } else RINGS.splice(k, 1); }
function runStream(dt, force) { runSt -= dt; if (runSt > 0 && !force) return; runSt = .25;
  for (let r = RINGS.length - 1; r >= 0; r--) { const R = RINGS[r]; if (R.gone && G.t - R.gone > 1.5) { RDBG.ringGone++; RINGS.splice(r, 1); if (R.it) { R.it.on = 0; R.it.R = null; R.it.used = 1; } if (RUN.wr === R) RUN.wr = null; } }  // a used ring stays used for this run
  const f = it => { if (it.k === 'haz' || it.k === 'whale' || it.used) return; const d = Math.hypot(it.x - G.x, it.z - G.z);
    if (!it.on) { if (d < MAT_IN && !it.once) itemOn(it); } else if (d > MAT_OUT) { itemOff(it); if (it.once) it.used = 1; } else if (!it.settled && d < SETTLE) settle(it); };
  for (const c of CELLS.values()) for (const it of c.items) f(it); for (const it of RUNX) f(it); for (let k = RUNX.length - 1; k >= 0; k--) if (RUNX[k].used) RUNX.splice(k, 1); }

const BOOT = null;
if (Q.has('debug')) addEventListener('error', e => { const l = document.querySelector('#ld'); if (l) l.textContent += ' [err: ' + e.message + ' @' + e.lineno + ']'; });
addEventListener('unhandledrejection', e => { const l = document.querySelector('#ld'); if (l) l.textContent += ' [rej: ' + (e.reason && (e.reason.message || e.reason)) + ' ' + ((e.reason && e.reason.stack) || '').slice(0, 300) + ']'; });
let worldDive = nextDive();
window.__GAMEMAP = buildGMAP(worldDive); window.__GAMEMAP.noGrid = 1; window.__GAMEMAP.pre = 10;  // the menu: a few chunks round the camera, no collision grid yet
let worldFull = false;

// ------------------------------------------------------------------ UI
/*UI*/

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
  MS.lay = G.st !== 'play' ? 0 : D.free && !D.run ? 1 : G.n >= 18 || G.v > 22 ? 2 : G.n >= 5 ? 1 : 0; if (D.run && (RUN.beat === 'rest' || RUN.beat === 'rest2')) MS.lay = Math.min(MS.lay, 1);  // calm water, calm music
  if (MS.next < now) MS.next = now + .05;
  while (MS.next < now + .25) { musicStep(MS.next); MS.next += S16; }
  if (AU.f) AU.f.frequency.setTargetAtTime(D.run && (RUN.dusk || G.st === 'runover') ? 240 : 400 + Math.min(G.n, 50) * 30, now, .6);  // dusk closes the low-pass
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
const sp = () => swim().base + Math.min(G.n, 40) * swim().per * (D.run ? Math.min(MOD.perFish, LIGHT.perFishMax) : 1);  // per-swimmer base speed and gain per fish (the gift is capped: caves are sized for this speed)
// gift knobs (MOD) apply only in Tide Run; elsewhere these return the original constants
const stkCap = () => D.run ? MOD.streakCap : 4, cdm = () => D.run ? MOD.cdMul : 1, lwin = () => D.run ? MOD.looseWin : 1;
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
  if (D.whale && !D.run) { // whale body: a capsule along its heading (soft in Tide Run: the calm whale never cuts)
    const hx = G.wdx, hz = G.wdz, px = x - G.whx, py = y - G.why, pz = z - G.whz, t = clamp(px * hx + pz * hz, -7, 7); const e = Math.hypot(px - hx * t, py, pz - hz * t) - 2.3; if (e < d) d = e; }
  if (CSYS.length) { const e = spikeDist(x, y, z); if (e < d) { d = e; HDI = 100000 + (Math.floor(x / 6) & 255) * 256 + (Math.floor(z / 6) & 255); } }  // 100000+: cave spikes (9000+ is hazards.js)
  if (SHIPB) { const lx0 = x - SHIPB.x, lz0 = z - SHIPB.z, c = Math.cos(SHIPB.yaw), s = Math.sin(SHIPB.yaw), along = lx0 * s + lz0 * c, side = lx0 * c - lz0 * s;
    const qa = Math.abs(along) - 17, qs = Math.abs(side) - 4.2, qy = Math.abs(y - SHIPB.y - 1) - 4; const e = Math.hypot(Math.max(qa, 0), Math.max(qs, 0), Math.max(qy, 0)) + Math.min(Math.max(qa, qs, qy), 0); if (e < d) d = e; }
  if (D.run && HAZ && HAZ.dist) { const e = HAZ.dist(x, y, z); if (e < d) { d = e; HDI = 9000 + (HAZ.id | 0); } }
  return d;
}
// hardDist caches nothing (PRM is scanned every call), so moving boulders need no refresh; kept for hazards.js per the contract
function hardDirty() {}
// the renderer's hash, so stalactites and stalagmites collide exactly where they are drawn
const hu = x => { let v = (Math.imul(x >>> 0, 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22) ^ v) >>> 0; };
const h3 = (x, y, z) => hu((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) * 2.3283064e-10;
function spikeDist(x, y, z) {
  let dc = 99, bx = 0, by = 0, bz = 0, br = 1, nC = null, nq = null;
  for (const C of CSYS) { if (Math.hypot(x - C.x, y - C.y, z - C.z) > C.R + 42) continue;
    for (const q of C.segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ex + py * ey + pz * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4), 0, 1), cx = ax + ex * t, cy = ay + ey * t, cz = az + ez * t;
      let e, r; if (q[3] < 0) { const R = -q[3]; r = -q[7]; e = (Math.hypot(x - cx, (y - cy) * R / r, z - cz) - R) * (r / R); } else { r = q[3] + (q[7] - q[3]) * t; e = Math.hypot(x - cx, y - cy, z - cz) - r; }
      if (e < dc) { dc = e; bx = cx; by = cy; bz = cz; br = r; nC = C; nq = q; } } }
  // in runs the road caps stalactite length per gallery (none on ramps, short ones in the gentle zone 1–2 caves): the same cap the renderer draws with
  const kc = D.run && ROAD && nC ? (ROAD.spikeCap ? ROAD.spikeCap(nC, nq) : ROAD.spk || 1e9) : 1e9;
  const av = 1.7 * br - 9; if (dc > 3.5 || av < 3 || kc === 0) return 99;  // spikes only where there is at least 9 m of headroom left
  const ix = Math.floor(x / 2.6), iz = Math.floor(z / 2.6), hs = h3(ix, iz, 77), ccx = (ix + .5 + (h3(ix, iz, 5) - .5) * 1.1) * 2.6, ccz = (iz + .5 + (h3(ix, iz, 9) - .5) * 1.1) * 2.6;
  const rad = (.35 + .6 * h3(ix, iz, 13)) * Math.max(1, br / 6), L = Math.min(br * (.3 + .55 * hs), av * .62, kc * br), top = by + br * .85, bot = by - br * .85, q = Math.hypot(x - ccx, z - ccz), sh = A && A.hS ? A.hS(ccx, ccz, 1) : 0; let d = 99;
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
    if (pick === 'pc' && cur === 'pc' && !ST.qUser && r.median < 15 && ST.q < 1) { ST.q = 1; LS.set('set', ST); }  // a fast PC starts on Medium from the next launch; High stays the player's choice
    if (pick !== cur && G.st === 'menu') { const l = $('#ld'); l.innerHTML = 'This device suits <b>' + (pick === 'pc' ? 'PC' : 'Phone') + '</b> graphics. '; const b = document.createElement('button'); b.textContent = 'Switch now'; b.onclick = () => location.reload(); l.appendChild(b); } }, 4500); }
// retry (Tide Run only): back to the start of today's tide road through the streaming path (A.content, no regen); CrazyGames gameplay stays on
async function startDive(i, retry) { if (D && D.run && RUN.on) runBank('quit'); endlessSubmit(); if (NOGPU) return; retry = retry && DIVES[i].run ? 1 : 0;
  if (!A) { pendingDive = i; G.st = 'loading'; scr('#load'); $('#ldt').textContent = 'Waking the sea… (first start compiles the graphics, it is much quicker next time)'; return; }
  G.di = i; G.keepCG = retry; if (DIVES[i].run) roadReset(DIVES[i]);  // the road shapes the terrain, so it exists before the world is built
  if (worldDive !== i || !worldFull) { G.st = 'loading'; cgTick(); cg('loadingStart'); scr('#load'); $('#ldt').textContent = 'Shaping ' + DIVES[i].n + '…'; G.regenning = 1;
    const g = buildGMAP(i); const r = await A.regen(g, 0, 0); A.hS = r.hS; A.SDG = r.SDG; worldDive = i; worldFull = true; G.regenning = 0; cg('loadingStop'); } else if (DIVES[i].run && A.content) A.content(buildGMAP(i)); else buildDive(i);  // a run starts at the road start, wherever the last one ended
  D = DIVES[i];
  populate(); G.rTot = RINGS.length; G.bonusNext = 0; G.bonusTold = 0; G.bonusOn = 0; if (!D.free) { PROG.rtot[G.di] = RINGS.length; PROG.rings[G.di] = Math.min(PROG.rings[G.di] || 0, RINGS.length); PROG.secrets[G.di] = Math.min(PROG.secrets[G.di] || 0, GROT.length); saveProg(); } G.rDone = 0; G.cplTold = diveDone(G.di); for (const gt of GROT) { gt.open = gt.lock === 0 || gt.lock === 3; gt.seen = 0; gt.pearl = !D.free; } for (const L of LMK) L.told = 0; TT.fill(0); G.secrets = 0;
  G.x = 0; G.z = 0; G.y = Math.min(-10, topY(0, 0) + 12); G.yaw = D.run ? startYaw() : openHeading(0, G.y, 0, rnd() * TAU); G.vy = 0; if (D.run) { G.dist = 0; startRun(); }
  { const i0 = nW, r0 = RINGS.length; G.starter = (!D.free || D.run) && !D.rush && !PROG.fd && !retry ? starterRun() : 0; if (D.run) runAdopt(i0, r0);
    if (D.run && G.starter) for (const c of CELLS.values()) for (const it of c.items) if (it.k === 'ring' && Math.hypot(it.x, it.z) < 160) it.used = 1; }  // the starter's gold ring replaces any road ring near the start
  drawMapBase(); if (D.free) { whaleSpawn(WHL[0], true); whaleSpawn(WHL[1], true); MG.on = 0; MG.cd = 25; MNT.forEach(m => m.on = 0); }
  swimStart(); G.hsDone = 0;
  G.n = 0; G.whth = 0; G.cutEv = 0; G.cutCd = 0; G.warn = 0; G.streak = 0; G.graze = 99; G.grazeCd = 0; G.grazes = 0; G.score = 0; G.cuts = 0; G.cash = 0; G.biggest = 0; G.pearls = 0; G.t = 0; G.v = 12; G.flare = 0; G.stun = 0; G.hurtT = 0; G.warned = 0; G.dist = 0; nL = 0; G.whth = 0;
  for (let k = 0; k < nW; k++) WS[k] = 0;
  crumbReset(); for (let k = 0; k < MAXT; k++) { TF[k * 3] = G.x; TF[k * 3 + 1] = G.y; TF[k * 3 + 2] = G.z; }
  CP[0] = G.x - Math.sin(G.yaw) * 9; CP[1] = G.y + 3; CP[2] = G.z - Math.cos(G.yaw) * 9;
  hudShow(true); updHud(true); hint('', 0);
  $('#hud').classList.toggle('free', !!D.free && !D.run); $('#hud').classList.toggle('run', !!D.run);
  { const ic = $('#tail .tico'); if (ic) ic.innerHTML = IC.fish; $('#tail').classList.remove('guard', 'unguard'); RUSH.gk = ''; lsN = -1; }  // the Riptide guard display resets
  // one click from the menu to swimming: no briefing card. The loading screen stays up, with the chase camera already at the start,
  // until the renderer has built the terrain round the swimmer (so nothing pops in, and no cave is entered before its walls exist)
  G.st = 'intro'; G.goT = performance.now(); G.goOk = 0; G.goSnap = null; scr('#load'); $('#ldt').textContent = retry ? "Back to the start of today's tide road…" : 'Shaping ' + (D.free ? SEA_NAME : D.n) + '…';
}
function goPlay() { G.goT = 0; scr(null); G.st = 'play'; G.aimY = G.yaw; G.aimP = 0; G.aimT = 0; G.idle = 0; G.inT = G.t; G.assist = 0; G.startT = performance.now(); CUR.t = -1e9; curStyle();
  if (D.run) runGo(); else if (D.free) hint(SEA_NAME + ': a new sea every day. No clock: just swim and explore.', 6); else tutStart(); }
// a new player's first dive (PROG.fd unset): a straight line of fish from the spawn into a gold ring ~150 m ahead, so the first
// cash-in lands within ~15 s even hands-off. Tries a few headings near the open one; returns 1 when placed
function starterRun(a0 = G.yaw, setYaw = 1, t0 = 12) { const y0 = G.y, ox = G.x, oz = G.z;
  for (const da of [0, .2, -.2, .4, -.4, .7, -.7]) { const a = a0 + da, fx = Math.sin(a), fz = Math.cos(a);
    for (const d of [140, 120, 160, 100]) { const rx = ox + fx * d, rz = oz + fz * d; let ry = null;
      for (const dy of [0, 2.5, -2.5, 5, -5, 7.5]) { const y = Math.min(y0 + dy, -11); if (ringClear(rx, y, rz, fx, fz, 5)) { ry = y; break; } }
      if (ry == null) continue; let ok = true;
      for (let t = 8; t < d - 6 && ok; t += 3) { const u = t / d, x = ox + fx * t, z = oz + fz * t, y = y0 + (ry - y0) * u; if (sdf(x, y, z) < 3 || hardDist(x, y, z) < 3 || topY(x, z) > y - 2) ok = false; }
      if (!ok) continue;
      if (setYaw) G.yaw = a; RINGS.push({ x: rx, y: ry, z: rz, nx: fx, ny: 0, nz: fz, rad: 5, m: 2, starter: 1 });
      const N = 18; for (let k = 0; k < N; k++) { const t = t0 + (d - t0 - 10) * k / (N - 1), u = t / d; addFish(ox + fx * t, y0 + (ry - y0) * u, oz + fz * t); }
      return 1; } }
  return 0; }
// called every frame while the start is held: ready once two fresh renderer reports show nothing missing and nothing queued (5 s cap)
function goTick() { const el = performance.now() - G.goT, f = A && A.perf ? A.perf() : null;
  if (f && f !== G.goSnap && el > 300) { G.goSnap = f; const ok = f.want - f.chunks <= 1 && f.pend.every(x => !x); G.goOk = ok ? G.goOk + 1 : 0; }
  if (G.goOk >= 2 || el > 5000 || !(A && A.perf)) goPlay(); }
const topY = (x, z) => A && A.hS ? A.hS(x, z, 1) : gy(x, z);  // the real top surface (gy is the lowest floor: a cave floor over a cave)
// the start heading with the longest run of open water ahead (so no dive starts nose-first into a canyon wall); a0 breaks ties
function openHeading(x, y, z, a0) { let best = a0, bd = -1;
  for (let k = 0; k < 16; k++) { const a = a0 + k / 16 * TAU, fx = Math.sin(a), fz = Math.cos(a); let d = 0;
    for (; d < 90; d += 3) { const px = x + fx * d, pz = z + fz * d; if (sdf(px, y, pz) < 4 || hardDist(px, y, pz) < 3 || topY(px, pz) > y - 3) break; }
    if (d > bd + 6) { bd = d; best = a; } }
  return best; }
function ringFilled() { if (D.free) return; const i = G.di; G.rDone = ringsDone(); if (G.rDone > (PROG.rings[i] || 0)) { PROG.rings[i] = G.rDone; saveProg(); } checkComplete(); }
function checkComplete() { if (D.free || G.cplTold) return; const i = G.di, T = D.T;  // this run's progress folded into the saved best, mid-dive
  const p = G.score >= T[2] ? 3 : 0, ok = Math.max(PROG.pearls[i], p) >= 3 && Math.max(PROG.rings[i] || 0, G.rDone) >= G.rTot && Math.max(PROG.secrets[i] || 0, G.secrets) >= GROT.length;
  if (ok) { G.cplTold = 1; pop('✦ DIVE COMPLETE', '#7fffe0', 1); SFX.pearl(2); } }
function finish() {
  G.st = 'end'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); hint('', 0); const T = D.T, pearls = G.score >= T[2] ? 3 : G.score >= T[1] ? 2 : G.score >= T[0] ? 1 : 0, win = pearls > 0, i = G.di;
  if (win) { PROG.pearls[i] = Math.max(PROG.pearls[i], pearls); SFX.win(); } else SFX.lose();
  const firstDive = !PROG.fd; PROG.fd = 1; const nb = G.score > PROG.best[i]; PROG.best[i] = Math.max(PROG.best[i], G.score); PROG.secrets[i] = Math.max(PROG.secrets[i] || 0, G.secrets); PROG.rings[i] = Math.max(PROG.rings[i] || 0, G.rDone); saveProg(); const cpl = diveDone(i); const mx = metaFinish(pearls);
  const stats = `<div class=sbig>${G.score}${nb && G.score ? '<span class=nb>NEW BEST</span>' : ''}</div><div class=tiles><div><b>${G.cash}</b>cash-ins</div><div><b>${G.biggest}</b>longest tail</div><div><b>${G.grazes}</b>grazes</div><div><b>${G.cuts}</b>cuts</div><div><b>${G.rDone}/${G.rTot}</b>rings</div><div><b>${G.secrets}/${GROT.length}</b>secrets</div></div>` + mx + (cpl ? '<p class=cpl><b>✦ Dive complete</b>: all three pearls, every ring and every secret.</p>' : `<p class=todo>To complete this dive: ${[PROG.pearls[i] < 3 ? 'all three pearls' : '', PROG.rings[i] < G.rTot ? 'fill every ring (best ' + PROG.rings[i] + '/' + G.rTot + ')' : '', (PROG.secrets[i] || 0) < GROT.length ? 'find every secret (best ' + (PROG.secrets[i] || 0) + '/' + GROT.length + ')' : ''].filter(Boolean).join(' · ')}</p>`);
  // no dead end: after a pass the next dive starts by itself in 5 s (cancellable); after a fail "Try again" is the focused first button;
  // Endless (no clock) is always offered as the long-session way to keep swimming, right after the first dive too
  const ei = DIVES.findIndex(d => d.free), endB = [firstDive ? 'Keep swimming in Endless' : 'Endless: ' + SEA_NAME.replace(/^The /, ''), () => startDive(ei)], tmw = tomorrowHTML();
  if (win) card(i === 2 ? 'The whale sings with you' : 'Sunset', stats + (i === 2 ? '<p>All three dives done. Chase three pearls everywhere, or swim on in Endless.</p>' : '') + tmw, '◆'.repeat(pearls) + '◇'.repeat(3 - pearls),
    i < 2 ? [['Next dive', () => startDive(i + 1)], endB, ['Retry', () => startDive(i)], ['Main menu', menu]] : [endB, ['Retry', () => startDive(i)], ['Main menu', menu]], 5);
  else card('The sun has set', stats + `<p>You needed <b>${T[0]}</b>. Payouts grow fast with tail length: one 40-fish cash-in (820) is worth more than ten 8-fish ones (360). Skip a ring to keep growing.</p>` + tmw, '', [['Try again', () => startDive(i)], endB, ['Main menu', menu]]);
}
// ------------------------------------------------------------------ Tide Run: one run on today's tide road, as long as the sun stays up
const RE = (k, v) => { if (D.run && !D.rush && RUN.on && RUNMETA && RUNMETA.onEvent) RUNMETA.onEvent(k, v); };  // run events for gifts and objectives
const zm = () => D.run ? 1 + .25 * (RUN.zone - 1) : 1;  // score multiplier per zone
let runYaw0 = null;
function runYaw(x = G.x, z = G.z) { const q = ROAD && ROAD.seg ? ROAD.seg(x, z) : null; return q && q.dir ? Math.atan2(q.dir[0], q.dir[1]) : null; }
function startYaw() { const a = runYaw(0, 0); if (a != null) return a; const k = D.rush ? 1 : 0; if (!runYaw0) runYaw0 = []; if (runYaw0[k] == null) runYaw0[k] = openHeading(0, G.y, 0, rnd() * TAU); return runYaw0[k]; }  // every run of the day starts the same way
function runSeg() { const q = ROAD && ROAD.seg ? ROAD.seg(G.x, G.z) : null; return q && q.beat ? q : fallbackBeat(G.dist); }
function startRun() { Object.assign(MOD, MOD0);
  Object.assign(RUN, { on: 1, light: LIGHT.start, lightMax: LIGHT.cap, zone: 1, beat: 'rest', biome: 'open', dist: 0, s: 0, t: 0, gifts: [], second: 0, cashN: 0, cause: '', best: PROG.best[RUNI] || 0, runs: PROG.runs || 0,
    grace: 0, giftN: 0, giftAt: 0, rings: 0, first: PROG.runs ? 0 : 1, dusk: 0, gain: 0, gainT: 0, res: null, wr: null, pend: null, pendT: 0, seenB: {}, banT: {}, tl: {}, hq: [], sinkTold: 0, cutT: -9, cutSum: 0, cutPop: null, cutSfx: -9 });
  for (const m of MNT) { m.dark = 0; m.wr = 0; m.on = 0; } G.goldN = 0; G.ap = null;
  if (D.rush) Object.assign(RUSH, { armT: 0, hitId: -1, clear: 1, armed: 0, graceS: null, gk: '', pull: 0, lastCatch: -9, m: 0, tier: 0, best: PROG.rushBest || 0, hits: 0, gear: 0, bonus: 0, rings: 0, fish: 0, grace: 0, told: {}, res: null, bestTold: 0 });
  roadReset(D); if (HAZ && HAZ.reset) HAZ.reset(); if (!D.rush && RUNMETA && RUNMETA.reset) RUNMETA.reset();  // RUNMETA applies shrine perks to RUN / MOD here (no gifts or objectives in Riptide)
  RUN.shown = RUN.light; CELLS.clear(); RUNX.length = 0; if (D.rush) JEL.length = 0; else freeJellies(G.x, G.z); runCells();  // jellies first: hazards.js re-inserts its own into the free JEL slots
  const q = runSeg(); RUN.beat = q.beat; RUN.biome = q.biome || 'open'; RUN.zone = Math.max(1, q.zone || 1); }
// goPlay for a run: a retry teleported back to the road start, so seat the swimmer on the freshly streamed ground; then materialize content
function runGo() { if (G.keepCG) { G.y = Math.min(-10, topY(G.x, G.z) + 12); crumbReset(); for (let k = 0; k < MAXT; k++) { TF[k * 3] = G.x; TF[k * 3 + 1] = G.y; TF[k * 3 + 2] = G.z; } } G.keepCG = 0; runStream(0, true);
  if (RUN.first && !D.rush) hint((TOUCH ? (ST.tc === 1 ? 'Use the stick on the left to steer.' : 'Drag anywhere to steer.') : ST.mc ? 'Click, then steer with the mouse or WASD.' : 'Point the mouse where you want to swim, or use WASD.') + (G.starter ? ' Follow the glowing fish into the gold ring ahead!' : ' Swim into the glowing fish.'), 7, 1);
  else if (D.rush) hint('Steer through the gaps. 12 fish guard you.', 5, 1);
  else hint("Today's tide road. Rings lift the sun: keep it up to keep swimming.", 5, 1); }
const BEATN = { rest: 'Calm water', build: 'The reef rises', peakA: 'The narrows', rest2: 'Calm water', peakB: 'Into the deep' };
const BIOMEN = { open: 'Open water', kelp: 'Kelp meadow', spires: 'Spire forest', arches: 'Arch field', isles: 'Floating isles', canyon: 'Canyon run', islands: 'Island chain', cave: 'The reef caves' };
function runBeat(dt) { const q = runSeg(); RUN.s = q.s || 0; if (q.biome) RUN.biome = q.biome;
  if (q.zone > RUN.zone) { RUN.zone = q.zone; RE('zone', q.zone); pop('ZONE ' + q.zone + '  ×' + zm(), '#7fffe0', 1); SFX.pearl(1); }  // zone 1 is the start: banners begin at zone 2
  // a beat has to hold for a moment before it counts, so swimming along a boundary never flickers banners and events
  if (q.beat === RUN.beat) { RUN.pend = null; return; } if (q.beat !== RUN.pend) { RUN.pend = q.beat; RUN.pendT = 0; return; } RUN.pendT += dt; if (RUN.pendT < 3) return;  // the held beat also sets the drain, so a boundary can't be farmed
  const prev = RUN.beat; RUN.beat = q.beat; RUN.pend = null; onBeat(prev, q.beat); }
// beat events (the sawtooth): a golden shoal where a build gives way to the first peak, the whale's gold ring in the calm after a peak,
// and earned gifts are handed over when calm water starts, never right at a ring
function onBeat(prev, b) { RE('beat', b); const peak = b === 'peakA' || b === 'peakB', rest = b === 'rest' || b === 'rest2';
  const ban = (t, c) => { if (G.t - (RUN.banT[t] || -99) < 20) return; RUN.banT[t] = G.t; pop(t, c); };  // a banner never repeats within 20 s
  if (peak) ban((BIOMEN[RUN.biome] || BEATN[b]).toUpperCase(), '#ffc78a'); else if (!RUN.seenB[BEATN[b]]) { RUN.seenB[BEATN[b]] = 1; ban(BEATN[b].toUpperCase(), '#bfefff'); }  // calm/build banners once a run
  if (b === 'rest2') runTut('cave');
  if (prev === 'build' && b === 'peakA' && !(ROAD && ROAD.spots)) runShoal();  // the road places its own golden shoal
  if (rest && (prev === 'peakA' || prev === 'peakB')) runWhaleRing();
  if (rest && RUNMETA && RUNMETA.wantOffer && RUNMETA.wantOffer()) RUN.giftAt = G.t + 2.5; }  // settle into the calm first
function runShoal() { const a = runYaw(); if (RINGS.length >= NR - 2) dropFarRing(); const i0 = nW, r0 = RINGS.length; if (starterRun(a != null ? a : G.yaw, 0, 30)) { WGF.fill(1, i0, nW); runAdopt(i0, r0); pop('GOLDEN SHOAL AHEAD', '#ffd24a', 1); } }
function runWhaleRing() { const w = WHL[0], a = runYaw() != null ? runYaw() : G.yaw; whaleSpawn(w, true); w.x = G.x + Math.sin(a + .25) * 150; w.z = G.z + Math.cos(a + .25) * 150; w.h = a + Math.PI * .6; w.ty = clamp(G.y, -22, -10); w.y = w.ty; w.nx = 0;
  { let M = null, bd = 500; for (const c of CELLS.values()) for (const it of c.items) { if (it.k !== 'whale' || it.used) continue; const dx = it.x - G.x, dz = it.z - G.z, d = Math.hypot(dx, dz); if (d < bd && dx * Math.sin(G.yaw) + dz * Math.cos(G.yaw) > 0) { bd = d; M = it; } }
    if (M) { M.used = 1; w.x = M.x; w.z = M.z; w.h = Math.atan2(M.nx, M.nz); w.ty = M.y; w.y = M.y; } }  // the road's marker: the whale crosses the rest beat along the road
  if (RINGS.length >= NR - 1) dropFarRing(); const R = { x: w.x, y: w.y + 5.5, z: w.z, nx: Math.sin(w.h), ny: 0, nz: Math.cos(w.h), rad: 3.4 * MOD.ringRad, m: 2 }, it = { k: 'ring', once: 1, on: 1, settled: 1, R, x: R.x, z: R.z };
  R.it = it; RINGS.push(R); RUNX.push(it); RUN.wr = R; ringKeep(R, w.y + 5.5); pop('THE WHALE CARRIES A GOLD RING', '#ffd24a', 1); }
function runGift() { if (!RUNMETA || !RUNMETA.offer || G.st !== 'play') return; G.st = 'gift'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); curStyle();
  RUNMETA.offer(() => { RUN.giftN++; if (G.st === 'gift') { G.st = 'play'; G.idle = 0; lockPointer(); curStyle(); } }); }
// every sim step of a run: beats, the whale ring, gifts, and the sun
function runLight(dt) { RUN.t += dt; RUN.dist = G.dist; runBeat(dt); RUN.gainT = Math.max(0, RUN.gainT - dt);
  while (RUN.hq.length && G.t - RUN.hq[0][2] > 20) RUN.hq.shift(); if (RUN.hq.length && hint(RUN.hq[0][0], RUN.hq[0][1])) RUN.hq.shift();  // queued lessons
  if (!RUN.sinkTold && RUN.light < 30 && RUN.cashN) { RUN.sinkTold = 1; runTut('sink'); }
  if (RUN.giftAt && G.t >= RUN.giftAt) { // never with a ring just ahead; retry each second while the calm lasts (an unopened gift waits for the next one)
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), ringAhead = RINGS.some(R => !R.gone && !R.off && Math.hypot(R.x - G.x, R.z - G.z) < 40 && (R.x - G.x) * fx + (R.z - G.z) * fz > 0);
    if (RUN.beat !== 'rest' && RUN.beat !== 'rest2') RUN.giftAt = 0; else if (ringAhead) RUN.giftAt = G.t + 1; else { RUN.giftAt = 0; runGift(); if (G.st !== 'play') return; } }
  if (RUN.wr) { const R = RUN.wr, w = WHL[0]; if (!R.gone) { if (!w.on) { if (R.it) { itemOff(R.it); R.it.used = 1; } RUN.wr = null; } else { R.x = w.x; R.z = w.z; R.nx = Math.sin(w.h); R.nz = Math.cos(w.h); ringKeep(R, w.y + 5.5); if (R.it) { R.it.x = R.x; R.it.z = R.z; } } } }
  if (RUN.grace > 0) { if (RUN.light > 0) RUN.grace = 0; else { RUN.grace -= dt; if (RUN.grace <= 0) return runOver('light'); } }
  else if (!(RUN.first && !RUN.cashN && RUN.t < LIGHT.hold)) {  // run 1 ever: the sun holds until the first cash-in or LIGHT.hold s
    RUN.light -= lightDrain(RUN.light, RUN.zone, RUN.beat, HAZ && HAZ.lightMul ? HAZ.lightMul() : 1, RUN.first, MOD) * dt; if (NOLL) RUN.light = Math.max(RUN.light, 20);
    if (RUN.light <= 0) { RUN.light = 0; if (!RUN.second && G.n >= (MOD.windTail || LIGHT.swTail)) lastLight(); else return runOver('light'); } }
  RUN.light = Math.min(RUN.light, RUN.lightMax); RUN.shown += (RUN.light - RUN.shown) * Math.min(1, dt * 2.5);
  const dk = RUN.light < LIGHT.duskAt; if (dk && !RUN.dusk) { RUN.dusk = 1; if (!RUN.grace) hint('Dusk: your shoal is the lantern now. Fly it through a ring to lift the sun.', 5); } else if (!dk && RUN.light > LIGHT.duskAt + 3) RUN.dusk = 0; }
// "Last light!": once per run, when the sun touches the horizon with a shoal of MOD.windTail+ (5, or 3 with the perk), LIGHT.swT seconds to cash in. A ring in reach is
// guaranteed: the nearest one ahead in reach is flagged, or a new one goes min(110, 0.7·v·swT) m down the road (straight ahead without the road)
function lastLight() { RUN.second = 1; RUN.grace = LIGHT.swT; RUN.dusk = 1; RE('second'); pop('LAST LIGHT!', '#ffb86a', 1); SFX.pearl(0); hint('Last light! ' + LIGHT.swT + ' seconds: fly your shoal through a ring.', 4, 1);
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); let best = null, bd = 1e9;
  const reach = .7 * G.v * LIGHT.swT;  // what the current speed covers in the grace time, with a margin for steering
  for (const R of RINGS) { if (R.gone || R.off || R.m === 4) continue; const dx = R.x - G.x, dz = R.z - G.z, d = Math.hypot(dx, dz); if (d < Math.min(125, reach + 10) && (dx * fx + dz * fz) / (d || 1) > .3 && d < bd) { bd = d; best = R; } }
  if (best) { best.last = 1; return; }
  const d0 = Math.min(110, reach); for (const d of [d0, d0 * .9, d0 * .8, d0 * .7]) { let px = G.x + fx * d, pz = G.z + fz * d, py = G.y; if (ROAD && ROAD.ahead) { const P = ROAD.ahead(G.x, G.z, d); if (P) { px = P.x; pz = P.z; if (P.y != null) py = P.y; } }
    const l = Math.hypot(px - G.x, pz - G.z) || 1, nx = (px - G.x) / l, nz = (pz - G.z) / l, rad = 5 * MOD.ringRad;
    for (const dy of [0, 3, -3, 6, -6, 9]) { const y = Math.min(py + dy, -11); if (!ringClear(px, y, pz, nx, nz, rad)) continue; if (RINGS.length >= NR - 1) dropFarRing(); const r0 = RINGS.length; RINGS.push({ x: px, y, z: pz, nx, ny: 0, nz, rad, m: 1, last: 1 }); runAdopt(nW, r0); return; } } }
// the near miss, only when it truly happened: the shoal within 60 m of a ring, or the score within 15% of the best run
function runMiss() { let bd = 1e9, gold = false; if (G.n > 0) for (const R of RINGS) { if (R.gone || R.off) continue; const d = Math.hypot(R.x - G.x, R.y - G.y, R.z - G.z); if (d < bd) { bd = d; gold = R.m > 1; } }
  if (bd <= 60) return 'Your shoal of ' + G.n + ' was ' + Math.max(1, Math.round(bd)) + ' m from a ' + (gold ? 'gold ' : '') + 'ring.';
  const b = PROG.best[RUNI] || 0; return b > 0 && G.score < b && b - G.score <= b * .15 ? 'Within ' + Math.max(1, Math.round((b - G.score) / b * 100)) + '% of your best run.' : ''; }
// results are banked the moment a run ends (the sun sets, the menu, a restart), so closing the tab on the overlay loses nothing
function runBank(cause) { if (D.rush) return rushBank(cause); if (!RUN.on) return; if (RUNMETA && RUNMETA.onEvent) RUNMETA.onEvent('light0', cause);  // RUNMETA banks objectives here
  RUN.on = 0; RUN.cause = cause; const prev = PROG.best[RUNI] || 0; PROG.best[RUNI] = Math.max(prev, G.score); PROG.runs = (PROG.runs || 0) + 1; PROG.fd = 1; PROG.runM = Math.max(PROG.runM || 0, Math.round(G.dist)); saveProg();
  const sd = Math.floor(G.score / 100) + 10 * (RUN.zone - 1), fb = META.fdb ? 0 : FIRST_BONUS; META.fdb = 1; META.sd += sd + fb;
  const rank = G.score > 0 ? hsAdd(RUNI, hsEntry({ s: G.score, m: Math.round(G.dist), z: RUN.zone })) : 0; metaSave(); metaUI(); DE('score', G.score);
  const t = RUN.t; beacon('run_end', t < 60 ? '<1m' : t < 180 ? '1-3' : t < 360 ? '3-6' : t < 600 ? '6-10' : '10+');
  RUN.res = { sd, fb, rank, prev, nb: G.score > prev && G.score > 0 }; RUN.best = PROG.best[RUNI]; RUN.runs = PROG.runs; }
function runOver(cause) { if (G.st !== 'play') return; if (D.rush) return rushOver(cause); const miss = runMiss(); RUN.light = 0; RUN.grace = 0; runBank(cause);
  G.st = 'runover'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); curStyle(); hint('', 0); SFX.lose();
  // the sun has set: the shoal drifts up to the whale (the cash-in flyers) while the sea keeps moving behind the overlay
  if (!WHL[0].on) { whaleSpawn(WHL[0], true); whalesFree(0); } for (let i = 0; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], (Math.random() - .5) * 3, 1.5 + Math.random() * 2, (Math.random() - .5) * 3, 1); } loseKeys(0); G.n = 0;
  const r = RUN.res || { sd: 0, fb: 0, rank: 0, prev: 0, nb: false }, pk = RUNMETA && RUNMETA.affordablePerk ? RUNMETA.affordablePerk() : null;
  const html = `<p class=rsub>Zone ${RUN.zone} · ${fmtM(G.dist)} · ${RUN.rings} ring${RUN.rings === 1 ? '' : 's'}</p><div class=sbig>${G.score}${r.nb ? '<span class=nb>NEW BEST</span>' : ''}</div>`
    + (!r.nb && r.prev > G.score ? `<p class=rbest>${r.prev - G.score} short of your best</p>` : '') + (miss ? `<p class=miss>${miss}</p>` : '')
    + `<div class=earn><span>+${r.sd} ${IC.sd}</span>${r.fb ? `<span>+${r.fb} ${IC.sd} first-run bonus</span>` : ''}${r.rank ? `<span class=rk2>#${r.rank} on your Tide Run table</span>` : ''}</div>`
    + (((RUNMETA && RUNMETA.bestZone ? RUNMETA.bestZone() : RUN.zone) === 2) ? '<p class=tease>Zone 3 ahead: sandfalls and the Dusk Front.</p>' : '')  /* reached zone 2, never zone 3 */ + (RUNMETA && RUNMETA.endHTML ? RUNMETA.endHTML() : '') + goalHTML();
  card('The sun has set', html, '', [['Dive again', () => startDive(RUNI, 1)], pk ? ['Buy ' + pk.name + ' and dive (' + pk.cost + ' ◎)', () => { if (RUNMETA && RUNMETA.buy) RUNMETA.buy(pk.id); startDive(RUNI, 1); }] : null, ['Menu', menu]].filter(Boolean));
  $('#card').classList.add('runc'); const cb = $('#cb'); if (!TOUCH && cb.firstChild) cb.firstChild.insertAdjacentHTML('beforeend', '<kbd class=kb>Space</kbd>'); if (cb.children.length > 1) cb.lastChild.classList.add('sm'); }

// ------------------------------------------------------------------ Riptide (Canyon Rush): forward only, faster in gears, the shoal guards you
function rushDir() { const q = ROAD && ROAD.seg ? ROAD.seg(G.x, G.z) : null; if (q && q.dir) { RUSH.dir = q.dir; return q.dir; } const a = startYaw(); return RUSH.dir = [Math.sin(a), Math.cos(a)]; }
const RBEAT = { run: '', squeeze: 'THE SQUEEZE', opening: 'OPEN WATER', cave: 'INTO THE CAVE' };
function rushTick(dt) { RUN.t += dt;
  { const g = rushGuarded() ? 1 : 0; if (g && !RUSH.armed) { bell(7, 0, .12, 1.6); bell(14, .08, .08, 1.6); } RUSH.armed = g; }  // a soft chime when the guard arms
  RUN.dist = G.dist; const q = ROAD && ROAD.seg ? ROAD.seg(G.x, G.z) : null, s = q && q.s != null ? q.s : G.dist; RUN.s = s;
  RUSH.m = Math.max(RUSH.m, s); RUSH.grace = Math.max(0, RUSH.grace - dt); if (RUSH.graceS != null && RUN.s > RUSH.graceS) { RUSH.grace = 0; RUSH.graceS = null; }
  while (RUN.hq.length && G.t - RUN.hq[0][2] > 20) RUN.hq.shift(); if (RUN.hq.length && hint(RUN.hq[0][0], RUN.hq[0][1])) RUN.hq.shift();
  const b = q && q.beat ? q.beat : fallbackBeat(G.dist).beat === 'rest' ? 'opening' : 'run';
  if (b !== RUN.beat) { const prev = RUN.beat; RUN.beat = b; if (RBEAT[b] && G.t - (RUN.banT[b] || -99) > 20) { RUN.banT[b] = G.t; pop(RBEAT[b], b === 'squeeze' ? '#ffc78a' : '#bfefff'); }
    if (b === 'squeeze' && !RUSH.told.sq) { RUSH.told.sq = 1; runHint(SWI === 2 ? 'Dash through when the gap is clear.' : 'Hover to brake for tight gaps.', 5); }
    // a gear at each Opening: +1 m/s with a whoosh, never above the envelope the canyon is built for
    if (b === 'opening' && prev !== 'opening' && swim().base + RUSH.gear + 1 <= rushV(RUSH.m) + .01) { RUSH.gear++; pop('FASTER', '#7fffe0'); tone(220, 880, .6, .12, 'sawtooth'); noise(.6, 2400, .12, 1.2); } }
  const tier = Math.floor(RUSH.m / RUSH.tierLen); if (tier > RUSH.tier) RUSH.tier = tier;
  if (RUSH.best > 0 && !RUSH.told.near && RUSH.best - RUSH.m < 200 && RUSH.m < RUSH.best) { RUSH.told.near = 1; pop('YOUR BEST IS JUST AHEAD', '#ffe9a0'); }
  if (RUSH.best > 0 && !RUSH.bestTold && RUSH.m > RUSH.best) { RUSH.bestTold = 1; pop('NEW BEST!', '#ffd24a', 1); SFX.pearl(2); }
  G.score = Math.floor(RUSH.m) + RUSH.bonus; }
// The guard, one rule: 12 fish guard you. A hit with 12 or more sheds the shoal to 4 (to none from tier 2); a hit with fewer ends the run.
// The first 15 s are covered (hits only shed), the Shellback's shell saves one, and after a hit you are covered until you have passed the
// next obstacle set (at most 4 s). Also called by hazards.js for a sandfall pour. Returns true when the run ended
function rushHit(type) { if (!D.rush || !RUN.on || G.st !== 'play' || RUSH.grace > 0) return false; RUSH.hits++; RUSH.pull = .8; rushGrace();
  // the opening is forgiving: no run ends in its first 30 s (RUSH.openT), so a first mistake before the shoal has formed only sheds fish
  if (rushGuarded() || RUN.t < RUSH.openT) { RUSH.armT = RUN.t + RUSH.armDelay; cut(RUSH.tier >= RUSH.shedAllTier ? 0 : Math.min(G.n, 4), 'hard'); if (!RUSH.told.hit) { RUSH.told.hit = 1; runHint('Your shoal took the hit. Catch fish to be guarded again.', 5); } return false; }
  if (SWI === 1 && G.shellCd <= 0) { G.shellCd = 25 * cdm(); G.shellFx = 1; pop('SHELL BLOCK', '#8ff', 1); tone(520, 260, .5, .18, 'triangle'); onShell(); return false; }  // the Shellback's shell still saves one
  rushOver(type || 'crash'); return true; }
// grace after a hit: until the swimmer is past the next obstacle set (road.js rushSets), at most 4 s; 1.5 s without the set list
// guarded: 12 fish, and at least armDelay s since the last hit (the guard has to re-form)
function rushGuarded() { return G.n >= RUSH.guardCap && RUN.t >= (RUSH.armT || 0); }
function rushGrace() { RUSH.grace = 4; RUSH.graceS = null; const L = ROAD && ROAD.rushSets ? ROAD.rushSets() : null; if (L && L.length) { let i = 0, bd = 1e9; for (let k = 0; k < L.length; k++) { const d = Math.abs(L[k].s - RUN.s); if (d < bd) { bd = d; i = k; } } const nx = L[i + 1] && L[i].s < RUN.s + 40 ? L[i + 1] : L[i]; RUSH.graceS = nx.s + 2; } if (RUSH.graceS == null) RUSH.grace = 1.5; }  // the set just hit is the nearest one; cover until past the one after it
function rushBank(cause) { if (!RUN.on) return; RUN.on = 0; RUN.cause = cause; const m = Math.floor(RUSH.m), prev = PROG.rushBest || 0; PROG.rushBest = Math.max(prev, m); PROG.rushRuns = (PROG.rushRuns || 0) + 1; saveProg();
  const sd = Math.floor(m / 100); META.sd += sd; const rank = m > 0 ? hsAdd(5, hsEntry({ m, sc: G.score })) : 0; metaSave(); metaUI();
  const t = RUN.t; beacon('rush_end', t < 60 ? '<1m' : t < 180 ? '1-3' : t < 360 ? '3-6' : t < 600 ? '6-10' : '10+');
  RUSH.res = { sd, rank, prev, nb: m > prev && m > 0 }; RUSH.best = PROG.rushBest; }
function rushOver(cause) { if (G.st !== 'play') return; rushBank(cause); G.st = 'runover'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); curStyle(); hint('', 0); SFX.lose();
  if (!WHL[0].on) { whaleSpawn(WHL[0], true); whalesFree(0); }
  const r = RUSH.res || { sd: 0, rank: 0, prev: 0, nb: false }, m = Math.floor(RUSH.m), short = r.prev - m;
  const html = `<p class=rsub>Gear ${RUSH.gear + 1} · ${RUSH.rings} gate${RUSH.rings === 1 ? '' : 's'} · ${RUSH.fish} fish</p><div class=sbig>${fmtM(m)}${r.nb ? '<span class=nb>NEW BEST</span>' : ''}</div><p class=rbest>score ${G.score}${r.nb || !r.prev ? '' : ' · best ' + fmtM(r.prev)}</p>`
    + (!r.nb && r.prev > 0 && short <= r.prev * .25 ? `<p class=miss>${Math.max(1, short)} m short of your best.</p>` : '')
    + `<div class=earn><span>+${r.sd} ${IC.sd}</span>${r.rank ? `<span class=rk2>#${r.rank} on your Riptide table</span>` : ''}</div>` + goalHTML();
  card('The current let you go', html, '', [['Dive again', () => startDive(G.di, 1)], ['Menu', menu]]);
  $('#card').classList.add('runc'); const cb = $('#cb'); if (!TOUCH && cb.firstChild) cb.firstChild.insertAdjacentHTML('beforeend', '<kbd class=kb>Space</kbd>'); if (cb.children.length > 1) cb.lastChild.classList.add('sm'); }
// the autopilot (and the idle assist) in Riptide: the racing line through the gaps, a lookahead of 1.5 s; a gate ring when it is on the way
// Riptide AFK: no real input for 45 s (a run's start counts as input). Such a swimmer gets no line-keeping at all: the assist only turns
// it toward the canyon's direction, there's no vertical assist, and a hit only pushes it clear of the obstacle
const rushIn = () => G.t - (G.inT == null ? -1e9 : G.inT);  // seconds without real input (a run's start counts as input)
function rushAfk() { return D.rush && rushIn() > 40; }  // Riptide has no generic jelly fields either (startRun/endlessUpdate): only hazards.js curtains
function rushDirSteer() { const d = rushDir(); let dy = Math.atan2(d[0], d[1]) - G.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; return [clamp(-dy * 3, -1, 1), 0]; }
function rushPilot() { const la = Math.max(25, G.v * 1.5); let P2 = ROAD && ROAD.ahead ? ROAD.ahead(G.x, G.z, la) : null; if (!P2) { const d = rushDir(); P2 = { x: G.x + d[0] * la, y: G.y, z: G.z + d[1] * la }; }
  let tx = P2.x, ty = P2.y != null ? P2.y : G.y, tz = P2.z; const R = nextRing(); if (R && Math.hypot(R.x - G.x, R.z - G.z) < 70 && Math.hypot(R.x - P2.x, R.z - P2.z) < la * .8) { tx = R.x; ty = R.y; tz = R.z; }
  let dy = Math.atan2(tx - G.x, tz - G.z) - G.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; return [clamp(-dy * 3, -1, 1), clamp((ty - G.y) * .4, -1, 1)]; }
// while the Retry overlay is up: whales, mantas and the drifting shoal keep moving (no gameplay)
function runoverTick(dt) { G.t += dt; whalesFree(dt); mantasFree(dt); looseTick(dt); }
const fmt = s => { s = Math.max(0, Math.ceil(s)); return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); };

// ------------------------------------------------------------------ tutorial hints (event driven, first dive or first time)
let hintT = 0, tut = 0;
// returns true when the hint was shown, false when the Tide Run rate limit (one per 6 s) dropped it, so callers can retry
let hintEnd = 0, hintLast = -1e9; function hint(t, d, force) { const h = $('#hint'); if (!t) { h.style.opacity = 0; hintT = 0; return true; }
  if (D && D.run && G.st === 'play' && !force) { if (performance.now() - hintLast < 6000) return false; } hintLast = performance.now(); h.textContent = t; h.style.opacity = 1; hintT = d; hintEnd = performance.now() + d * 1000; return true; }
function tutStart() { tut = G.di === 0 && !PROG.tutDone ? 1 : 64 | 128 | 256 | 5; if (G.di === 0) { PROG.tutDone = 1; saveProg(); }
  if ((tut & 63) === 1) hint((TOUCH ? (ST.tc === 1 ? 'Use the stick on the left to steer.' : 'Drag anywhere to steer.') : ST.mc ? 'Click, then steer with the mouse or WASD.' : 'Point the mouse where you want to swim, or use WASD.') + (G.starter ? ' Follow the glowing fish into the gold ring ahead!' : ' Swim into the glowing fish.'), 7);
  else if (G.di === 1) { hint('First pearl at ' + D.T[0] + '. ' + (ST.ft ? 'Tap' : 'Hold') + ' HOVER (' + (TOUCH ? 'button' : 'Space') + ') for tight turns.', 6); $('#bflare').classList.add('pulse'); setTimeout(() => $('#bflare').classList.remove('pulse'), 8000); }
  else hint((G.di + 1) + '. ' + D.n + ': first pearl at ' + D.T[0] + ' points.', 5); }
// Tide Run lessons (tutEvent's dive lessons plus two of its own), shown through runHint: run 1 always, later runs only those never seen
const RTUT = { join: 'Each fish makes you faster. Fly through a ring to cash in.', cash: 'Longer tails pay far more: 10 fish = 55, 30 = 465.', cut: 'Cut! Grab the blinking fish back quickly.',
  warn: 'Red ! = rock ahead. Steer away or HOVER to turn tighter.', streak: 'Clean streak! No cuts between cash-ins: up to ×3.', graze: 'Graze! Skim close past rock for a free fish.',
  cave: 'A cave ahead. Cash in first: a short tail turns tighter.', sink: 'The sun is sinking. Fly your shoal through a ring to lift it.' };
function runTut(e) { const t = RTUT[e]; if (!t || (e === 'join' && G.n < 3) || (D.rush && e !== 'graze' && e !== 'warn')) return; const seen = PROG.rtut || (PROG.rtut = {}); if (RUN.tl[e] || (seen[e] && !RUN.first)) return; RUN.tl[e] = 1; if (!seen[e]) { seen[e] = 1; saveProg(); } runHint(t, 5); }
// a hint that waits its turn (the 6 s spacing) instead of being dropped; stale ones (20 s) are skipped
function runHint(t, d) { if (!RUN.hq.length && hint(t, d)) return; RUN.hq.push([t, d, G.t]); }
function tutEvent(e) { if (D.run) { if (RUN.on) runTut(e); return; } if (D.free) return;
  if (!tut) return;
  if (e === 'join' && (tut & 63) === 1 && G.n >= 3) { tut = (tut & ~63) | 2; hint('Each fish makes you faster. Fly through a ring to cash in.', 5); }
  else if (e === 'cash' && (tut & 63) <= 3) { tut = (tut & ~63) | 4; hint('Longer tails pay far more: 10 fish = 55, 30 = 465.', 5); }
  else if (e === 'cut' && (tut & 63) < 5) { tut = (tut & ~63) | 5; hint('Cut! Grab the blinking fish back quickly.', 4); }
  else if (e === 'key' && !(PROG.keyTip)) { PROG.keyTip = 1; saveProg(); hint('Key fish! Keep it in your tail and find the lock it opens.', 5); }
  else if (e === 'warn' && !(tut & 256)) { tut |= 256; hint('Red ! = rock ahead. Steer away or HOVER to turn tighter.', 4); }
  else if (e === 'streak' && !(tut & 64)) { tut |= 64; hint('Clean streak! No cuts between cash-ins: up to ×3.', 4); }
  else if (e === 'graze' && !(tut & 128)) { tut |= 128; hint('Graze! Skim close past rock for a free fish.', 3); }
}

// ------------------------------------------------------------------ input
let flareTog = false, joyId = -1, jx0 = 0, jy0 = 0, glId = -1, gx0 = 0, gy0 = 0, mouseDown = false, flareTouch = false, joyX = 0, joyY = 0;
addEventListener('keydown', e => { auInit(); K[e.code] = 1;
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !$('#card').classList.contains('hide')) { const b = $('#cb button'); if (b) { e.preventDefault(); if (!CARD.up || performance.now() - CARD.t < 800) return; b.click(); return; } }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (e.target && e.target.closest && e.target.closest('select,input')) return; if (G.st === 'pause' && !$('#sets').classList.contains('hide')) { togglePause(); togglePause(); return; } togglePause(); }
  if (e.code === 'KeyR' && !e.repeat) { if (G.st === 'play') startDive(G.di, D.run ? 1 : 0); else if (G.st === 'runover' && performance.now() - CARD.t > 800) { scr(null); startDive(G.di, 1); } }
  if (e.code === 'Space') e.preventDefault();
  if (!ST.free && G.st === 'play' && !e.repeat) { const n = { KeyA: [2.5, 0], ArrowLeft: [2.5, 0], KeyD: [-2.5, 0], ArrowRight: [-2.5, 0], KeyW: [0, 2.5], ArrowUp: [0, 2.5], KeyS: [0, -2.5], ArrowDown: [0, -2.5] }[e.code]; if (n) { G.tw = clamp(G.tw + n[0], -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty + n[1] * (ST.inv ? -1 : 1), G.fln + 1.8, -9); } }
  if (ST.ft && G.st === 'play' && !e.repeat && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) flareTog = !flareTog; });
addEventListener('keyup', e => { K[e.code] = 0; CARD.up = 1; });
let gJ = 0, lJ = 0, cJ = 0, PHOTO = null; if (Q.has('debug')) addEventListener('keydown', e => {
  if (e.code === 'KeyY' && e.ctrlKey && e.shiftKey && G.st === 'play') { e.preventDefault(); let n = 0; KEYS.forEach((K2, k) => { if (K2.taken || G.n >= MAXT) return; const t = G.n * 3; TF[t] = G.x; TF[t + 1] = G.y; TF[t + 2] = G.z; TT[G.n] = k + 1; TJ[G.n] = G.t; G.n++; K2.taken = 1; n++; }); pop(n ? 'DEBUG: ' + n + ' KEY FISH ADDED' : 'DEBUG: NO KEYS LEFT', '#8ff', 1); return; }
  if (e.code === 'KeyU' && e.ctrlKey && e.shiftKey && G.st === 'play') { e.preventDefault(); let best = null, bd = 1e9;
    for (const gt of GROT) { if (gt.open || !(gt.lock === 1 || gt.lock === 2)) continue; for (const [k, pi] of [[0, 1], [1, 4]]) { const M = gt.mouths && gt.mouths[k], P = M ? M.p : gt.pts[pi], dd = Math.hypot(P[0] - G.x, P[2] - G.z); if (dd < bd) { bd = dd; best = { gt, M, P, O: gt.pts[k ? 5 : 0] }; } } }
    if (!best) { pop('DEBUG: NO LOCKED GROTTO LEFT', '#8ff', 1); return; } const n = best.M ? best.M.n : (() => { const x = best.P[0] - best.O[0], z = best.P[2] - best.O[2], l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; })(), hl = Math.hypot(n[0], n[2]) || 1;
    G.x = best.P[0] - n[0] / hl * 24; G.z = best.P[2] - n[2] / hl * 24; G.y = best.P[1]; G.yaw = Math.atan2(n[0], n[2]); G.aimY = G.yaw; G.aimP = 0; G.vy = 0; pop('DEBUG: LOCKED GROTTO AHEAD (' + (best.gt.lock === 2 ? 'gold door' : 'cyan veil') + ')', '#8ff', 1); return; }
  if (e.code === 'KeyX' && e.ctrlKey && e.shiftKey && G.st === 'play' && D.free) { e.preventDefault(); mantaSpawn(true); MG.by = Math.max(-24, Math.min(-10, G.y)); MG.y = MG.by; MNT.forEach(m => m.y = MG.y); return; }
  if ((e.code === 'KeyI' || e.code === 'KeyM') && e.ctrlKey && e.shiftKey && G.st === 'play' && D.free) { e.preventDefault(); const I = findIsland(G.x, G.z); if (!I) return; const a = Math.atan2(G.x - I[0], G.z - I[1]); G.x = I[0] + Math.sin(a) * (I[2] + 120); G.z = I[1] + Math.cos(a) * (I[2] + 120); G.y = -14; G.yaw = a + Math.PI; G.aimY = G.yaw; G.aimP = 0; }
  if (e.code === 'KeyC' && e.ctrlKey && e.shiftKey && G.st === 'play' && CSYS.length) { const C = CSYS[cJ++ % CSYS.length], q = C.segs[1] || C.segs[0]; G.x = q[0]; G.y = q[1]; G.z = q[2]; G.yaw = Math.atan2(q[4] - q[0], q[6] - q[2]); G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } if (e.code === 'KeyK' && e.ctrlKey && e.shiftKey && G.st === 'play') { G.x += Math.sin(G.yaw) * 700; G.z += Math.cos(G.yaw) * 700; G.y = -24; e.preventDefault(); } if (e.code === 'KeyP' && e.ctrlKey && e.shiftKey && LMK.length) { const LL = [...LMK, ...MARKS], L = LL[(lJ++) % LL.length]; PHOTO = { x: L.x, z: L.z, a: .6, r: 40 }; if (G.st === 'play') togglePause(); scr(null); e.preventDefault(); }
  if (e.code === 'KeyO' && e.ctrlKey && e.shiftKey) { PHOTO = null; e.preventDefault(); } if (e.code === 'KeyH' && e.ctrlKey && e.shiftKey) { $('#hud').style.visibility = $('#hud').style.visibility === 'hidden' ? '' : 'hidden'; $('#hint').style.visibility = $('#hud').style.visibility; e.preventDefault(); } if (e.code === 'KeyL' && e.ctrlKey && e.shiftKey && G.st === 'play' && LMK.length) { const LL = [...LMK, ...MARKS], L = LL[lJ++ % LL.length]; G.x = L.x - 34; G.z = L.z; G.y = Math.min(-10, gy(L.x, L.z) + 22); G.yaw = Math.PI / 2; G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } if (e.code === 'KeyG' && e.ctrlKey && e.shiftKey && G.st === 'play' && GROT.length) { const gt = GROT[gJ++ % GROT.length], a = gt.pts[0], m = gt.pts[1], k = gt.cave ? -.35 : .3; G.x = a[0] + (a[0] - m[0]) * k; G.y = a[1] + (a[1] - m[1]) * (gt.cave ? k : 0); G.z = a[2] + (a[2] - m[2]) * k; G.yaw = Math.atan2(m[0] - a[0], m[2] - a[2]); G.aimY = G.yaw; G.aimP = 0; e.preventDefault(); } });
const autoPause = () => { if (G.st === 'play' && !AUTO && !Q.has('rec')) togglePause(); };
addEventListener('blur', () => { for (const k in K) K[k] = 0; mouseDown = false; autoPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
const tc = $('#tc'), joy = $('#joy'), knob = $('#knob');
tc.addEventListener('pointerdown', e => { auInit(); if (e.target.closest('button')) return;  // the HOVER/DASH button has an icon, a label and a ring inside it
  if (ST.tc === 1 && e.clientX < innerWidth * .5 && joyId < 0) {  // joystick scheme only; drag-to-aim is the default
 joyId = e.pointerId; jx0 = e.clientX; jy0 = e.clientY; joy.style.transform = `translate(${jx0}px,${jy0}px)`; joy.classList.remove('hide'); knob.style.transform = ''; }
  else if (glId < 0) { glId = e.pointerId; gx0 = e.clientX; gy0 = e.clientY; } });
addEventListener('pointermove', e => {
  if (e.pointerId === joyId) { let dx = (e.clientX - jx0) / 50, dy = (e.clientY - jy0) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joyX = dx; joyY = -dy; knob.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; }
  else if (e.pointerId === glId) { aim(e.clientX - gx0, e.clientY - gy0, .006); gx0 = e.clientX; gy0 = e.clientY; }
  else if (!TOUCH && A && document.pointerLockElement === A.cv) { if (performance.now() - lockT > 150 && Math.abs(e.movementX) < 200 && Math.abs(e.movementY) < 200) aim(e.movementX, e.movementY, .0028); }  // skip the bogus jump browsers report right after capture
  else if (!TOUCH && ST.mc && mouseDown && A && !e.target.closest('button,select,input,label,.scr')) aim(e.movementX, e.movementY, .004);
  if (!TOUCH && e.pointerType !== 'touch') { const x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1), y = clamp(e.clientY / innerHeight * 2 - 1, -1, 1); if (G.st === 'play' && (x !== CUR.x || y !== CUR.y)) CUR.t = performance.now(); CUR.x = x; CUR.y = y; } });
// point to steer (desktop default, ST.mc = 0): the swimmer turns toward the cursor, measured from the screen centre, with a small dead zone.
// It only steers once the mouse has moved during the dive (the cursor left on the PLAY button does nothing), and lets go after 4 s of a still
// mouse, so a resting hand never circles the swimmer for ever; leaving the page lets go at once
const CUR = { x: 0, y: 0, t: -1e9 };
const curOn = () => !ST.mc && !TOUCH && performance.now() - CUR.t < 4000 && !(A && document.pointerLockElement === A.cv);
const curAx = v => { const a = Math.abs(v), dz = .06; return a < dz ? 0 : Math.sign(v) * Math.min(1, (a - dz) / .42); };
function curStyle() { if (A && A.cv) A.cv.style.cursor = !ST.mc && !TOUCH && G.st === 'play' ? 'crosshair' : ''; }
document.documentElement.addEventListener('mouseleave', () => { CUR.t = -1e9; });
function aim(dx, dy, k) { if (G.st !== 'play') return; G.aimT = 3; G.idle = 0; G.inT = G.t;
  if (!ST.free) { G.tw = clamp(G.tw - dx * k * 22 * ST.sens, -G.Wn + 4, G.Wn - 4); G.ty = clamp(G.ty - dy * k * 22 * ST.sens * (ST.inv ? -1 : 1), G.fln + 1.8, -9); return; } let o = wrapA(G.aimY - G.yaw) - dx * k * ST.sens; G.aimY = G.yaw + clamp(o, -1.4, 1.4); G.aimP = clamp(G.aimP - dy * k * ST.sens * (ST.inv ? -1 : 1), -1, 1); }
const wrapA = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
function lockPointer() { if (ST.mc && !TOUCH && performance.now() - lockErrT > 1200 && A && A.cv.requestPointerLock && document.pointerLockElement !== A.cv) { try { const r = A.cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } }
let hadLock = 0, lockT = 0, lockErrT = -1e9, lockErrs = 0, lockHint = 0; document.addEventListener('pointerlockchange', () => { if (A && document.pointerLockElement === A.cv) { hadLock = 1; lockT = performance.now(); lockErrs = 0; return; }
  if (hadLock && G.st === 'play' && performance.now() - lockT > 1500) togglePause(); hadLock = 0; });  // Esc while captured pauses; a lock the browser drops at once does not
document.addEventListener('pointerlockerror', () => { lockErrT = performance.now(); if (++lockErrs >= 3 && !lockHint) { lockHint = 1; hint('Click to capture the mouse again, or hold the left button and drag (or use WASD).', 4); } });
const pend = e => { if (e.pointerId === joyId) { joyId = -1; joyX = joyY = 0; joy.classList.add('hide'); } if (e.pointerId === glId) glId = -1; };
addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
addEventListener('mousedown', e => { if (e.button === 2) K.Mouse2 = 1; else { mouseDown = true; if (G.st === 'play' && A && !e.target.closest('button,select,input,label,.scr')) lockPointer(); } });
addEventListener('mouseup', e => { if (e.button === 2) K.Mouse2 = 0; else mouseDown = false; });
addEventListener('contextmenu', e => { if (G.st === 'play') e.preventDefault(); });
const bf = $('#bflare');
bf.addEventListener('pointerdown', e => { if (ST.ft) { flareTog = !flareTog; bf.classList.toggle('on', flareTog); e.preventDefault(); return; } flareTouch = true; bf.classList.add('on'); e.preventDefault(); auInit(); });
const fUp = () => { if (ST.ft) return; flareTouch = false; bf.classList.remove('on'); }; bf.addEventListener('pointerup', fUp); bf.addEventListener('pointerleave', fUp); bf.addEventListener('pointercancel', fUp);

// ------------------------------------------------------------------ UI flow
const scr = id => { for (const s of ['#menu', '#levels', '#how', '#sets', '#card', '#load', '#best', '#achs', '#shrine']) $(s).classList.toggle('hide', s !== id); $('#hud').classList.toggle('dim', !!id); $('#sdb').classList.toggle('hide', id !== '#menu'); if (typeof CV === 'object' && CV) CV.vis = id === '#menu'; const f = id && $(id + ' .back,' + id + ' #mplay'); if (f && !TOUCH) f.focus({ preventScroll: true }); };
function hudShow(v) { $('#hud').classList.toggle('hide', !v); }
let cdT = 0; const CARD = { t: 0, up: 1 };  // when the card opened, and whether every key held then has been released
function card(title, html, stars, btns, auto) { clearInterval(cdT); CARD.t = performance.now(); CARD.up = !Object.keys(K).some(k => K[k]); $('#card').classList.remove('runc');
  scr('#card'); $('#ct').textContent = title; $('#cs').innerHTML = glyph(html); $('#cst').innerHTML = stars ? pearlRow([...stars].filter(c => c === '◆').length, 3, 'big') : '';
  const cb = $('#cb'); cb.innerHTML = ''; for (const [l, f] of btns) { const b = document.createElement('button'); b.textContent = l; if (!cb.firstChild) b.className = 'gold'; b.onclick = () => { clearInterval(cdT); SFX.click(); auInit(); scr(null); f(); }; cb.appendChild(b); }
  const b0 = cb.firstChild; if (b0 && !TOUCH) b0.focus({ preventScroll: true });
  // auto-continue: the first button fires after `auto` seconds on the end card (the clock holds while the page is hidden); one tap cancels it
  if (auto && b0) { let n = auto; const lab = b0.textContent, sp = document.createElement('span'), cn = document.createElement('button'); sp.className = 'cdn'; b0.appendChild(sp); const upd = () => { sp.textContent = 'in ' + n; }; upd();
    cn.className = 'cnl'; cn.textContent = 'Stay on this screen'; cn.onclick = () => { clearInterval(cdT); SFX.click(); b0.textContent = lab; cn.remove(); }; cb.appendChild(cn);
    cdT = setInterval(() => { if (G.st !== 'end' || $('#card').classList.contains('hide')) { clearInterval(cdT); return; } if (document.hidden) return; if (--n <= 0) { clearInterval(cdT); b0.click(); } else upd(); }, 1000); }
}
function menu() { if (D && D.run && RUN.on) runBank('menu'); endlessSubmit(); G.st = 'menu'; metaUI(); hudShow(false); scr('#menu'); $('#mplays').textContent = 'Tide Run' + (PROG.best[RUNI] ? ' · best ' + PROG.best[RUNI] : ''); { const e = $('#mrushs'), nw = PROG.runs >= 1 && !PROG.rushSeen && !PROG.rushRuns; if (e) { e.textContent = nw ? 'NEW' : PROG.rushBest ? 'best ' + fmtM(PROG.rushBest) : 'how far?'; e.classList.toggle('new', nw); } }  // a one-time NEW after the first Tide Run $('#mlevs').textContent = PROG.pearls.slice(0, 3).reduce((a, b) => a + b, 0) + ' / 9 pearls';
  { const o = $('#mobj'); if (o) o.innerHTML = PROG.runs && RUNMETA && RUNMETA.objHTML ? RUNMETA.objHTML() : ''; }  // the run objectives, once you have run once
  if (typeof carShow === 'function') carShow(); }
// the Tide Shrine (runmeta.js): permanent run perks bought with Sand Dollars
function shrineOpen() { if (!RUNMETA || !RUNMETA.shrineHTML) return; scr('#shrine'); $('#shrine .back').onclick = () => { SFX.click(); menu(); }; const el = $('#shrb'); el.innerHTML = RUNMETA.shrineHTML(); if (RUNMETA.shrineBind) RUNMETA.shrineBind(el); }
function levels() {
  scr('#levels'); const el = $('#lvl'); el.innerHTML = ''; { const s = SWIM[META.sel], lb = $('#lsw'); lb.firstChild.innerHTML = 'Swimming as <b>' + s.n + ' · ' + (META.inkSel && META.ink ? 'Boiling Ink' : SKINS[META.sel][META.skin[META.sel] || 0]) + '</b> · change on the main menu'; lb.onclick = () => { SFX.click(); menu(); }; }
  DIVES.forEach((l, i) => { if (l.run) return; const b = document.createElement('button'), lock = i + 1 > PROG.unlocked; b.className = 'dv' + (lock ? ' lk' : '') + (l.free ? ' fr' : '') + (i === nextDive() ? ' nx' : '');
    b.innerHTML = l.free ? `<div class=dvn><i>${IC.wave}</i><b>${l.n}</b></div><span class=tg>${l.tag}</span><div class=sea>Today's sea<b>${SEA_NAME}</b>${SEA_DATE} · a new sea every day</div>`
      : `<div class=dvn><i>${i + 1}</i><b>${l.n}</b></div><span class=tg>${l.tag}</span>${i === nextDive() ? '<span class=nxt>PLAY CONTINUES HERE</span>' : ''}${pearlRow(PROG.pearls[i])}${lock ? `<span class=lkm>${IC.lock} Earn a pearl in dive ${i} first</span>` : `<div class=ln><span>Best</span><b>${PROG.best[i]}</b></div><div class=ln><span>Rings</span><b>${PROG.rtot[i] ? (PROG.rings[i] || 0) + ' / ' + PROG.rtot[i] : '–'}</b></div><div class=ln><span>Secrets</span><b>${PROG.secrets[i] || 0} / ${l.locks.length}</b></div>`}${diveDone(i) ? `<span class=cpb>${IC.star} COMPLETE</span>` : ''}`; if (!l.free && diveDone(i)) b.classList.add('cpl');
    b.onclick = () => { SFX.click(); auInit(); if (lock) { b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 240); return; } scr(null); startDive(i); }; el.appendChild(b); });
}
function togglePause() {
  if (G.st === 'play') { G.st = 'pause'; if (document.exitPointerLock && A && document.pointerLockElement === A.cv) document.exitPointerLock(); curStyle(); card('Paused', `<p>${D.rush ? 'Riptide · ' + fmtM(RUSH.m) + ' · gear ' + (RUSH.gear + 1) : D.run ? 'Tide Run · ' + G.score + ' points · zone ' + RUN.zone + ' · ' + fmt(RUN.light) + ' of light' : D.free ? D.n + ' · ' + SEA_NAME + '' : D.n + ' · ' + G.score + ' points · ' + fmt(DIVE_T - G.t) + ' left'}</p>` + (D.run && !D.rush && RUNMETA && RUNMETA.objHTML ? RUNMETA.objHTML() : '') + goalHTML(), '', [['Resume', () => { G.st = 'play'; lockPointer(); curStyle(); }], ['Settings', () => { scr('#sets'); }], [D.run ? 'Restart run' : 'Restart dive', () => startDive(G.di, 1)], ['Main menu', menu]]); }
  else if (G.st === 'pause') { scr(null); G.st = 'play'; lockPointer(); curStyle(); }
}
$('#bp').onclick = () => { SFX.click(); togglePause(); };
$('#mplay').onclick = () => { SFX.click(); auInit(); scr(null); startDive(RUNI); };  // PLAY is Tide Run; the dives live under DIVES
$('#mlev').onclick = () => { SFX.click(); auInit(); levels(); };
{ const b = $('#mrush'); if (b) b.onclick = () => { SFX.click(); auInit(); scr(null); if (!PROG.rushSeen) { PROG.rushSeen = 1; saveProg(); } startDive(RSHI); }; }
$('#mfree').onclick = () => { SFX.click(); auInit(); scr(null); startDive(DIVES.findIndex(d => d.free)); };
$('#msea').textContent = SEA_NAME.replace(/^The /, '');
$('#mhow').onclick = () => { SFX.click(); auInit(); scr('#how'); };
$('#mset').onclick = () => { SFX.click(); auInit(); profNote(); scr('#sets'); };
$('#mdly').onclick = () => { SFX.click(); auInit(); $('#dlyw').classList.add('open'); };
$('#mbest').onclick = () => { SFX.click(); auInit(); bestScreen(); };
$('#mach').onclick = () => { SFX.click(); auInit(); achScreen(); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { SFX.click(); if (G.st === 'pause') { G.st = 'play'; togglePause(); } else scr('#menu'); };
if (ST.inkm == null) ST.inkm = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 2 : 0;  // reduced motion: Boiling Ink stays still
const sim = $('#sim'); sim.value = String(ST.inkm); sim.onchange = () => { ST.inkm = +sim.value; LS.set('set', ST); };
const sq = $('#sq'), smu = $('#smu'), ssf = $('#ssf'), sse = $('#sse'), sin = $('#sin'), sgs = $('#sgs'), sft = $('#sft');
$('#stc').value = String(ST.tc || 0); $('#smc').value = String(ST.mc || 0); $('#smc').onchange = () => save(); sgs.value = String(ST.gs); sft.value = String(ST.ft); sq.value = ST.q; smu.value = ST.music; ssf.value = ST.sfx; sse.value = ST.sens; sin.checked = !!ST.inv;
const save = () => { ST.q = +sq.value; ST.music = +smu.value; ST.sfx = +ssf.value; ST.sens = +sse.value; ST.inv = sin.checked ? 1 : 0; ST.gs = +sgs.value || 1; ST.ft = +sft.value || 0; ST.tc = +$('#stc').value || 0; ST.mc = +$('#smc').value || 0; LS.set('set', ST); setVol(); $('#howctl').innerHTML = ctlHTML(); };
const spf = $('#spf'); spf.value = ST.prof || 'auto';
function profNote() { const p = LS.get('profAuto', null), cur = A && A.profile ? A.profile() : '…'; $('#spn').innerHTML = 'Running: <b>' + (cur === 'phone' ? 'Phone' : cur === 'pc' ? 'PC' : cur) + '</b>' + (PHONE_RES && !(ST.prof && ST.prof !== 'auto') ? ' · phone screen detected' : p ? ' · benchmark ' + p.ms + ' ms/frame → ' + (p.pick === 'phone' ? 'Phone' : 'PC') : ' · benchmark pending') + ' '; const b = document.createElement('button'); b.textContent = 'Re-test'; b.onclick = () => { LS.set('profAuto', null); location.reload(); }; $('#spn').appendChild(b); }
spf.onchange = () => { ST.prof = spf.value; LS.set('set', ST); $('#sqn').textContent = 'Device profile applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
sq.onchange = () => { ST.qUser = 1; save(); $('#sqn').textContent = 'Graphics change applies on reload. '; const b = document.createElement('button'); b.textContent = 'Reload now'; b.onclick = () => location.reload(); $('#sqn').appendChild(b); };
const pvU = () => { for (const [e, f] of [[smu, v => v > 0 ? Math.round(v * 100) + '%' : 'Off'], [ssf, v => v > 0 ? Math.round(v * 100) + '%' : 'Off'], [sse, v => '×' + v.toFixed(1)]]) e.nextElementSibling.textContent = f(+e.value); }; pvU();
smu.oninput = ssf.oninput = sse.oninput = () => { save(); pvU(); }; sin.onchange = sgs.onchange = sft.onchange = $('#stc').onchange = save;

// ------------------------------------------------------------------ simulation

function cut(k, why) { // fish k..n-1 scatter; lost keys swim back home
  if (k >= G.n) return; if (shellBlock()) return; if (D.run && MOD.cutHalf) k += (G.n - k) >> 1; onCut(); RE('cut', G.n - k); if (keyIn(0) >= k || keyIn(1) >= k || keyIn(2) >= k) pop('KEY LOST: it swam home', '#ffb0b0');
  loseKeys(k); const v = G.v, fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  const cf = D.rush ? .9 : .35, ln = D.rush && ROAD && ROAD.ahead ? ROAD.ahead(G.x, G.z, 6) : null, ox = ln ? ln.x - G.x : 0, oz = ln ? ln.z - G.z : 0, ol = Math.hypot(ox, oz) || 1, so = D.rush ? 4 : 0;
  const cx = D.rush ? RUSH.dir[0] + ox / ol * so / Math.max(v, 1) : fx, cz = D.rush ? RUSH.dir[1] + oz / ol * so / Math.max(v, 1) : fz;  // Riptide: shed fish ride the current forward, toward the open side
  for (let i = k; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], cx * v * cf + (Math.random() - .5) * 6, (Math.random() - .3) * 3, cz * v * cf + (Math.random() - .5) * 6, 0); }
  const lost = G.n - k; G.n = k; G.goldN = Math.min(G.goldN || 0, k); G.cuts++; G.cutEv++; G.cutCd = D.run && why === 'hard' ? 2 : .8; if (G.streak) setTimeout(() => pop('streak lost', '#ff9ce8'), 350); G.streak = 0; G.hurtT = .45;
  if (D.run) { if (G.t - RUN.cutSfx > 1.5) { RUN.cutSfx = G.t; SFX.cut(); }
    const p = RUN.cutPop; if (p && G.t - RUN.cutT < 3 && p.t > 0 && p.e.textContent.startsWith('✂')) { RUN.cutSum += lost; p.e.firstChild.textContent = '✂ −' + RUN.cutSum; p.t = 1.4; } else { RUN.cutSum = lost; RUN.cutPop = popShow('✂ TAIL CUT  −' + lost, '#ff9ce8', 1); } RUN.cutT = G.t; }
  else { SFX.cut(); pop('✂ TAIL CUT  −' + lost + (G.streak ? '' : ''), '#ff9ce8', 1); } tutEvent('cut');
}
function cashIn(m) {
  const n = G.n; if (n === 0) { SFX.empty(); return; }
  loseKeys(0);
  const dash = SWI === 2 && G.dashWin, dm = dash ? 1.5 : 1;  // Sailfin: a ring passed during a Dash pays x1.5 (x3 on gold)
  const ng = D.run ? n + Math.min(G.goldN || 0, n) : n; G.goldN = 0;  // golden-shoal fish count double in the payout
  const sm = 1 + .5 * Math.min(G.streak, stkCap()), val = Math.round(ng * (ng + 1) / 2 * m * dm * sm * zm()); G.score += val; G.streak++; G.cash++; G.biggest = Math.max(G.biggest, n);  // zm: Tide Run zone multiplier (1 elsewhere)
  for (let i = 0; i < n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], (Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4, 1); }
  G.n = 0; SFX.cash(n, m); if (D.run) pop('+' + val + (m > 1 ? '  ×' + m : dash ? '  DASH' : sm > 1 ? '  streak' : ''), m > 1 ? '#ffd24a' : '#fff1b8');  // runs: the total, multipliers folded in, at most one tag
  else pop('+' + val + (m * dm > 1 ? '  ×' + m * dm : '') + (dash ? ' DASH' : '') + (sm > 1 ? '  streak ×' + sm : ''), m > 1 ? '#ffd24a' : '#fff1b8'); onCash(n, val, m, dash); tutEvent(G.streak >= 2 ? 'streak' : 'cash');
  if (D.run && RUN.on) { RUN.cashN++; RUN.rings++; const g = lightGain(n, m, MOD, RUN.beat === 'rest' || RUN.beat === 'rest2'); RUN.light = Math.min(RUN.lightMax, RUN.light + g); RUN.gain = g; RUN.gainT = 1.8; RUN.grace = 0;  // the sun lifts along its arc
    RE('cash', n); if (m >= 2) RE('cashGold', n); if (RUN.first && RUN.cashN === 1) hint('Rings lift the sun. Keep it up to keep swimming.', 5, 1);
    return; }
  const T = D.T; let p = 0; for (let i = 0; i < 3; i++) if (G.score >= T[i]) p = i + 1; if (p > G.pearls) { for (let i = G.pearls; i < p; i++) SFX.pearl(i); G.pearls = p; pop('◆ pearl ' + p, '#ffe680', 1); } checkComplete();
}
function endlessUpdate() { const k = Math.floor(G.x / CELL) + ',' + Math.floor(G.z / CELL); if (k === cellKey) return; const g = buildGMAP(G.di, G.x, G.z); A.content(g); if (!D.rush) freeJellies(G.x, G.z); if (D.run) runCells(); }
function step(dt) {
  if (D.free && G.st === 'play') endlessUpdate();
  G.violet = (D.free && !D.run) || keyIn(1) >= 0; G.cyan = keyIn(0) >= 0;  // jellies sting in Tide Run
  G.t += dt; G.hurtT = Math.max(0, G.hurtT - dt); G.stun = Math.max(0, G.stun - dt);
  // input
  let tx = joyX + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ty = joyY * (ST.inv ? -1 : 1) + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
  const flare = ST.ft ? !!flareTog : !!(K.Space || K.ShiftLeft || K.ShiftRight || K.Mouse2 || flareTouch);
  const pitchNow = Math.atan2(G.vy, Math.max(G.v, 1)), cur = curOn();
  if (cur) { tx = clamp(tx + curAx(CUR.x) * ST.sens, -1, 1); ty = clamp(ty - curAx(CUR.y) * ST.sens * (ST.inv ? -1 : 1), -1, 1); G.idle = 0; }
  if (Math.abs(tx) > .05 || Math.abs(ty) > .05) { G.aimY = G.yaw; G.aimP = pitchNow; G.aimT = 0; G.idle = 0; G.inT = G.t; }
  else { G.idle += dt;
    if (!mouseDown && glId < 0 && !(A && document.pointerLockElement === A.cv)) { const kk = Math.exp(-dt * 1.4); G.aimY = G.yaw + wrapA(G.aimY - G.yaw) * kk; G.aimP *= kk; }
    const dyaw = wrapA(G.aimY - G.yaw); tx = clamp(-dyaw * 2.4, -1, 1); ty = clamp((G.aimP - pitchNow) * 4.5, -1, 1); G.aimT = Math.max(0, G.aimT - dt); }
  if (AUTO) { const r = autopilot(); tx = r[0]; ty = r[1]; G.aimY = G.yaw; G.aimP = pitchNow; }
  // idle assist: after 2 s with no input at all, curve gently toward the nearest free fish (or, with a long tail, the next ring) and away from the
  // edge, reusing the autopilot's targeting at low strength. G.idle is zeroed by any key, stick, drag or mouse aim, so input overrides it at once
  else if (G.idle > 2 && !cur && !mouseDown && glId < 0 && joyId < 0 && (!D.free || D.run)) { const a = Math.min(1, (G.idle - 2) / 1.5) * .55, afk = rushAfk(), r = afk ? rushDirSteer() : autopilot(12, D.run && !D.rush && G.t - (G.inT == null ? -1e9 : G.inT) > 45), ah = D.rush && !afk ? Math.min(a, RUSH.idleH * clamp((40 - rushIn()) / 15, 0, 1)) : a, av = D.rush ? (rushIn() > 40 ? 0 : RUSH.idleV) : a; tx += (r[0] - tx) * ah; ty += (r[1] - ty) * av; G.assist = a; }  // a truly AFK Tide Run gathers fish but never cashes in: the sun sets  // Riptide: the line's height strongly (bars), its side weakly: hands-off is not a strategy
  else G.assist = 0;
  { // hands-off only: with no steering input for a moment (no keys, stick, drag or mouse aim) and a level aim, lift gently over rising
    // terrain and rock ahead, so a swimmer left alone never presses into a wall. Any input fades it out quickly; it never fights the player.
    const nearMouth = GROT.some(g => Math.hypot(G.x - g.pts[0][0], G.z - g.pts[0][2]) < 35 || Math.hypot(G.x - g.pts[1][0], G.z - g.pts[1][2]) < 35) || CSYS.some(C => C.ents.some(e => Math.hypot(G.x - e[0], G.z - e[1]) < 35));
    const handsOff = !D.rush && G.idle > 3 && G.aimT <= 0 && !mouseDown && glId < 0 && joyId < 0 && Math.abs(G.aimP || 0) < .12 && !nearMouth; let need = 0;  // never near a grotto mouth or a sinkhole
    if (handsOff && G.y > topY(G.x, G.z) - 2) { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
      for (const d of [4, 8, 13]) { const x = G.x + fx * d, z = G.z + fz * d, c = Math.min(sdf(x, G.y, z), G.y - topY(x, z) - 1); need = Math.max(need, clamp((4.5 - c) / 3.5, 0, 1)); } }
    G.lift = (G.lift || 0) + (need - (G.lift || 0)) * (1 - Math.exp(-dt * (handsOff ? 3 : 7))); if (G.lift > .02) ty = Math.max(ty, G.lift); }
  tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1);
  let flr = flare; if (SWI === 2) { if (flare && !G.dashHeld && G.dashCd <= 0) { G.dashT = .5; G.dashCd = 5 * cdm(); SFX.flare(); } G.dashHeld = flare; flr = false; if (ST.ft) flareTog = false; }  // the Sailfin's button is DASH
  if (flr && !G.flare) SFX.flare(); G.flare = flr ? 1 : 0;
  // speed and turning (greed widens your lines); the Shellback hovers to a near-stop and turns on the spot
  const hS = SWI === 1 ? .3 : .55, hR = SWI === 1 ? .2 : .35;
  let vT = sp() * (G.flare ? hS : 1) * (G.stun > 0 ? .55 : 1) * (G.dashT > 0 ? 1.8 : 1);
  if (D.rush) vT = (rushSp() + (G.dashT > 0 ? 4 : 0)) * (G.flare ? hS : 1) * (G.stun > 0 ? .55 : 1); G.v += (vT - G.v) * (1 - Math.exp(-dt * (G.dashT > 0 ? 10 : 2.2)));  // Riptide: speed from the canyon gear, the tail doesn't add; Dash +4 m/s
  const Rt = (6 + 14 * clamp((G.v - 13) / 14, 0, 1)) * (G.flare ? hR : 1) * (SWI === 2 && G.v > 25 ? 1.2 : 1);
  G.turn += (tx - G.turn) * (1 - Math.exp(-dt * 8)); G.yaw -= G.turn * G.v / Rt * dt;  // positive turn = toward screen right
  G.climb += (ty - G.climb) * (1 - Math.exp(-dt * 8)); G.vy = G.climb * Math.max(7.5, G.v * .75);
  const px = G.x, py = G.y, pz = G.z;
  G.x += Math.sin(G.yaw) * G.v * dt; G.z += Math.cos(G.yaw) * G.v * dt; G.y += G.vy * dt;
  if (D.rush && RUSH.pull > 0 && rushIn() > 40) { RUSH.pull -= dt; const e = .6, h0 = hardDist(G.x, G.y, G.z); if (h0 < 2) { const gx = hardDist(G.x + e, G.y, G.z) - hardDist(G.x - e, G.y, G.z), gy2 = hardDist(G.x, G.y + e, G.z) - hardDist(G.x, G.y - e, G.z), gz = hardDist(G.x, G.y, G.z + e) - hardDist(G.x, G.y, G.z - e), gl = Math.hypot(gx, gy2, gz) || 1, k = 6 * dt; G.x += gx / gl * k; G.y += gy2 / gl * k; G.z += gz / gl * k; } }  // AFK: only pushed clear of the obstacle
  else if (D.rush && RUSH.pull > 0 && ROAD && ROAD.ahead) { RUSH.pull -= dt; const P2 = ROAD.ahead(G.x, G.z, 10); if (P2) { const k = Math.min(1, dt * 4); G.x += (P2.x - G.x) * k; G.z += (P2.z - G.z) * k; if (P2.y != null) G.y += (P2.y - G.y) * k; } }  // a hit eases you back onto the racing line
  if (D.rush) { const d = rushDir(), ry = Math.atan2(d[0], d[1]), rel = wrapA(G.yaw - ry), lim = 50 * Math.PI / 180;
    if (Math.abs(rel) > lim) { const k = Math.min(1, dt * 1.5); G.yaw -= (rel - Math.sign(rel) * lim) * k; G.aimY -= wrapA(G.aimY - G.yaw) * k; }
    const need = .6 * G.v - Math.cos(wrapA(G.yaw - ry)) * G.v; if (need > 0) { G.x += d[0] * need * dt; G.z += d[1] * need * dt; } }
  if (D.run && HAZ && HAZ.push) { const pv = HAZ.push(); if (pv) { G.x += pv[0] * dt; G.y += pv[1] * dt; G.z += pv[2] * dt; } }  // currents and geysers
  // the edge of the world: a soft current turns you back
  const rw = Math.hypot(G.x, G.z); if (rw > WR) { G.x *= WR / rw; G.z *= WR / rw; const inw = Math.atan2(-G.x, -G.z); G.yaw += wrapA(inw - G.yaw) * Math.min(1, dt * 1.5); G.aimY = G.yaw; if (!G.edgeT) { G.edgeT = 1; hint('A strong current turns you back: this is the edge of the dive.', 3); } } else if (rw < WR - 30) G.edgeT = 0;
  // locked grotto mouths
  for (const gt of GROT) { if (gt.open) continue; const lr = gt.lr || 9; let hit = null;
    if (gt.mouths && (gt.mouths[0] || gt.mouths[1])) { for (const M of gt.mouths) { if (!M) continue; const dx = G.x - M.p[0], dy = G.y - M.p[1], dz = G.z - M.p[2], s = dx * M.n[0] + dy * M.n[1] + dz * M.n[2], rad = Math.hypot(dx - M.n[0] * s, dy - M.n[1] * s, dz - M.n[2] * s);
        if (s > -3 && s < 16 && rad < M.r + 1.5) { hit = { M, s }; break; } } }
    else { const m1 = gt.pts[1], m4 = gt.pts[4], d1 = Math.hypot(G.x - m1[0], G.y - m1[1], G.z - m1[2]), d4 = Math.hypot(G.x - m4[0], G.y - m4[1], G.z - m4[2]); if (Math.min(d1, d4) <= lr) hit = { m: d1 < d4 ? m1 : m4 }; }
    if (!hit) continue;
    const need = gt.lock === 1 ? 0 : gt.lock === 2 ? 2 : 1, ki = keyIn(need);
    if (gt.lock === 3) continue;  // jelly-guarded mouths are open; the jellies are the lock
    if (hit.M && ki < 0 && hit.s < -.7) continue;  // not touching the door yet
    if (ki >= 0) { gt.open = true; gt.openT = G.t; onGrotto(gt.lock); if (gt.lock === 2) { tone(70, 40, 1.4, .35, 'sawtooth'); tone(110, 55, 1.2, .2, 'triangle'); } else tone(300, 900, .9, .12, 'sine'); if (gt.lock === 2) { KEYS[TT[ki] - 1].taken = 2; dropTail(ki); } SFX.pearl(1); pop(gt.lock === 2 ? 'THE DOOR OPENS' : 'THE VEIL LIFTS', '#9ff', 1); }
    else { if (hit.M) { const k = hit.s + .9, n = hit.M.n; G.x -= n[0] * k; G.y -= n[1] * k; G.z -= n[2] * k; }  // back out to just in front of the door
      else { const m = hit.m, ox = G.x - m[0], oy = G.y - m[1], oz = G.z - m[2], l = Math.hypot(ox, oy, oz) || 1; G.x = m[0] + ox / l * (lr + .2); G.y = m[1] + oy / l * (lr + .2); G.z = m[2] + oz / l * (lr + .2); }
      G.yaw += Math.PI * .8; G.aimY = G.yaw; G.stun = .4;
      if (!gt.toldT || G.t - gt.toldT > 4) { gt.toldT = G.t; tone(160, 90, .3, .3, 'triangle'); hint(gt.lock === 2 ? 'A sealed stone door. Carry a GOLD key fish in your tail and fly into it.' : 'A dark veil. Carry a CYAN key fish to lift it.', 4); } } }
  // the ring magnet (not for an AFK Tide Run swimmer on idle assist, who should not cash in by accident)
  if (!(D.run && !D.rush && G.assist > 0 && G.t - (G.inT == null ? -1e9 : G.inT) > 45)) { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); for (const R of RINGS) { if (R.gone || R.off || (R.grotto && !R.grotto.open)) continue; const den = fx * R.nx + fz * R.nz; if (Math.abs(den) < .35) continue; const t = ((R.x - G.x) * R.nx + (R.z - G.z) * R.nz) / den; if (t < 0 || t > 22) continue;
      const tt = t / Math.max(G.v, 1), ox = G.x + fx * t - R.x, oy = G.y + G.vy * tt - R.y, oz = G.z + fz * t - R.z, off = Math.hypot(ox, oy, oz); if (off > R.rad * 2.2 || off < .3) continue;
      const k = Math.min(1, Math.min(1, dt * 1.6) * (1 - t / 26) * (D.run ? MOD.ringMag : 1)); G.x -= ox * k; G.y -= oy * k; G.z -= oz * k; break; } }
  const fl = gy(G.x, G.z);
  const d0 = sdf(G.x, G.y, G.z); if (d0 < 1.5) { const e = .8, gx = sdf(G.x + e, G.y, G.z) - sdf(G.x - e, G.y, G.z), gy = sdf(G.x, G.y + e, G.z) - sdf(G.x, G.y - e, G.z), gz = sdf(G.x, G.y, G.z + e) - sdf(G.x, G.y, G.z - e), gl = Math.hypot(gx, gy, gz) || 1;
    const pu = (1.5 - d0) * (d0 < 0 ? 1 : Math.min(1, dt * 14)); G.x += gx / gl * pu; G.y += gy / gl * pu; G.z += gz / gl * pu; }
  if (D.free && ISL.length && fl > G.y - .5) { // an island's cliff rises above the swim ceiling: slide off it sideways, downhill
    const gx2 = gy(G.x + 3, G.z) - gy(G.x - 3, G.z), gz2 = gy(G.x, G.z + 3) - gy(G.x, G.z - 3), gl2 = Math.hypot(gx2, gz2) || 1, k2 = Math.min(fl - G.y + 1, 6) * Math.min(1, dt * 8); G.x -= gx2 / gl2 * k2; G.z -= gz2 / gl2 * k2; }
  else if (G.y < fl + 1.6 && d0 < -2.5) G.y += Math.min(fl + 1.6 - G.y, 20 * dt); if (G.y > -8) G.y = -8; if (G.y < -60) G.y = -60;
  G.warn = 0; { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); for (let i = 1; i <= 4; i++) { const t = i * .3, x2 = G.x + fx * G.v * t, y2 = G.y + G.vy * t, z2 = G.z + fz * G.v * t; if (hardDist(x2, y2, z2) < 1.2) { G.warn = t; G.wx = x2; G.wy = y2; G.wz = z2; break; } } }
  if (G.warn && !G.warnS) { G.warnS = 1; tone(1200, 900, .12, .06, 'square'); tutEvent('warn'); } else if (!G.warn) G.warnS = 0;
  if (D.run && RUN.on) { if (HAZ && HAZ.step) HAZ.step(dt); runStream(dt); }
  after(dt, px, py, pz);
}
function after(dt, px, py, pz) {
  const mv = Math.hypot(G.x - px, G.y - py, G.z - pz); G.dist += mv; crumbPush(px, py, pz, G.x, G.y, G.z);
  // the whale roams in a wide circle (in the night dive it carries a x3 ring on its back)
  G.whth += dt * (D.whale ? 6.5 : 3.5) / (230 * (D.free ? 1 : WR / 440)); if (D.free) { G.wcx = (G.wcx || 0) + (G.x - (G.wcx || 0)) * Math.min(1, dt * .05); G.wcz = (G.wcz || 0) + (G.z - (G.wcz || 0)) * Math.min(1, dt * .05); } const wr2 = (230 + 40 * Math.sin(G.whth * 2.3)) * (D.free ? 1 : WR / 440), wx = Math.cos(G.whth) * wr2 + (D.free ? G.wcx : 0), wz = Math.sin(G.whth) * wr2 + (D.free ? G.wcz : 0), wy = D.whale || G.bonusOn ? Math.min(-12, gy(wx, wz) + 14) : -6;  // in the bonus phase the whale dives to ring height so the ring rides on its back
  G.wdx = -Math.sin(G.whth); G.wdz = Math.cos(G.whth); G.whx = wx; G.whz = wz; G.why += (wy - G.why) * Math.min(1, dt);
  if (D.free) { whalesFree(dt); mantasFree(dt); }
  // bonus ring: once every ring of the dive is used and the sun is still up, a x2 ring rides on the whale; 15 s after one is used the next appears
  if (!D.free && G.st === 'play') { let B = RINGS.find(R => R.bonus);
    if (B && B.gone && G.t - B.gone > 1.3) { RINGS.splice(RINGS.indexOf(B), 1); G.bonusNext = B.gone + 15; B = null; }
    if (!B && !G.bonusOn && !RINGS.some(R => !R.gone && !R.off)) { G.bonusOn = 1; G.bonusNext = Math.max(G.bonusNext, G.t + 3); }  // give the whale a moment to come down
    if (!B && G.bonusOn && G.t >= G.bonusNext && DIVE_T - G.t > 8 && !RINGS.some(R => !R.gone && !R.off)) { B = { x: G.whx, y: G.why + 5.5, z: G.whz, nx: G.wdx, ny: 0, nz: G.wdz, rad: 3.4, m: 2, bonus: 1 }; RINGS.push(B);
      pop('BONUS RING ON THE WHALE  ×2', '#ffd24a', 1); tone(660, 990, .5, .15, 'sine'); if (!G.bonusTold) { G.bonusTold = 1; hint('Every ring is used: a bonus ×2 ring now rides on the whale, and a new one appears 15 s after each cash-in there. Follow the arrow.', 6); } }
    if (B && !B.gone) { B.x = G.whx; B.z = G.whz; B.nx = G.wdx; B.nz = G.wdz; ringKeep(B, G.why + 5.5); } }
  if (D.whale) { const R = RINGS.find(R => R.m === 3); if (R) { R.x = G.whx; R.z = G.whz; R.nx = G.wdx; R.nz = G.wdz; ringKeep(R, G.why + 5.5); }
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
  for (const C of CSYS) if (!C.told && Math.hypot(C.ex - G.x, C.ez - G.z) < 60) { C.told = 1; TOLD.add(Math.round(C.ex) + ',' + Math.round(C.ez)); pop(C.n.toUpperCase(), '#9fe', 1); }
  for (const M of MARKS) if (!M.told && Math.hypot(M.x - G.x, M.z - G.z) < 70) { M.told = 1; TOLD.add(Math.round(M.x) + ',' + Math.round(M.z)); pop(MKN[M.kind], '#ffe9c0', 1); }
  for (const gt of GROT) { const dm = Math.hypot(gt.x - G.x, gt.z - G.z); if (dm < 160 && !gt.seen) { gt.seen = 1; SEEN.add(Math.round(gt.x) + ',' + Math.round(gt.z)); }
    if (gt.pearl) { const [cx, cy, cz] = gt.pp; if (Math.hypot(cx - G.x, cy - G.y, cz - G.z) < 3.5) { gt.pearl = false; G.secrets++; onSecret(); G.score += 500; SFX.win(); pop('SECRET PEARL  +500', '#fff', 1); } } }
  // head against hard things: the whole tail is cut and you bounce
  let hd = hardDist(G.x, G.y, G.z); const hdI = HDI; G.grazeCd = Math.max(0, G.grazeCd - dt);
  { const sl = Math.hypot(G.x - px, G.y - py, G.z - pz); if (sl > 1.2) { const ns = Math.min(10, Math.ceil(sl / 1.2)); for (let q = 1; q < ns; q++) { const u = q / ns; hd = Math.min(hd, hardDist(px + (G.x - px) * u, py + (G.y - py) * u, pz + (G.z - pz) * u)); } } }  // swept: fast swimmers can't tunnel through gates
  if (hd < 2.2 && hd >= .7) { if (hd < G.graze) G.gzId = hdI; G.graze = Math.min(G.graze, hd); } else if (hd >= 2.2 && G.graze < 2.2) { if (G.grazeCd <= 0 && G.cutCd <= 0 && G.n < MAXT && G.v >= 10 && G.t - (GZ.has(G.gzId) ? GZ.get(G.gzId) : -99) > 10) { GZ.set(G.gzId, G.t); const t = G.n * 3; TF[t] = G.x; TF[t + 1] = G.y; TF[t + 2] = G.z; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; G.grazes++; SFX.join(G.n); pop('GRAZE +1', '#9ff', 1); tone(1400, 1800, .08, .06, 'sine'); G.grazeCd = 1; tutEvent('graze'); onGraze();
      if (D.run && RUN.on) { for (let q = 0; q < MOD.graze2 && G.n < MAXT; q++) { const t2 = G.n * 3; TF[t2] = G.x; TF[t2 + 1] = G.y; TF[t2 + 2] = G.z; TT[G.n] = 0; TJ[G.n] = G.t; G.n++; } RUN.light = Math.min(RUN.lightMax, RUN.light + LIGHT.graze); RE('graze'); } } G.graze = 99; }
  // Riptide: pressing on into one obstacle is ONE hit. The same obstacle (HDI) can't hit again until the swimmer has been 2 m clear of it;
  // meanwhile it is eased off toward the racing line (the forward carry would otherwise hold it on the panel, a hit every grace period)
  let same = D.rush && hdI === RUSH.hitId && !RUSH.clear; if (D.rush) { if (hd >= 2) { RUSH.clear = 1; RUSH.cT = 0; } else if (same && hd < .9) { RUSH.pull = Math.max(RUSH.pull, .4); if ((RUSH.cT = (RUSH.cT || 0) + dt) > 3) { RUSH.clear = 1; RUSH.cT = 0; same = false; } } }  // still pinned on it after 3 s: that is a new hit
  if (G.stun <= 0 && hd < .7 && !same) { G.graze = 99; const lost = G.n; if (D.rush) { RUSH.hitId = hdI; RUSH.clear = 0; if (rushHit('crash')) return; } else if (lost) cut(0, 'hard'); else { G.streak = 0; } SFX.ram(); G.stun = .7; G.hurtT = .6; if (ST.free) { G.yaw += Math.PI * .5 * (Math.random() < .5 ? -1 : 1) * .5; G.x = px; G.y = py; G.z = pz; } else { G.wv = (G.wv > 0 ? -1 : 1) * 5; } }
  // the tail swims along your trail
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  for (let i = 0; i < G.n; i++) { trailAt(1.8 + i * .85, TP); const o = i * 3, ph = G.wt * 3 + i * .7, r = .25 + .1 * Math.sin(i * 1.3);
    const tx2 = TP[0] + Math.cos(ph) * r * fz, ty2 = TP[1] + Math.sin(ph * 1.3) * r, tz2 = TP[2] - Math.cos(ph) * r * fx, k = 1 - Math.exp(-dt * 14);
    TF[o] += (tx2 - TF[o]) * k; TF[o + 1] += (ty2 - TF[o + 1]) * k; TF[o + 2] += (tz2 - TF[o + 2]) * k; }
  // cuts: hard objects or your own head touching the tail
  G.cutCd = Math.max(0, G.cutCd - dt);
  for (let i = 0; i < G.n && G.cutCd <= 0; i++) { const o = i * 3, x = TF[o], y = TF[o + 1], z = TF[o + 2];
    { const a = G.t - TJ[i]; if (a >= 0 && a < 1.4) continue; }  // a fish that just joined is still swimming to its place in the tail
    if (hardDist(x, y, z) < .35) { cut(i, 'hard'); break; }
    if (i >= 8 && Math.abs(x - G.x) < 1.1 && Math.abs(z - G.z) < 1.1 && Math.hypot(x - G.x, y - G.y, z - G.z) < .95) { cut(i); break; } }
  // gather wild fish (a gift can widen the catch radius in runs)
  const cr = 3.3 * (D.run ? MOD.catchR : 1);
  for (let i = 0; i < nW; i++) { if (WS[i] > 0) { WS[i] -= dt; if (WS[i] <= 0) { const o = i * 4; if (G.bonusOn || Math.hypot(WF[o] - G.x, WF[o + 2] - G.z) < 30) WS[i] = 1; } continue; }  // no respawns once every ring is used
    const o = i * 4, dx = WF[o] - G.x, dy = WF[o + 1] - G.y, dz = WF[o + 2] - G.z; if (Math.abs(dx) > cr + .1 || Math.abs(dz) > cr + .1) continue; if (D.run && HAZ && HAZ.hidesFish && HAZ.hidesFish(WF[o], WF[o + 1], WF[o + 2])) continue;
    if (dx * dx + dz * dz + dy * dy * .5 < cr * cr && G.n < MAXT && !(D.rush && RUSH.hits && G.t - RUSH.lastCatch < RUSH.catchGap)) { if (D.rush) RUSH.lastCatch = G.t; const t = G.n * 3; TF[t] = WF[o]; TF[t + 1] = WF[o + 1]; TF[t + 2] = WF[o + 2]; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; G.biggest = Math.max(G.biggest, G.n); WS[i] = 32; if (WGF[i]) G.goldN = (G.goldN || 0) + 1; if (D.rush) { RUSH.fish++; RUSH.bonus++; } SFX.join(G.n); onFish(); RE('fish'); tutEvent('join'); } }
  looseTick(dt);
  // rings: crossing the ring plane inside its radius cashes in
  for (let r = 0; r < RINGS.length; r++) { const R = RINGS[r]; if (R.gone || R.off) continue; const s0 = (px - R.x) * R.nx + (pz - R.z) * R.nz, s1 = (G.x - R.x) * R.nx + (G.z - R.z) * R.nz;
    if ((s0 < 0) !== (s1 < 0)) { const u = s0 / (s0 - s1), ix = px + (G.x - px) * u - R.x, iy = py + (G.y - py) * u - R.y, iz = pz + (G.z - pz) * u - R.z; if (Math.hypot(ix, iy, iz) < R.rad + .3) { R.used = G.t + 4; if (D.rush) { R.gone = G.t; RUSH.rings++; RUSH.bonus += 50; pop('+50 GATE', '#ffd24a'); tone(880, 1320, .25, .1, 'sine'); continue; }  // Riptide: rings are bonus gates, the shoal stays
      if (G.n > 0) { R.gone = G.t; ringFilled(); if (R.cave) DE('cavering'); } cashIn(R.m); }; } }
  if (D.run && RUN.on && G.st === 'play') { if (D.rush) rushTick(dt); else runLight(dt); }
  // sunset
  if (D.free) return;
  if (!G.warned && DIVE_T - G.t < 30) { G.warned = 1; SFX.warn(); hint('The sun is setting: 30 seconds. Cash in!', 3); }
  if (G.t >= DIVE_T) finish();
}
// loose fish: re-catchable for 2.5 s (a gift can stretch it), only while playing; flyers swim up to the whale (also behind the Retry overlay)
function looseTick(dt) { const lw = 2.5 * lwin(), cat = G.st === 'play';
  for (let i = nL - 1; i >= 0; i--) { const o = i * 8; LF[o + 6] += dt;
    if (LF[o + 7] === 0) { const dr = Math.exp(-dt * 1.6); if (D.rush) { const cv = .9 * G.v; LF[o + 3] = RUSH.dir[0] * cv + (LF[o + 3] - RUSH.dir[0] * cv) * dr; LF[o + 4] *= dr; LF[o + 5] = RUSH.dir[1] * cv + (LF[o + 5] - RUSH.dir[1] * cv) * dr; } else { LF[o + 3] *= dr; LF[o + 4] *= dr; LF[o + 5] *= dr; } LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt;
      if (LF[o + 6] > lw) { killLoose(i); continue; }
      const dx = LF[o] - G.x, dy = LF[o + 1] - G.y, dz = LF[o + 2] - G.z; if (dx * dx + dy * dy + dz * dz < 2.8 * 2.8 && G.n < MAXT && cat && !(D.rush && LF[o + 6] < RUSH.looseLock)) { const t = G.n * 3; TF[t] = LF[o]; TF[t + 1] = LF[o + 1]; TF[t + 2] = LF[o + 2]; TT[G.n] = 0; TJ[G.n] = G.t, G.n++; SFX.join(G.n); killLoose(i); } }
    else { const dx = G.whx - LF[o], dy = G.why - LF[o + 1], dz = G.whz - LF[o + 2], l = Math.hypot(dx, dy, dz) + 1e-3, s = Math.min(30, 6 + LF[o + 6] * 10);
      LF[o + 3] += (dx / l * s - LF[o + 3]) * Math.min(1, dt * 2); LF[o + 4] += (dy / l * s - LF[o + 4]) * Math.min(1, dt * 2); LF[o + 5] += (dz / l * s - LF[o + 5]) * Math.min(1, dt * 2);
      LF[o] += LF[o + 3] * dt; LF[o + 1] += LF[o + 4] * dt; LF[o + 2] += LF[o + 5] * dt; if (l < 3 || LF[o + 6] > 9) killLoose(i); } }
}
// test autopilot: follow the centre line, drift toward fish ahead
function autopilot(ringN, noRing) {  // ?auto: follows fish strings, hops to the next string ahead, and takes a long tail through a ring
  if (D.rush) return rushPilot();
  let tx = G.x + Math.sin(G.yaw) * 20, ty = gy(G.x, G.z) + 10, tz = G.z + Math.cos(G.yaw) * 20, best = 1e9, ring = null; if (Math.hypot(G.x, G.z) > WR - 40) { tx = 0; tz = 0; }
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), R = !noRing && (G.n >= (ringN || +Q.get('autoring') || 16) || (D.run && (RUN.light < 25 || RUN.grace > 0) && G.n >= 3)) && (!D.free || D.run) ? nextRing() : null;  // ?autoring=N: tail length the autopilot cashes in at
  // Tide Run with the road: fish behind (along the road) are ignored, and a long tail or a stray far off the road heads down the road,
  // where the rings are; otherwise the swimmer circles the respawning fish near the start for ever
  const rd = D.run && ROAD && ROAD.seg ? ROAD.seg(G.x, G.z) : null, rdx = rd && rd.dir ? rd.dir[0] : 0, rdz = rd && rd.dir ? rd.dir[1] : 0, P0 = rd && ROAD && ROAD.ahead && (rd.d > 80 || (R && G.n >= (ringN || 16))) ? ROAD.ahead(G.x, G.z, 60) : null;
  if (R && Math.hypot(R.x - G.x, R.z - G.z) < 140) { tx = R.x; ty = R.y; tz = R.z; ring = R; }
  else if (P0) { tx = P0.x; tz = P0.z; ty = P0.y != null ? P0.y : Math.min(-10, gy(tx, tz) + 10); }
  else { for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, f = dx * fx + dz * fz; if (f < 3 || f > 22 || dx * rdx + dz * rdz < -5) continue; const d = dx * dx + dz * dz; if (d < best) { best = d; tx = WF[o]; ty = WF[o + 1]; tz = WF[o + 2]; } }
    if (best > 1e8) for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / Math.max(d, 1); if (d > 110 || f < .35 || dx * rdx + dz * rdz < -5) continue; const sc = d * (1.6 - f); if (sc < best) { best = sc; tx = WF[o]; ty = WF[o + 1]; tz = WF[o + 2]; } }
    if (best > 1e8 && D.run && ROAD && ROAD.ahead) { const P2 = ROAD.ahead(G.x, G.z, 60); if (P2) { tx = P2.x; tz = P2.z; ty = P2.y != null ? P2.y : Math.min(-10, gy(tx, tz) + 10); } } }  // nothing to catch: follow the tide road
  // rings: come in along the ring's axis. Off the axis, aim at a point 25 m out on the near side first (aiming straight at the centre
  // from the side only orbits the ring)
  if (ring) { const nx = ring.nx, nz = ring.nz, ax0 = G.x - ring.x, az0 = G.z - ring.z, sa = ax0 * nx + az0 * nz, lat = Math.abs(ax0 * nz - az0 * nx);
    // the side is kept per ring (it flips only once the swimmer is clearly round the other side), and the approach point must be open water:
    // in a cave chamber the flip-flopping side, or a point inside the wall, pinned the assist in place
    if (ring !== G.apR) G.apT = G.t; if (ring !== G.apR || sa * G.apS < -15) { G.apR = ring; G.apS = sa >= 0 ? 1 : -1; }
    if (G.t - G.apT > 25) { ring.used = G.t + 30; G.apR = null; }  // 25 s on one ring without crossing it: give up on it for 30 s (nextRing skips it)
    if (lat > ring.rad * (Math.abs(sa) > 6 ? .6 : 1)) { const k = Math.max(12, Math.min(25, Math.abs(sa) + 6)), open = sg => sdf(ring.x + nx * sg * k, ring.y, ring.z + nz * sg * k) > 2.5 && hardDist(ring.x + nx * sg * k, ring.y, ring.z + nz * sg * k) > 2;
      const sg = open(G.apS) ? G.apS : open(-G.apS) ? -G.apS : 0; if (sg) { tx = ring.x + nx * sg * k; tz = ring.z + nz * sg * k; ty = ring.y; } } }
  // a target inside the reef plateau (a cave ring or gallery fish) is reached through the notch and the galleries: the road's racing line
  if (D.run && ROAD && ROAD.ahead && Math.hypot(tx - G.x, tz - G.z) > 25 && ty < topY(tx, tz) - 3) { const P2 = ROAD.ahead(G.x, G.z, 35); if (P2) { tx = P2.x; tz = P2.z; if (P2.y != null) ty = P2.y; } }
  let dy = Math.atan2(tx - G.x, tz - G.z) - G.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; let ax = clamp(-dy * 3, -1, 1), ay = clamp((ty - G.y) * .4, -1, 1); if (ring && Math.abs(dy) > 1.6 && G.n > 8) ax = clamp(ax, -.55, .55);  // lining up behind: a wide turn, so the head never meets a long tail
  if (D.run && HAZ && HAZ.near) { const at = a => [G.x + Math.sin(G.yaw + a) * 16, G.z + Math.cos(G.yaw + a) * 16], c = at(0);  // a hazard ahead (or at a fish target; rings sit over urchin beds by design): turn to the clear side
    if (HAZ.near(c[0], c[1], 10) || (!ring && HAZ.near(tx, tz, 8))) { const l = at(.7), r = at(-.7), lb = HAZ.near(l[0], l[1], 10), rb = HAZ.near(r[0], r[1], 10); if (!lb || !rb) ax = !lb ? -1 : 1; } }
  // AFK (no real input for 45 s, Tide Run idle assist): steer round any ring the swimmer is about to fly through, so a hands-off run
  // gathers fish but never cashes in and ends at sunset; with input in the last 45 s the assist seeks rings as before
  if (noRing) for (const R of RINGS) { if (R.gone || R.off) continue; const dx = R.x - G.x, dz = R.z - G.z, f = dx * fx + dz * fz; if (f < 0 || f > 40) continue; const lat = dx * fz - dz * fx;
    if (Math.abs(lat) < R.rad + 4 && Math.abs(R.y - G.y) < R.rad + 4) { ax = lat > 0 ? 1 : -1; ay = clamp((G.y - R.y) * .5 + (G.y > R.y ? .6 : -.6), -1, 1); break; } }
  // stuck breaker (runs): less than 12 m of headway in 4 s (pinned under a cliff, in a corner) → 3 s of climbing along the road
  if (D.run) { const S = G.ap || (G.ap = { t: 0, x: G.x, z: G.z, un: 0 }); S.t += 1 / 60;
    if (S.t > 4) { if (Math.hypot(G.x - S.x, G.z - S.z) < 12) { S.un = 3; S.k = (S.k || 0) + 1; } S.t = 0; S.x = G.x; S.z = G.z; }  // S.k alternates the remedy
    if (S.un > 0) { S.un -= 1 / 60; const P2 = ROAD && ROAD.ahead ? ROAD.ahead(G.x, G.z, 40) : null, inCave = G.y < topY(G.x, G.z) - 3;  // in a cave the way out is the gallery, not up into the roof
      ay = inCave && P2 && P2.y != null ? clamp((P2.y - G.y) * .4, -1, 1) : 1; if (S.k % 2 === 0) { ax = 1; ay = inCave ? 0 : 1; } /* every other time: turn right round (a wall between us and the road ahead) */ else if (P2) { let d2 = Math.atan2(P2.x - G.x, P2.z - G.z) - G.yaw; d2 = ((d2 + Math.PI) % TAU + TAU) % TAU - Math.PI; ax = clamp(-d2 * 3, -1, 1); } } }
  return [ax, ay];
}

// ------------------------------------------------------------------ HUD
const scv = $('#scv'), mfill = $('#mfill'), mtx = $('#mtx'), sund = $('#sund'), tmr = $('#tmr'), tln = $('#tln'), tsp = $('#tsp'), flash = $('#flash'), lbls = $('#lbls'), pops = $('#pops');
const LBL = []; for (let i = 0; i < 4; i++) { const e = document.createElement('i'); lbls.appendChild(e); LBL.push(e); }
const POP = []; for (let i = 0; i < 4; i++) { const e = document.createElement('i'); pops.appendChild(e); POP.push({ e, t: 0 }); }
let popI = 0;
const PQ = []; let popGap = 0;
function pop(t, c, big) { if (PQ.length < 4) PQ.push([t, c, big]); }
function popShow(t, c, big) { const p = POP[popI++ % POP.length]; p.e.innerHTML = '<span></span>'; p.e.firstChild.textContent = t; p.e.style.color = c; p.e.style.fontSize = big ? '42px' : ''; p.t = 1.4; return p; }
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
  for (const C of CSYS) for (const e of C.ents) if (mp(e[0], e[1])) { const x = MP[0], y = MP[1], pu = (G.wt * .8) % 1;  // cave entrances: a dark hole with a bright rim, a down chevron and a slow ripple
    c.strokeStyle = 'rgba(127,255,224,' + (1 - pu).toFixed(2) + ')'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7 + pu * 7, 0, 6.29); c.stroke();
    c.fillStyle = '#01080c'; c.beginPath(); c.arc(x, y, 6.5, 0, 6.29); c.fill(); c.strokeStyle = '#7fffe0'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#7fffe0'; c.beginPath(); c.moveTo(x - 3.2, y - 1.6); c.lineTo(x + 3.2, y - 1.6); c.lineTo(x, y + 2.6); c.closePath(); c.fill(); }
  if (D.run && HAZ && HAZ.duskBand) { const B = HAZ.duskBand(); if (B && mp(B.x0, B.z0)) { const a0 = MP[0], b0 = MP[1]; mp(B.x1, B.z1); c.strokeStyle = 'rgba(120,70,200,' + (.55 * (B.k == null ? 1 : B.k)).toFixed(2) + ')'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(a0, b0); c.lineTo(MP[0], MP[1]); c.stroke(); c.lineCap = 'butt'; } }  // the Dusk Front behind you
  if (mp(G.whx, G.whz)) { c.fillStyle = '#cde'; c.beginPath(); c.arc(MP[0], MP[1], 3.5, 0, 6.29); c.fill(); }
  c.fillStyle = '#ffe9a0'; c.beginPath(); c.moveTo(100, 92); c.lineTo(105, 105); c.lineTo(100, 102); c.lineTo(95, 105); c.closePath(); c.fill();
  c.strokeStyle = '#9ef6'; c.lineWidth = 1; c.beginPath(); c.arc(100, 100, 99, 0, 6.29); c.stroke(); }
function blocked(x, y, z) { const dx = x - cam.p[0], dy = y - cam.p[1], dz = z - cam.p[2], L = Math.hypot(dx, dy, dz); for (let t = 3; t < L - 3; t += 3) { if (sdf(cam.p[0] + dx / L * t, cam.p[1] + dy / L * t, cam.p[2] + dz / L * t) < 0) return true; } return false; }
function ringOff(R) { lane(R.x, R.z, LN); return [G.cave ? 0 : LN[0] - G.tw, R.y - G.ty]; }
function onLine(R) { // would the current heading carry you through this ring?
  if (!ST.free) { if (G.cave) return false; const o = ringOff(R); return Math.hypot(o[0], o[1]) < R.rad; }
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), den = fx * R.nx + fz * R.nz; if (Math.abs(den) < .2) return false; const t = ((R.x - G.x) * R.nx + (R.z - G.z) * R.nz) / den; if (t < 0 || t > 70) return false;
  const tt = t / Math.max(G.v, 1), px = G.x + fx * t - R.x, py = G.y + G.vy * tt - R.y, pz = G.z + fz * t - R.z; return Math.hypot(px, py, pz) < R.rad; }
function nextRing() { let best = null, bd = 1e9; const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), road = D.run && ROAD && ROAD.seg; for (const R of RINGS) { if (R.gone || R.off || R.m === 3 || (R.grotto && !R.grotto.open) || R.used > G.t) continue;
    if (road && !R.last) { if (R.rs == null || R === RUN.wr) { const q = ROAD.seg(R.x, R.z); R.rs = q ? q.s : 0; } if (R.rs < RUN.s - 20) continue; }  // Tide Run: only rings ahead along the road (R.rs cached)
    const dx = R.x - G.x, dz = R.z - G.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); const sc = d * (1.6 - f * .6); if (d > 8 && sc < bd) { bd = sc; best = R; } } return best; }
const TG = { x: 0, y: 0, z: 0, l: '' }, tgt = (x, y, z, l) => { TG.x = x; TG.y = y; TG.z = z; TG.l = l; return TG; };
// Tide Run: the Last light ring, else a fish string ahead (short tail), else a ring, else the tide road ahead
function runTarget() { const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), want = G.n >= 10 || RUN.grace > 0 || (RUN.light < 25 && G.n >= 3);
  if (RUN.grace > 0) { const L = RINGS.find(R => R.last && !R.gone); if (L) return tgt(L.x, L.y, L.z, 'ring'); }
  if (!want) { let S = null, bd = 1e9; for (const Q2 of SCH) { let k = 0, sy = 0; for (let i = Q2.i0; i < Q2.i0 + Q2.n; i++) if (WS[i] <= 0) { k++; sy = WF[i * 4 + 1]; } if (k < 3) continue;
      const dx = Q2.x - G.x, dz = Q2.z - G.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); if (d < 12 || d > 260) continue; const sc = d * (1.6 - f * .6); if (sc < bd) { bd = sc; S = Q2; S.y = sy; } }
    if (S) return tgt(S.x, S.y, S.z, 'fish'); }
  const R = nextRing(); if (R && Math.hypot(R.x - G.x, R.z - G.z) < 400) return tgt(R.x, R.y, R.z, R.m > 1 ? 'gold ring' : 'ring');
  if (ROAD && ROAD.ahead) { const P2 = ROAD.ahead(G.x, G.z, 120); if (P2) return tgt(P2.x, P2.y != null ? P2.y : Math.min(-10, gy(P2.x, P2.z) + 10), P2.z, 'tide road'); }
  return null; }
function nextTarget() {
  if (D.rush) { const P2 = ROAD && ROAD.ahead ? ROAD.ahead(G.x, G.z, 80) : null; return P2 ? tgt(P2.x, P2.y != null ? P2.y : G.y, P2.z, 'gap') : null; }
  if (D.run) return runTarget();
  if (D.free) { let best = null, bd = 1e9; if (G.ftg && !G.ftg.told) { best = G.ftg; bd = Math.hypot((best.ex != null ? best.ex : best.x) - G.x, (best.ex != null ? best.ez : best.z) - G.z) * .6; } for (const L of LMK) { if (L.told) continue; const d = Math.hypot(L.x - G.x, L.z - G.z); if (d < bd) { bd = d; best = L; } }
    for (const M of MARKS) { if (M.told) continue; const d = Math.hypot(M.x - G.x, M.z - G.z); if (d < bd) { bd = d; best = M; } }
    for (const C of CSYS) { if (C.told) continue; const d = Math.hypot(C.ex - G.x, C.ez - G.z); if (d < bd) { bd = d; best = C; } }
    G.ftg = best; if (!best) return null; const bx = best.ex != null ? best.ex : best.x, bz = best.ex != null ? best.ez : best.z; TG.x = bx; TG.y = Math.min(-10, gy(bx, bz) + 10); TG.z = bz; TG.l = best.ex != null ? 'cave' : best.n || MKN[best.kind]; return TG; }
  for (let t = 0; t < 3; t++) if (keyIn(t) >= 0) { let best = null, bd = 1e9; for (const gt of GROT) { if (gt.open || !gt.seen || [-1, 0, 2, 1][gt.lock] !== t) continue; for (const mi of [1, 4]) { const m = gt.pts[mi], d = Math.hypot(m[0] - G.x, m[2] - G.z); if (d < bd) { bd = d; best = m; } } }
    if (best) { TG.x = best[0]; TG.y = best[1]; TG.z = best[2]; TG.l = ['veil', 'jelly chamber', 'door'][t]; return TG; } }
  if (G.n < 6) { let best = null, bd = 1e9; for (const S of SCH) { let k = 0, sy = 0; for (let i = S.i0; i < S.i0 + S.n; i++) if (WS[i] <= 0) { k++; sy = WF[i * 4 + 1]; } if (k < 4) continue; const d = Math.hypot(S.x - G.x, S.z - G.z); if (d > 12 && d < bd) { bd = d; best = S; best.y = sy; } }
    if (best) { TG.x = best.x; TG.y = best.y; TG.z = best.z; TG.l = 'fish'; return TG; } }
  const R = nextRing(); if (!R) return null; TG.x = R.x; TG.y = R.y; TG.z = R.z; TG.l = R.m > 1 ? 'gold ring' : 'ring'; return TG; }
function updHud(force) {
  const T = D.T; if (D.rush) rushHud(force); else if (D.run) runHud(force); else if (G.score !== lsS || force) { lsS = G.score; scv.textContent = G.score; mfill.style.width = Math.min(100, G.score / T[2] * 100) + '%';
    const m = $('#mtr'); m.style.setProperty('--p1', (T[0] / T[2] * 100) + '%'); m.style.setProperty('--p2', (T[1] / T[2] * 100) + '%');
    const nx = T.find(v => v > G.score); mtx.textContent = nx ? 'next pearl ' + nx : 'all pearls!'; m.querySelectorAll('s').forEach((e, k) => e.classList.toggle('got', G.score >= T[k])); }
  if (D.rush) rushGuardHud(); else if (G.n !== lsN || force) { lsN = G.n; tln.textContent = G.n; }
  const ks = [0, 1, 2].map(t => keyIn(t) >= 0 ? ['<b style=color:#6ff>●</b>', '<b style=color:#d9a0ff>●</b>', '<b style=color:#ffd24a>●</b>'][t] : '').join(''); if (ks !== lsKy || force) { lsKy = ks; $('#kys').innerHTML = ks; }
  if (!D.run && (G.secrets !== lsSe || force)) { lsSe = G.secrets; $('#sec').innerHTML = D.free ? '' : IC.pearl + 'secrets ' + G.secrets + '/' + GROT.length; checkComplete(); }
  if (!D.run && (G.rDone !== lsRg || force)) { lsRg = G.rDone; $('#rgs').innerHTML = D.free ? '' : IC.ring + 'rings ' + G.rDone + '/' + G.rTot; }
  if (force || (G.frameN = (G.frameN || 0) + 1) % 3 === 0) drawMap();
  if (G.streak !== lsK || force) { lsK = G.streak; $('#stk').textContent = G.streak ? 'CLEAN STREAK ×' + (1 + .5 * Math.min(G.streak, stkCap())) : ''; }
  const v = Math.round(G.v), ab = SWI === 1 ? (G.shellCd > 0 ? 'SHELL ' + Math.ceil(G.shellCd) + 's' : 'SHELL READY') : SWI === 2 ? (G.dashT > 0 ? 'DASH!' : G.dashCd > 0 ? 'DASH ' + Math.ceil(G.dashCd) + 's' : 'DASH READY') : '', key = v + ab + G.flare + SWI; if (key !== lsV || force) { lsV = key; tsp.textContent = v + ' m/s' + (G.flare ? ' · hovering' : '');
    const al = $('#abl'); al.classList.toggle('hide', !SWI); if (SWI) { al.querySelector('small').textContent = ab; al.querySelector('.aico').innerHTML = SWI === 1 ? IC.shell : IC.bolt; } }
  if (SWI) { const cd = SWI === 1 ? 1 - G.shellCd / (25 * cdm()) : G.dashT > 0 ? 1 : 1 - G.dashCd / (5 * cdm()), al = $('#abl'), q = cd.toFixed(2); if (al.dataset.q !== q || force) { al.dataset.q = q; al.style.setProperty('--cd', q); al.classList.toggle('rdy', cd >= 1); al.classList.toggle('wait', cd < 1); $('#bflare').style.setProperty('--cd', SWI === 2 ? q : 1); } } else if (force) $('#bflare').style.setProperty('--cd', 1);
  const tl = Math.ceil(DIVE_T - G.t); if (!D.run && (tl !== lsT || force)) { lsT = tl; tmr.textContent = fmt(tl); tmr.style.color = tl <= 30 ? '#ff9a8a' : ''; }
  const sa = Math.round(G.t / DIVE_T * 200); if (!D.run && (sa !== lsSun || force)) { lsSun = sa; const a = Math.PI * (1 - G.t / DIVE_T); sund.setAttribute('cx', (60 - Math.cos(a) * 52).toFixed(1)); sund.setAttribute('cy', (38 - Math.sin(a) * 30).toFixed(1)); sund.setAttribute('fill', G.t / DIVE_T > .8 ? '#ff8a5a' : '#ffd27a'); }
  flash.style.opacity = G.hurtT > 0 ? G.hurtT * 1.6 : 0;
  // ring payout labels
  const F0 = Math.sin(cam.yaw) * Math.cos(cam.pitch), F1 = Math.sin(cam.pitch), F2 = Math.cos(cam.yaw) * Math.cos(cam.pitch), R0 = -Math.cos(cam.yaw), R2 = Math.sin(cam.yaw);
  const U0 = -R2 * F1, U1 = R2 * F0 - R0 * F2, U2 = R0 * F1, W = innerWidth, H = innerHeight, ty = .57735, tx = ty * W / H;
  let li = 0; const LP = [];
  for (let r = 0; r < RINGS.length && li < LBL.length; r++) { if (RINGS[r].gone || RINGS[r].off) continue; const R = RINGS[r], dx = R.x - cam.p[0], dy = R.y + R.rad + 1.2 - cam.p[1], dz = R.z - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2;
    if (cz < 2 || cz > 110) continue; const cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2, sx = (cx / cz / tx * .5 + .5) * W, sy = (.5 - cy / cz / ty * .5) * H;
    const ng = D.run ? G.n + Math.min(G.goldN || 0, G.n) : G.n, val = Math.round(ng * (ng + 1) / 2 * R.m * (1 + .5 * Math.min(G.streak, stkCap())) * zm()); if (!val || sx < -50 || sx > W + 50 || sy < -20 || sy > H || blocked(R.x, R.y, R.z)) continue; const e = LBL[li++];
    R.on = onLine(R); let hintA = ''; if (!ST.free && !R.on && !G.cave) { const o = ringOff(R); if (Math.abs(o[1]) > R.rad * .7) hintA = o[1] > 0 ? '▲ ' : '▼ '; if (Math.abs(o[0]) > R.rad * .7) hintA += o[0] > 0 ? '◀ ' : '▶ '; }
    const txt = (R.on ? '✓ ' : hintA) + ('+' + val) + (R.m > 1 ? ' ×' + R.m : ''); if (e.textContent !== txt) e.textContent = txt; e.style.display = 'block'; let lx = clamp(sx, 70, W - 70), ly = clamp(sy, 110, H); for (const q of LP) if (Math.abs(q[0] - lx) < 90 && Math.abs(q[1] - ly) < 24) ly = q[1] - 26; LP.push([lx, ly]); e.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px) translate(-50%,-100%)`; e.style.color = R.m === 4 ? '#7fffe0' : R.m === 3 ? '#e2a6ff' : R.m === 2 ? '#ffd24a' : '#fff'; }
  for (; li < LBL.length; li++) if (LBL[li].style.display !== 'none') LBL[li].style.display = 'none';
  { const nx = $('#nxr'), R = G.st === 'play' ? nextTarget() : null; let show = false;
    if (R) { const vi = null, tx0 = R.x, ty0 = R.y, tz0 = R.z;
      const dx = tx0 - cam.p[0], dy = ty0 - cam.p[1], dz = tz0 - cam.p[2], cz = dx * F0 + dy * F1 + dz * F2, cx = dx * R0 + dz * R2, cy = dx * U0 + dy * U1 + dz * U2;
      let px = cz > .5 ? (cx / cz / tx * .5 + .5) * W : (cx >= 0 ? W * 2 : -W), py = cz > .5 ? (.5 - cy / cz / ty * .5) * H : H * .5;
      const on = cz > .5 && px > 30 && px < W - 30 && py > 60 && py < H - 60;
      if (!on) { show = true; const mx = W / 2, my = H / 2; let ex = px - mx, ey = py - my; if (!on) { const k = Math.min((W / 2 - 110) / (Math.abs(ex) || 1e-3), (H / 2 - 130) / (Math.abs(ey) || 1e-3)); ex *= k; ey *= k; }
        nx.style.transform = `translate(${Math.round(mx + ex)}px,${Math.round(my + ey)}px) translate(-50%,-50%)`; nx.firstChild.style.transform = `rotate(${Math.atan2(ey, ex).toFixed(2)}rad)`; nx.lastChild.textContent = R.l + ' ' + Math.round(Math.hypot(dx, dy, dz)) + ' m'; nx.style.color = R.l === 'fish' ? '#ffd27a' : R.l === 'door' ? '#ffb24a' : R.l === 'veil' ? '#7ff' : R.l === 'jelly chamber' ? '#e2a6ff' : '#ffe9a0'; } }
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
// Tide Run HUD: score toward your best, zone and multiplier, the sun gauge (#sun: the sun rides its arc with the light and lifts on a
// cash-in, "+N s"), distance, the gift and objectives chips (none in run 1), and the dusk tint
let lsRun = '';
function duskSet(v) { const e = $('#dusk'), q = v.toFixed(2); if (e && e.dataset.v !== q) { e.dataset.v = q; e.style.opacity = q; } }
function runHud(force) { const best = RUN.best || 0;
  if (G.score !== lsS || force) { lsS = G.score; scv.textContent = G.score; mfill.style.width = (best ? Math.min(100, G.score / best * 100) : 0) + '%'; }
  duskSet(Math.max(clamp(1 - RUN.light / LIGHT.duskAt, 0, 1) * .3, HAZ && HAZ.duskK ? HAZ.duskK() * .4 : 0));  // only a light edge vignette now: the violet itself is fog in the water (UF[130])
  const chip = (RUNMETA && RUNMETA.pending && RUNMETA.pending() > 0 ? '<b class=gft>' + IC.star + 'GIFT READY</b>' : '')  // earned at a cash-in, handed over when calm water starts
     + (!RUN.first && RUNMETA && RUNMETA.hudHTML ? RUNMETA.hudHTML() || '' : ''), gs = RUN.gainT > 0 ? '+' + Math.round(RUN.gain) + ' s' : '';
  const key = [Math.round(RUN.shown * 4), RUN.zone, Math.ceil(RUN.light), Math.ceil(RUN.grace), gs, Math.round(G.dist / 10), G.score > best, chip].join('|'); if (key === lsRun && !force) return; lsRun = key;
  mtx.textContent = (RUN.zone > 1 ? '×' + zm() + ' · zone ' + RUN.zone + ' · ' : '') + (best ? (G.score > best ? 'new best!' : 'best ' + best) : 'first run');  // no zone until zone 2
  const f = clamp(RUN.shown / RUN.lightMax, 0, 1), a = Math.PI * .5 * f; sund.setAttribute('cx', (60 - Math.cos(a) * 52).toFixed(1)); sund.setAttribute('cy', (38 - Math.sin(a) * 30).toFixed(1));
  sund.setAttribute('fill', RUN.light < LIGHT.duskAt ? '#c78aff' : f < .3 ? '#ff8a5a' : '#ffd27a');
  tmr.textContent = RUN.grace > 0 ? 'LAST LIGHT ' + Math.ceil(RUN.grace) : fmt(RUN.light); tmr.style.color = RUN.grace > 0 ? '#ffb86a' : RUN.light < LIGHT.duskAt ? '#d9a0ff' : '';
  const g = $('#sung'); g.textContent = gs; g.classList.toggle('on', !!gs);
  $('#rgs').innerHTML = IC.wave + fmtM(G.dist); $('#sec').innerHTML = chip; }
// Riptide HUD: the score (metres + gates + fish) against your best, the #sun widget as the gear gauge, gates flown
function rushHud(force) { const best = RUSH.best || 0, m = Math.floor(RUSH.m);
  if (G.score !== lsS || force) { lsS = G.score; scv.textContent = G.score; mfill.style.width = (best ? Math.min(100, m / best * 100) : 0) + '%'; }
  duskSet(0); const key = [m, RUSH.gear, RUSH.rings, RUSH.tier].join('|'); if (key === lsRun && !force) return; lsRun = key;
  mtx.textContent = fmtM(m) + ' · ' + (best ? (m > best ? 'new best!' : 'best ' + fmtM(best)) : 'first run');
  const f = (RUSH.m % RUSH.tierLen) / RUSH.tierLen, a = Math.PI * (1 - f); sund.setAttribute('cx', (60 - Math.cos(a) * 52).toFixed(1)); sund.setAttribute('cy', (38 - Math.sin(a) * 30).toFixed(1)); sund.setAttribute('fill', '#7fffe0');
  tmr.textContent = 'GEAR ' + (RUSH.gear + 1); tmr.style.color = '#bff8ff'; const g = $('#sung'); g.textContent = ''; g.classList.remove('on');
  $('#rgs').innerHTML = IC.ring + RUSH.rings + (RUSH.rings === 1 ? ' gate' : ' gates'); $('#sec').innerHTML = ''; }
function rushGuardHud() { const g = rushGuarded(), k = g + '|' + G.n; if (k === RUSH.gk) return; RUSH.gk = k; tln.textContent = g ? G.n : Math.min(G.n, RUSH.guardCap) + '/' + RUSH.guardCap; const ic = $('#tail .tico'); if (ic) ic.innerHTML = g ? IC.shell : IC.fish; $('#tail').classList.toggle('guard', g); $('#tail').classList.toggle('unguard', !g); }
function hudTick(dt) {
  popGap -= dt; if (popGap <= 0 && PQ.length) { const q = PQ.shift(); popShow(q[0], q[1], q[2]); popGap = .45; }
  for (const p of POP) if (p.t > 0) { p.t -= dt; const k = Math.max(0, p.t / 1.4); p.e.style.opacity = Math.min(1, k * 2); p.e.style.transform = `translate(-50%,${Math.round(-(1 - k) * 60)}px)`; }
  if (hintT > 0) { hintT -= dt; if (hintT <= 0 || performance.now() > hintEnd) { hintT = 0; $('#hint').style.opacity = 0; } }
}

// ------------------------------------------------------------------ GPU entities: fish sprites, rings, jellies, shoal glow
const NFI = MAXW + MAXT + MAXL, FI0 = 0, RI0 = NFI * 2, JB = RI0 + NR * 2, HB = JB + MAXJ * 2, DB = HB + 2, ND = 8, MAXH = 320, HZB = DB + ND * 2, ENT = new Float32Array((HZB + MAXH * 2) * 4);  // HZB: Tide Run hazard sprites (written by hazards.js fill())
const WG = `
@group(1) @binding(0) var<storage,read> ent:array<vec4f>;
struct EO{@builtin(position) cp:vec4f,@location(0) uv:vec2f,@location(1) col:vec4f,@location(2) wp:vec3f,@location(3) n:vec3f}
fn deadE()->EO{var o:EO;o.cp=vec4f(9.,9.,.5,1.);return o;}
@vertex fn vsFi(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${FI0}u+ii*2u];let b=ent[${FI0}u+ii*2u+1u];var o:EO;if(a.w<=0.){return deadE();}
let c=cr(vi)*2.-1.;let dist=distance(a.xyz,u.cam.xyz);let s=max(a.w,dist*u.misc.y*3.)*select(1.,1.6,b.w>=2.&&b.w<3.);let thin=select(.9,(1.3+dist*.006)/max(s*1.6,1.),b.w>=8.);
var d=b.xyz;if(dot(d,d)<1e-4){d=vec3f(0.,0.,1.);}d=normalize(d);let vw=normalize(a.xyz-u.cam.xyz);var sd=cross(d,vw);if(dot(sd,sd)<1e-4){sd=u.rgt.xyz;}sd=normalize(sd);
o.uv=c;o.col=vec4f(0.,0.,0.,b.w);o.wp=a.xyz;if(b.w>=7.&&b.w<8.){o.cp=u.vp*vec4f(a.xyz+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*s*1.5,1.);return o;}o.cp=u.vp*vec4f(a.xyz+d*c.x*s*1.6+sd*c.y*s*thin,1.);return o;}
@fragment fn fsFi(i:EO)->@location(0) vec4f{let k=i.col.w;let p=i.uv;let t=u.cam.w;let hud=smoothstep(70.,130.,i.cp.y);
let body=length(vec2f((p.x-.15)/.62,p.y/.42));let tail=max(abs(p.y)-(-.15-p.x)*.9,p.x+.55)*3.;let f=min(body-1.,tail);
let r=length(p);let win=1.-smoothstep(.55,1.,r);let aa=fwidth(f)+.06;let fill=(1.-smoothstep(-aa,aa,f))*win;var glow=exp(-r*r*5.)*win;
if(k>=2.&&k<3.){glow=(exp(-r*r*3.)*1.2+exp(-r*r*14.))*win;}if(k>=8.){var kc=vec3f(.3,.95,1.);if(fract(k)>.2){kc=vec3f(.85,.45,1.);}if(fract(k)>.5){kc=vec3f(1.,.8,.2);}let ac=exp(-p.y*p.y*4.5);let core=exp(-p.y*p.y*30.);let up=(1.-smoothstep(-.6,1.,p.x))*smoothstep(-1.,-.8,p.x);let mote=.6+.4*sin(p.x*40.-t*3.)*sin(p.x*17.+t*1.3);let al=(ac*.55+core*.6)*up*mote;return vec4f(kc*al*.5*exp(-SV*distance(i.wp,u.cam.xyz)*.07)*hud,0.);}
if(k>=5.){let ex=exp(-SV*distance(i.wp,u.cam.xyz)*.15)*hud;var kc=vec3f(.3,.95,1.);if(fract(k)>.2){kc=vec3f(.85,.45,1.);}if(fract(k)>.5){kc=vec3f(1.,.8,.2);}
if(k<6.){return vec4f(kc*(exp(-r*r*2.5)*1.2+exp(-r*r*16.)*2.5+fill*1.2)*win*(1.+.3*sin(t*6.))*ex,0.);}
if(k<7.){let rg=abs(r-.7);return vec4f(vec3f(1.,.62,.2)*(exp(-rg*rg*120.)*1.6+exp(-r*r*2.)*.25)*win*ex,0.);}
let q=p*1.55;let rq=length(q);var pc=vec3f(.7,.9,1.)*exp(-max(rq-1.,0.)*max(rq-1.,0.)*120.)*.22*(1.-smoothstep(1.12,1.22,rq));if(rq<1.){let n=vec3f(q.x,q.y,sqrt(1.-rq*rq));let L=normalize(vec3f(-.45,.65,.6));let df=max(dot(n,L),0.);let sp=pow(max(dot(reflect(-L,n),vec3f(0.,0.,1.)),0.),36.);let fr=pow(1.-n.z,2.);let ir=.5+.5*cos(vec3f(0.,2.1,4.2)+fr*6.+t*.5+q.y*2.);pc=vec3f(.93,.95,1.)*(.32+.8*df)+ir*fr*.55+vec3f(1.)*sp*2.2;pc*=smoothstep(1.,.93,rq);}return vec4f(pc*ex*1.4,0.);}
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
var c=vec3f(.01,.04,.06)+vec3f(.1,.5,.6)*pow(rip,6.)*.35+vec3f(.2,.8,1.)*edge*.25;var al=1.;
if(lit2){c+=vec3f(.3,1.,1.)*(pow(rip,4.)*.8+.4*(1.-rr))*(.7+.3*sin(t*5.));}
let op=i.col.y;if(op>0.){let hr=op*1.25-.1;let hole=smoothstep(hr-.06,hr+.06,rr);c=c*hole+vec3f(.5,1.,1.)*(1.-smoothstep(0.,.08,abs(rr-hr)))*2.*(1.-op);al=al*hole*(1.-smoothstep(.85,1.,op));}
if(al<.5){discard;}  // opaque veil: nothing inside shows through; the opening hole is cut out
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
// Tide Run hazard sprites (kinds 10-14, written by hazards.js fill()): drawn with premultiplied blending, so alpha 0 adds light and alpha > 0 darkens
@vertex fn vsHz(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->EO{
let a=ent[${HZB}u+ii*2u];let b=ent[${HZB}u+ii*2u+1u];var o:EO;if(a.w<=0.){return deadE();}let c=cr(vi)*2.-1.;o.uv=c;o.col=vec4f(0.,0.,0.,b.w);o.wp=a.xyz;
if(b.w>=14.){var d=b.xyz;if(dot(d,d)<1e-4){d=vec3f(0.,0.,1.);}d=normalize(d);let vw=normalize(a.xyz-u.cam.xyz);var sd=cross(d,vw);if(dot(sd,sd)<1e-4){sd=u.rgt.xyz;}sd=normalize(sd);o.cp=u.vp*vec4f(a.xyz+d*c.x*a.w+sd*c.y*max(a.w*.06,.12),1.);return o;}
o.cp=u.vp*vec4f(a.xyz+(u.rgt.xyz*c.x+u.upv.xyz*c.y)*a.w,1.);return o;}
@fragment fn fsHz(i:EO)->@location(0) vec4f{let k=i.col.w;let p=i.uv;let r=length(p);let t=u.cam.w;let dist=distance(i.wp,u.cam.xyz);let T=exp(-SV*dist*.15);let hud=smoothstep(70.,130.,i.cp.y);let win=1.-smoothstep(.8,1.,r);
if(k>13.5){let al=exp(-p.y*p.y*6.)*(1.-p.x*p.x)*(.6+.4*sin(p.x*9.-t*6.));return vec4f(vec3f(.55,.9,1.)*al*.45*T*hud,0.);}
if(k>12.5){let tw=.55+.45*sin(t*7.+i.wp.x*3.+i.wp.z*2.);let spk=pow(max(1.-abs(p.x)*abs(p.y)*22.,0.),5.)*win;return vec4f(vec3f(.8,.42,1.)*(spk*1.4+exp(-r*r*10.)*.9)*tw*T*hud,0.);}
if(k>11.5){let pu=.5+.5*sin(t*7.);let rg=abs(r-.55-.15*pu);return vec4f(vec3f(1.,.66,.18)*(exp(-r*r*4.)*.55+exp(-rg*rg*90.)*.9)*(.55+.45*pu)*win*T*hud,0.);}
if(k>10.5){let wob=.85+.1*sin(atan2(p.y,p.x)*5.+t*.8)+.05*sin(atan2(p.y,p.x)*9.-t*1.3);let al=(1.-smoothstep(.35*wob,wob,r))*.82*exp(-SV.g*dist*.05)*hud;return vec4f(vec3f(.012,.008,.03)*al,al);}
let rim=abs(r-.78);return vec4f(vec3f(.6,.92,1.)*(exp(-rim*rim*120.)*.8+exp(-length(p-vec2f(-.3,.35))*length(p-vec2f(-.3,.35))*60.)*.9)*win*T*hud,0.);}
`;
let P = null, entB = null, gE = null;
function initGfx() {
  const { dev, SM, RP, BL, BG, lC, DT, ADD, PRE, S_U, S_B, S_N, S_L } = A;
  const m = SM(S_U + S_B + S_N + S_L + WG), lE = BL('r');
  entB = dev.createBuffer({ size: ENT.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); gE = BG(lE, [entB]);
  P = { fi: RP(m, [lC, lE], 'vsFi', 'fsFi', { ds: DT, ms: A.MS || 4, b: ADD }), ri: RP(m, [lC, lE], 'vsRi', 'fsRi', { ds: DT, ms: A.MS || 4, b: ADD }), ha: RP(m, [lC, lE], 'vsHa', 'fsHa', { ds: DT, ms: A.MS || 4, b: ADD }),
    je: RP(m, [lC, lE], 'vsJe', 'fsJe', { ds: DT, ms: A.MS || 4, b: PRE }), hz: RP(m, [lC, lE], 'vsHz', 'fsHz', { ds: DT, ms: A.MS || 4, b: PRE }), dr: RP(m, [lC, lE], 'vsDo', 'fsDo', { ds: A.DS, ms: A.MS || 4 }), vl: RP(m, [lC, lE], 'vsVl', 'fsVl', { ds: A.DS, ms: A.MS || 4 }) };
}
function fillEnt() {
  const act = G.st === 'play' || G.st === 'pause' || G.st === 'gift' || G.st === 'runover';  // the sea stays alive behind the gift card and the Retry overlay
  let f = 0; const put = (x, y, z, s, dx, dy, dz, k) => { const e = (FI0 + f * 2) * 4; ENT[e] = x; ENT[e + 1] = y; ENT[e + 2] = z; ENT[e + 3] = s; ENT[e + 4] = dx; ENT[e + 5] = dy; ENT[e + 6] = dz; ENT[e + 7] = k; f++; };
  if (act) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), tvy = G.vy / Math.max(G.v, 1);
    const hid = D.run && HAZ && HAZ.hidesFish ? HAZ.hidesFish : null, mb = D.run && HAZ && HAZ.murkBoost ? HAZ.murkBoost : null;  // Tide Run: fish hide inside the Dusk Front and glow brighter in murk
    for (let i = 0; i < nW; i++) { if (WS[i] > 0) continue; const o = i * 4, ph = WF[o + 3] + G.wt * 1.3, dx = WF[o] - G.x, dz = WF[o + 2] - G.z, t = dx * fx + dz * fz; if (hid && hid(WF[o], WF[o + 1], WF[o + 2])) continue;
      let hi = 0; if (G.st === 'play' && t > 0 && t < 30) { if (!ST.free) { lane(WF[o], WF[o + 2], LN); const lw = LN[0] - G.tw, ly = WF[o + 1] - G.ty; if (lw * lw + ly * ly * .5 < 3.1 * 3.1) hi = .5; } else { const lx = dx - fx * t, lz = dz - fz * t, ly = WF[o + 1] - (G.y + tvy * t); if (lx * lx + lz * lz + ly * ly * .5 < 3.1 * 3.1) hi = .5; } }
      const bo = mb && Math.abs(dx) < 160 && Math.abs(dz) < 160 ? mb(WF[o], WF[o + 1], WF[o + 2]) || 0 : 0; if (bo > .3) hi = .5;
      put(WF[o] + Math.sin(ph) * .3, WF[o + 1] + Math.sin(ph * 1.7) * .25, WF[o + 2] + Math.cos(ph) * .3, (hi ? .56 : .46) * (1 + .6 * bo) * (WGF[i] ? 1.15 : 1), Math.cos(ph), 0, -Math.sin(ph), WGF[i] ? 1.5 : 1 + hi); }  // gold fish use the fsFi gold variant
    for (const gt of GROT) { const a = gt.pts[0], m = gt.pts[1];
      const mk = gt.cave ? gt.pts[1] : a, my2 = gt.cave ? mk[1] : a[1] + 5;
      if (gt.open && !gt.cave) put(mk[0], my2, mk[2], .9, 0, 0, 1, 4);  // cave secrets get no beacon: the pearl itself is the marker
      else if (gt.lock === 3) put(mk[0], my2, mk[2], 1.5, 0, 0, 1, 5.3);
      if (gt.pearl) { const pp = gt.pp; put(pp[0], pp[1] + Math.sin(G.wt * 1.4) * .15, pp[2], 1.25, 0, 0, 1, 7); } }
    if (D.rush && RUSH.best > 0 && !RUSH.bestTold && RUSH.best - RUSH.m < 400 && ROAD && ROAD.cen) { const B = ROAD.cen(RUSH.best); if (B) { put(B.x, B.y + Math.sin(G.wt * 1.2) * .4, B.z, 3.2, 0, 0, 1, 4); const y0 = gy(B.x, B.z); put(B.x, (y0 + B.y) / 2, B.z, Math.max(1, (B.y - y0) / 3.2), 0, 1, 0, 8.6); } }  // your best distance
    for (const K2 of KEYS) if (!K2.taken) { put(K2.x, K2.y + Math.sin(G.wt * 2 + K2.x) * .3, K2.z, .8, Math.cos(G.wt), 0, Math.sin(G.wt), 5 + [0, .3, .6][K2.t]); { const y0 = gy(K2.x, K2.z), y1 = -7, hl = (y1 - y0) / 2; put(K2.x, y0 + hl, K2.z, hl / 1.6, 0, 1, 0, 8 + [0, .3, .6][K2.t]); } put(K2.x, K2.y, K2.z, 2.6, 0, 0, 1, 4); }
    for (let i = 0; i < G.n; i++) { const o = i * 3, p = i ? (i - 1) * 3 : -1; const dx = p < 0 ? G.x - TF[o] : TF[p] - TF[o], dy = p < 0 ? G.y - TF[o + 1] : TF[p + 1] - TF[o + 1], dz = p < 0 ? G.z - TF[o + 2] : TF[p + 2] - TF[o + 2]; put(TF[o], TF[o + 1], TF[o + 2], TT[i] ? .6 : .38, dx, dy, dz, TT[i] ? 5 + [0, .3, .6][KEYS[TT[i] - 1].t] : 2); }
    for (let i = 0; i < nL; i++) { const o = i * 8; put(LF[o], LF[o + 1], LF[o + 2], .34, LF[o + 3], LF[o + 4], LF[o + 5], LF[o + 7] ? 2 : 3 + Math.min(.99, LF[o + 6] / (2.5 * lwin()))); }
  }
  for (let i = f; i < NFI; i++) ENT[(FI0 + i * 2) * 4 + 3] = 0;
  { let hn = 0; if (act && D.run && HAZ && HAZ.fill) { const hput = (x, y, z, sz, dx, dy, dz, k) => { if (hn >= MAXH) return; const e = (HZB + hn * 2) * 4; ENT[e] = x; ENT[e + 1] = y; ENT[e + 2] = z; ENT[e + 3] = sz; ENT[e + 4] = dx; ENT[e + 5] = dy; ENT[e + 6] = dz; ENT[e + 7] = k; hn++; }; HAZ.fill(hput, MAXH); }
    for (let i = hn; i < MAXH; i++) ENT[(HZB + i * 2) * 4 + 3] = 0; }
  { let di = 0; if (act) for (const gt of GROT) { const op = gt.open ? (gt.openT != null ? (G.t - gt.openT) / 1.8 : 9) : 0; if (op >= 1 || gt.lock === 0 || gt.lock === 3) continue; for (const [mi, oi, mk] of [[1, 0, 0], [4, 5, 1]]) { if (di >= ND) break; const M = gt.mouths && gt.mouths[mk], m = M ? M.p : gt.pts[mi], o = gt.pts[oi], dx = M ? -M.n[0] : o[0] - m[0], dz = M ? -M.n[2] : o[2] - m[2], l = Math.hypot(dx, dz) || 1, e = (DB + di * 2) * 4, off = M ? 0 : 1.5;
      ENT[e] = m[0] + dx / l * off; ENT[e + 1] = m[1]; ENT[e + 2] = m[2] + dz / l * off; ENT[e + 3] = M ? M.r : gt.dr || 9.5; ENT[e + 4] = dx / l; ENT[e + 5] = op; ENT[e + 6] = dz / l; ENT[e + 7] = gt.lock === 2 ? 1 : (G.cyan ? 2.5 : 2); di++; } }
    for (; di < ND; di++) ENT[(DB + di * 2) * 4 + 7] = 0; }
  const vis = act && D.run && RUNMETA && RUNMETA.visual ? RUNMETA.visual() : null, pull = vis ? vis.ringPull || 0 : 0, cglow = vis ? vis.catchGlow || 0 : 0;  // gifts made visible
  for (let r = 0; r < NR - 1; r++) { const e = (RI0 + r * 2) * 4, R = act ? RINGS[r] : null; if (!R || R.off) { ENT[e + 7] = 0; continue; } ENT[e] = R.x; ENT[e + 1] = R.y; ENT[e + 2] = R.z; ENT[e + 3] = R.rad * (1 + .07 * pull * Math.sin(G.wt * 5 + r)); ENT[e + 4] = R.nx; ENT[e + 5] = R.gone ? Math.min(1, (G.t - R.gone) / 1.2) : 0; ENT[e + 6] = R.nz; ENT[e + 7] = R.gone && G.t - R.gone > 1.2 ? 0 : R.m + (R.on ? .5 : 0); }
  { const e = (RI0 + (NR - 1) * 2) * 4; if (false) { lane(G.x, G.z, LN); const fy = floorAt(LN[2]); ENT[e] = G.x; ENT[e + 1] = Math.max(fy + .4, G.y - 30); ENT[e + 2] = G.z; ENT[e + 3] = 1.3; ENT[e + 4] = 0; ENT[e + 5] = 1; ENT[e + 6] = 0; ENT[e + 7] = 4; } else ENT[e + 7] = 0; }
  for (let j = 0; j < MAXJ; j++) { const e = (JB + j * 2) * 4, J = act ? JEL[j] : null; if (!J) { ENT[e + 7] = 0; continue; } ENT[e] = J.x; ENT[e + 1] = J.y; ENT[e + 2] = J.z; ENT[e + 3] = j; ENT[e + 4] = .55; ENT[e + 5] = .2; ENT[e + 6] = 1; ENT[e + 7] = 1.3; }
  const h = HB * 4; // shoal glow: a soft light that grows with the tail
  if (act && G.n > 0) { const mid = Math.min(G.n - 1, G.n >> 1) * 3; ENT[h] = TF[mid]; ENT[h + 1] = TF[mid + 1]; ENT[h + 2] = TF[mid + 2]; const lan = (D.run && RUN.dusk ? 1.5 : 1) * (1 + .5 * cglow); ENT[h + 3] = (3 + Math.sqrt(G.n) * 1.4) * lan; const pale = D.rush && !rushGuarded(); ENT[h + 4] = pale ? .7 : 1; ENT[h + 5] = pale ? .85 : .6; ENT[h + 6] = pale ? 1 : .25; ENT[h + 7] = (.05 + Math.min(G.n, 40) * .006) * lan * lan; } else ENT[h + 3] = 0;  // at dusk the shoal is the lantern
}

// ------------------------------------------------------------------ hooks for the renderer
let menuAng = 0, MCY = null;
let NOGPU = null;
window.__GAME = {
  // the renderer could not start (no WebGPU, no adapter or device, or the GPU was lost): say so plainly, with what to try
  nogpu(why) { if (NOGPU) return; NOGPU = why; beacon('nogpu', ['nogpu', 'noadapter', 'nodevice', 'lost'].includes(why) ? why : ''); G.st = 'nogpu'; cgTick(); hudShow(false); scr(null); $('#sdb').classList.add('hide'); $('#ngt').textContent = why === 'lost' ? 'The graphics stopped responding' : 'This browser can\'t show the ocean';
    $('#ngp').innerHTML = why === 'lost' ? 'Your graphics driver reset. Reload to dive back in; your progress is saved.' : 'Lumen Tide draws its sea with <b>WebGPU</b>, which this browser or graphics driver doesn\'t provide.<br>Try the latest <b>Chrome</b> or <b>Edge</b> on a computer, with hardware acceleration on (Settings → System).';
    $('#nogpu').classList.remove('hide'); },
  prog(t) { const l = $('#ld'); if (l && G.st === 'load') l.textContent = t + ' You can pick a dive already.'; if (G.regenning) $('#ldt').textContent = t; },
  ready(api) {
    A = api; initGfx(); G.st = 'menu'; cg('loadingStop'); buildDive(worldDive); D = DIVES[worldDive];
    $('#ld').textContent = TOUCH ? 'Tap Play. Headphones recommended.' : 'Headphones recommended.'; $('#mplay').disabled = false; $('#mfree').disabled = false; if ($('#mrush')) $('#mrush').disabled = false; profBench(); if (pendingDive != null) { const pd = pendingDive; pendingDive = null; startDive(pd); } else menu(); if (BOOT && BOOT.go && !!DIVES[BOOT.d].free === !!DIVES[worldDive].free) startDive(BOOT.d);
    window.gameState = () => ({ state: G.st, dive: G.di + 1, diveName: D.n, score: G.score, pearlsAt: D.T, pearls: G.pearls, tail: G.n, speed: +G.v.toFixed(1), flare: !!G.flare, timeLeft: +(DIVE_T - G.t).toFixed(1),
      cashIns: G.cash, cuts: G.cuts, streak: G.streak, grazes: G.grazes, longestTail: G.biggest, looseFish: nL, keys: [0, 1, 2].filter(t => keyIn(t) >= 0).map(t => KEYN[t]), secrets: G.secrets + '/' + GROT.length, pos: [+G.x.toFixed(1), +G.y.toFixed(1), +G.z.toFixed(1)], gameSpeed: SPEED,
      run: D.run ? { on: RUN.on, light: +RUN.light.toFixed(1), lightMax: RUN.lightMax, zone: RUN.zone, beat: RUN.beat, biome: RUN.biome, dist: Math.round(G.dist), s: Math.round(RUN.s), t: +RUN.t.toFixed(1), gifts: RUN.giftN, giftReady: RUNMETA && RUNMETA.pending ? RUNMETA.pending() : 0, second: RUN.second, grace: +RUN.grace.toFixed(1), cashN: RUN.cashN, cause: RUN.cause, best: RUN.best, runs: PROG.runs || 0, fish: nW, rings: RINGS.length, sch: SCH.length, items: RUNX.length + [...CELLS.values()].reduce((a, c) => a + c.items.length, 0), noLightLoss: NOLL } : null,
      rush: D.rush ? { on: RUN.on, m: Math.round(RUSH.m), best: RUSH.best, gear: RUSH.gear, tier: RUSH.tier, v: +G.v.toFixed(1), vmax: +rushV(RUSH.m).toFixed(1), hits: RUSH.hits, grace: +RUSH.grace.toFixed(2), rings: RUSH.rings, fish: RUSH.fish, beat: RUN.beat, t: +RUN.t.toFixed(1), cause: RUN.cause, s: Math.round(RUN.s) } : null });
    window.__ready = 1; if (Q.has('debug')) window.__dbg = { G, DIVES, RINGS, PRM, JEL, CAVES, CSYS, startDive, sdf, hardDist, gy, GROT, KEYS, WHL, MG, MNT, mantaSpawn, whaleSpawn, SCH, WF, WS, get nW() { return nW; }, nextRing, get META() { return META; }, get SWI() { return SWI; }, metaSave, DE, achGive, get A() { return A; }, RUN, MOD, CELLS, RUNX, startRun, runOver, runStream, LIGHT, RUSH, rushHit, rushV, RDBG, roadSeg: (x, z) => ROAD && ROAD.seg ? ROAD.seg(x, z) : null,
      tailPose(n, bend) { const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw); for (let i = 0; i < n; i++) { const d = 2.4 + i * 1.55, b = bend * Math.sin(d * .06) * d * .35; TF[i * 3] = G.x - sy * d + cy * b; TF[i * 3 + 1] = G.y + .9 * Math.sin(d * .11) - d * .03; TF[i * 3 + 2] = G.z - cy * d - sy * b; TT[i] = 0; TJ[i] = -99; } G.n = n; } };  // promo captures
  },
  frame(dt, c) {
    cgTick(); metaTick(Math.min(dt, .1) * (ST.gs || 1));
    const sdt = Math.min(dt, .12) * SPEED * (ST.gs || 1); G.wt += sdt; G.fdt = sdt;
    { // wingbeat follows the swim: faster flaps at speed, bigger strokes when climbing or accelerating, wings held up and still while flaring
      const acc = clamp((sp() - G.v) * .25, 0, .5), cl = clamp(G.climb, 0, 1) * .35, glide = G.v > 21 && !G.flare ? .55 + .45 * Math.abs(Math.sin(G.wt * .45)) : 1;
      G.flareK += ((G.flare ? 1 : 0) - G.flareK) * (1 - Math.exp(-sdt * 6)); G.flapPh += sdt * (2.4 + G.v * .16) * (1 - G.flareK * .6);
      const aT = ((.95 + G.v * .03 + acc * 1.4 + cl) * glide) * (1 - G.flareK * .65); G.flapA += (aT - G.flapA) * (1 - Math.exp(-sdt * 3)); }
    if (G.st === 'intro' && G.goT) goTick();
    if (G.st === 'play') { let left = sdt; while (left > 0 && G.st === 'play') { const h = Math.min(left, 1 / 60); step(h); left -= h; } updHud(false); } else if (G.st === 'runover') runoverTick(sdt);
    hudTick(dt);
    if (G.st === 'menu' || G.st === 'load' || G.st === 'loading') { menuAng += sdt * .02; const mx = Math.cos(menuAng) * 120, mz = Math.sin(menuAng) * 120; cam.p[0] = mx; cam.p[2] = mz;
      { // keep the camera above the real top surface (hS(.., 1); gy is the lowest floor, which is a cave floor over a cave) around it and along its view; it rises at once and settles down slowly
        const top = (x, z) => A && A.hS ? A.hS(x, z, 1) : gy(x, z), vy = Math.atan2(-Math.sin(menuAng), Math.cos(menuAng)) + .5; let g = top(mx, mz) + 16;
        for (let k = 0; k < 8; k++) g = Math.max(g, top(mx + Math.cos(k * .785) * 9, mz + Math.sin(k * .785) * 9) + 7);
        for (const d of [10, 20, 32]) g = Math.max(g, top(mx + Math.sin(vy) * d, mz + Math.cos(vy) * d) + 5 + d * .12);
        const ty = Math.min(-3, g); MCY = MCY == null || ty > MCY || MCY - ty > 30 ? ty : MCY + (ty - MCY) * Math.min(1, sdt * 1.5); cam.p[1] = MCY; } cam.yaw = Math.atan2(-Math.sin(menuAng), Math.cos(menuAng)) + .5; cam.pitch = CV.vis ? -.32 : -.1; G.v = 9; G.flare = 0; G.turn = 0; G.climb = 0; G.x = mx + Math.sin(cam.yaw) * 12; G.y = cam.p[1] - 3; G.z = mz + Math.cos(cam.yaw) * 12; G.yaw = cam.yaw; }
    else { // chase camera; glance springs back
      G.glance = 0;
      if (!ST.free && crCount > 30) { trailAt(7.5, TP); const k = 1 - Math.exp(-dt * 6); CP[0] += (TP[0] - CP[0]) * k; CP[1] += (TP[1] + 3.2 - CP[1]) * k; CP[2] += (TP[2] - CP[2]) * k; } else {
      const pitch = Math.atan2(G.vy, G.v) * .85, yw = G.yaw + G.glance, cpp = Math.cos(pitch), spp = Math.sin(pitch), cx = G.x - Math.sin(yw) * (cpp * 7.5 + spp * 3.4), cz = G.z - Math.cos(yw) * (cpp * 7.5 + spp * 3.4), k = 1 - Math.exp(-dt * 5);
      let cy = G.y - spp * 7.5 + cpp * 3.4; if (A.hS && G.y > topY(G.x, G.z) - 1) cy = Math.max(cy, topY(cx, cz) + 1.8);  // the seabed is part of the camera's target, so the usual easing smooths it
      CP[0] += (cx - CP[0]) * k; CP[1] += (cy - CP[1]) * k; CP[2] += (cz - CP[2]) * k; }
      if (A.SDG) { const hx = G.x, hy = G.y + 1.2, hz = G.z, dx = CP[0] - hx, dy = CP[1] - hy, dz = CP[2] - hz, L = Math.hypot(dx, dy, dz) || 1; let t = 0, lim = L;
        while (t < L) { if (sdf(hx + dx / L * t, hy + dy / L * t, hz + dz / L * t) < 1.6) { lim = Math.max(1.2, t - .8); break; } t += .5; }
        // rock between the camera and the swimmer: ease in quickly (a hard snap only when the camera would otherwise sit inside rock)
        if (lim < L) { const tx = hx + dx / L * lim, ty = hy + dy / L * lim, tz = hz + dz / L * lim, q = sdf(CP[0], CP[1], CP[2]) < .5 ? 1 : Math.min(1, dt * 14); CP[0] += (tx - CP[0]) * q; CP[1] += (ty - CP[1]) * q; CP[2] += (tz - CP[2]) * q; } }
      if (A.hS && G.y > topY(G.x, G.z) - 1) { const cf = topY(CP[0], CP[2]) + 1.2; if (CP[1] < cf) CP[1] += (cf - CP[1]) * Math.min(1, dt * 8); }  // gentle catch-up, never a snap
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
    for (let k = 0; k < 5; k++) { const m = MNT[k], o = 144 + k * 8, on = D.free && m.on; UF[o] = on ? m.x : 0; UF[o + 1] = on ? m.y : -5000; UF[o + 2] = on ? m.z : 0; UF[o + 3] = on ? m.bk : 0; UF[o + 4] = on ? Math.sin(m.h) : 0; UF[o + 5] = 0; UF[o + 6] = on ? Math.cos(m.h) : 1; UF[o + 7] = on && m.dark ? 1 : on && m.wr ? 2 : 0; }  // o+5 is the heading's y (the shader normalizes o+4..6), so the skin flag rides in o+7: 1 dark nipper, 2 dim-silver wrasse
    if (D.free && G.w2x != null) { UF[136] = G.w2x; UF[137] = G.w2y; UF[138] = G.w2z; UF[139] = WHL[1].on ? WHL[1].sg || 0 : 0; UF[140] = G.w2dx; UF[141] = 0; UF[142] = G.w2dz; UF[143] = 1; } else UF[143] = 0;
    const pitch = Math.atan2(G.vy, G.v), cp = Math.cos(pitch); UF[116] = G.x; UF[117] = G.y; UF[118] = G.z; UF[119] = G.turn * .62;
    UF[120] = Math.sin(G.yaw) * cp; UF[121] = Math.sin(pitch); UF[122] = Math.cos(G.yaw) * cp; UF[123] = G.st === 'menu' || G.st === 'load' || G.st === 'loading' ? 0 : PHOTO ? 1e-4 : swim().scale;
    UF[186] = SWI; UF[187] = skinCode(); UF[188] = SWI === 1 && G.shellCd <= 0 ? 1 : 0; UF[189] = G.shellFx || 0; UF[190] = [12, 4, 0][ST.inkm] || 0; UF[191] = G.dashT > 0 ? 1 : 0; if (G.st === 'menu') menuPreview(UF);
    UF[128] = D.sun[0] + (D.sun[1] - D.sun[0]) * k; UF[129] = 0;
    // violet dusk fog in the water itself (renderer u.env.z; 0 = unchanged): the setting sun under 15 s, or the Dusk Front closing in
    UF[130] = D.run && G.st !== 'menu' ? Math.max(RUN.light < 15 ? .45 * clamp((15 - RUN.light) / 15, 0, 1) : 0, HAZ && HAZ.duskK ? .6 * clamp(HAZ.duskK(), 0, 1) : 0) : 0;
    UF[124] = G.flapPh; UF[125] = G.flapA; UF[126] = clamp(G.turn * .45, -.5, .5); UF[127] = G.flareK;
    if (D.run) { const dk = G.st === 'runover' ? .5 : RUN.on ? .55 + .45 * clamp(RUN.light / LIGHT.duskAt, 0, 1) : 1; UF[74] *= dk; UF[128] *= dk; }  // dusk: the light under 15 s, night once the sun has set
  },
  draw(r) { if (!P) return; r.setBindGroup(1, gE); r.setPipeline(P.dr); r.draw(32 * 16 * 6, ND); r.setPipeline(P.vl); r.draw(32 * 16 * 6, ND); r.setPipeline(P.ha); r.draw(6); r.setPipeline(P.ri); r.draw(48 * 8 * 6, NR); r.setPipeline(P.je); r.draw((10 * 24 + 12 * 10 + 4 * 12) * 6, MAXJ); r.setPipeline(P.fi); r.draw(6, NFI); if (P.hz && D.run && HAZ && (G.st === 'play' || G.st === 'pause' || G.st === 'gift' || G.st === 'runover')) { r.setPipeline(P.hz); r.draw(6, MAXH); } },  // hazard sprites only while a run is on screen (fillEnt also zeroes the block outside it)
};
/*ROAD*/
/*HAZ*/
/*RUNMETA*/
/*META*/
// Tide Run module UI: runmeta.js's stylesheet and the Tide Shrine button (the modules are inlined just above)
if (RUNMETA && RUNMETA.css) { const st = document.createElement('style'); st.textContent = RUNMETA.css; document.head.appendChild(st); }
{ const b = $('#mshr'); if (b) { b.classList.toggle('hide', !(RUNMETA && RUNMETA.shrineHTML)); b.onclick = () => { SFX.click(); auInit(); shrineOpen(); }; } }
scr('#menu');
})();
