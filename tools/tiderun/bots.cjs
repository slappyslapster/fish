// Tide Run bot playtests (Worker 5). Plays FULL runs of the real game script (game/ls.js + road.js + hazards.js + runmeta.js, --dev build)
// in headless Chrome with no GPU, like smoke.cjs, but in a realistic fake world, and logs what a player would experience.
//
//   node tools/tiderun/bots.cjs [--bots auto,idle,steady,greedy,deep,reverse] [--runs 3] [--date 2026-12-02] [--maxrun 1200] [--speed 1]
//                               [--out tools/tiderun/bot_out] [--report tools/tiderun/bot_report.md] [--trace] [--keep] [--quiet]
//   ~30 s wall for the default set. --trace adds a 2 Hz position/target trace to each timeline JSON. The hand-written findings in
//   tools/tiderun/bot_notes.md (if present) are copied into the report under "Findings".
//
// The fake world (only in a temp copy of the build; the repo's game files are never touched):
//   - A.hS(x,z,1) = ROAD.height(x,z) (W2's JS mirror of the GPU terrain, cached on a 0.5 m grid); A.hS(x,z,0) = the floor of the lowest open
//     cave space in that column (caveD below), else the top.
//   - Soft collision: the built sdf() is patched to call window.__SDF, a mirror of the renderer's sdG3: (y - h)·0.5 with its surface noise (ETH 2.5)
//     band, prims smin'd in (primDist), grotto tunnels (caveDist + the renderer's tunnel noise) and the road's cave systems (caveD, the exact port in verify/cave_env.mjs)
//     carved out, bedrock at -63.5.
//   - A.content / regen / perf as in smoke.cjs (no GPU, no draws).
// Time is virtual: setTimeout/setInterval/performance.now/Date/Math.random are replaced (and audio switched off) before the game loads, and the driver advances a
// 1/30 s frame at a time with frame(1/30) (two 1/60 s sim steps, as at 60 fps), as fast as the CPU allows. ?speed is NOT used by default:
// frame() substeps at 1/60 so the physics would be unchanged, but the hint rate limit (6 s), the gift auto-pick (10 s), the card guard (0.8 s),
// goTick and every setTimeout run on wall time, so ?speed=N compresses game time against them N times (--speed N shows the effect).
// Bots: auto (?auto&lightloss, the game's autopilot), idle (no input: idle assist only), steady (points the mouse at nextTarget-like targets
// with a 0.4 s reaction delay and noise, cashes in at a tail >= 12), greedy (holds out for >= 30). Each plays --runs runs back to back through
// the Retry overlay (Space after the guard) on today's road (same DSEED: players repeat today's road). Two coverage checks (not player models):
// deep (?auto without lightloss: the autopilot, the sun never sets, one 900 s run aiming for zones 3-5, the Dusk Front and sandfalls) and reverse (turns
// round at the start and swims back down -z for 60 s: the road behind the start).
// Output: one timeline JSON per run in --out, and the Markdown report (per-bot tables, anomalies, run details).
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const ROOT = path.resolve(__dirname, '../..');
const BOTS = String(arg('bots', 'auto,idle,steady,greedy,deep,reverse')).split(','), NRUN = +arg('runs', 3), DATE = String(arg('date', '2026-12-02')), MAXRUN = +arg('maxrun', 1200), SPEED = +arg('speed', 1);
const OUT = path.resolve(ROOT, arg('out', 'tools/tiderun/bot_out')), REPORT = path.resolve(ROOT, arg('report', 'tools/tiderun/bot_report.md')), QUIET = !!arg('quiet', false);
const say = (...a) => { if (!QUIET) console.log(...a); };

// ------------------------------------------------------------------ build a --dev copy and patch it (temp copy only)
function buildPage(opt = {}) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trbots-'));
  for (const d of ['src', 'game', 'build']) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true, filter: s => !/node_modules/.test(s) });
  const nm = [path.join(ROOT, 'build/node_modules'), (() => { try { return path.join(path.dirname(path.resolve(ROOT, cp.execSync('git rev-parse --git-common-dir', { cwd: ROOT }).toString().trim())), 'build/node_modules'); } catch (e) { return ''; } })()].find(p => p && fs.existsSync(p));
  if (!nm) throw new Error('build/node_modules not found: run `cd build && npm install`');
  fs.symlinkSync(nm, path.join(T, 'build/node_modules'));
  cp.execSync('node build/build_ls.mjs --dev', { cwd: T, stdio: 'pipe' });
  let html = fs.readFileSync(path.join(T, 'dist/stream.html'), 'utf8').replace(/<script type=module>[\s\S]*?<\/script>/, '');
  const P = [  // [anchor, replacement]: every anchor must occur exactly once
    ['function sdf(x, y, z) {', 'function sdf(x, y, z) { if (window.__SDF) return window.__SDF(x, y, z);'],
    ['hintLast = performance.now(); h.textContent = t;', 'window.__onHint && window.__onHint(t, d); hintLast = performance.now(); h.textContent = t;'],
    ['function pop(t, c, big) {', 'function pop(t, c, big) { window.__onPop && window.__onPop(t, PQ.length < 4);'],
    ['if (k >= G.n) return; if (shellBlock()) return;', 'if (k >= G.n) return; if (shellBlock()) return; window.__onCut && window.__onCut(k, why, HDI);'],
    ['function cashIn(m) {', 'function cashIn(m) { window.__onCash && window.__onCash(G.n, m);'],
    ['function lastLight() {', 'function lastLight() { window.__onEv && window.__onEv(\'lastLight\');'],
    ['function runOver(cause) { if (G.st !== \'play\') return;', 'function runOver(cause) { if (G.st !== \'play\') return; window.__onEv && window.__onEv(\'runOver\', cause);'],
    ['function runGift() { if (!RUNMETA || !RUNMETA.offer || G.st !== \'play\') return;', 'function runGift() { if (!RUNMETA || !RUNMETA.offer || G.st !== \'play\') return; window.__onEv && window.__onEv(\'gift\');'],
    ['function startRun() {', 'function startRun() { window.__onEv && window.__onEv(\'startRun\');'],
    ['function rushHit(type) { if (!D.rush || !RUN.on || G.st !== \'play\' || RUSH.grace > 0) return false;', 'function rushHit(type) { if (!D.rush || !RUN.on || G.st !== \'play\' || RUSH.grace > 0) return false; window.__onRush && window.__onRush(type, G.n);'],
    ['SFX.ram(); G.stun = .7;', 'window.__onRam && window.__onRam(hdI, lost); SFX.ram(); G.stun = .7;'],
    ['// Tide Run module UI: runmeta.js\'s stylesheet', 'window.__M = { ROAD, HAZ, RUNMETA, CSYS, PRM, CAVES, JEL, TF, primDist, caveDist, spikeDist, nextTarget, nextRing, topY, hardDist, WF, WS, SCH, RINGS, CUR, ST, LIGHT, MNT, CELLS, RUN, get SHIPB() { return SHIPB; }, get RUSH() { return typeof RUSH !== "undefined" ? RUSH : null; }, get rushV() { return typeof rushV === "function" ? rushV : null; }, get rushOver() { return typeof rushOver === "function" ? rushOver : null; }, K, get nL() { return nL; }, get nW() { return nW; } };\n// Tide Run module UI: runmeta.js\'s stylesheet'],
  ];
  const miss = []; for (const [a, b] of P) { const n = html.split(a).length - 1; if (n !== 1) { if (opt.lenient) { miss.push(a); continue; } throw new Error(`patch anchor found ${n}× (want 1): ${a}`); } html = html.replace(a, () => b); }
  if (miss.length) console.log('note: hook anchors not found in this build (those events are not logged): ' + miss.map(a => JSON.stringify(a.slice(0, 40))).join(', '));
  html = html.replace('<script>', '<script>window.GPUBufferUsage = { STORAGE: 128, COPY_DST: 8 };</script><script>');
  fs.writeFileSync(path.join(T, 'page.html'), html);
  return T;
}

// the renderer's noise and caveD(), cut verbatim out of Verifier B's port (tools/tiderun/verify/cave_env.mjs)
function caveSrc() { const s = fs.readFileSync(path.join(__dirname, 'verify/cave_env.mjs'), 'utf8'), a = s.indexOf('const hu = '), b = s.indexOf('// signed distance to rock');
  if (a < 0 || b < 0) throw new Error('cave_env.mjs layout changed'); return 'window.__CV = (() => {\n' + s.slice(a, b).replace(/^export /mg, '') + '\nreturn { caveD, fbm };\n})();'; }

// ------------------------------------------------------------------ virtual time (runs before the game script)
function initScript(cfg) {
  let VT = 0, seq = 0; const TM = new Map(), RD = Date, T0 = RD.parse(cfg.date + 'T12:00:00');
  window.AudioContext = window.webkitAudioContext = undefined;  // no audio: the music sequencer runs on the real audio clock and draws Math.random, which would make runs irreproducible
  let s = cfg.seed >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.setTimeout = (f, d, ...a) => { const id = ++seq; TM.set(id, { f, t: VT + Math.max(0, +d || 0), a, iv: 0 }); return id; };
  window.setInterval = (f, d, ...a) => { const id = ++seq; d = Math.max(1, +d || 0); TM.set(id, { f, t: VT + d, a, iv: d }); return id; };
  window.clearTimeout = window.clearInterval = id => { TM.delete(id); };
  window.requestAnimationFrame = f => window.setTimeout(() => f(VT), 16); window.cancelAnimationFrame = id => TM.delete(id);
  Object.defineProperty(performance, 'now', { value: () => VT, configurable: true });
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(T0 + VT); } static now() { return T0 + VT; } } window.Date = FD;
  window.__vt = { adv(ms) { const end = VT + ms; for (let g = 0; g < 10000; g++) { let b = null, bid = 0; for (const [id, t] of TM) if (t.t <= end && (!b || t.t < b.t || (t.t === b.t && id < bid))) { b = t; bid = id; }
      if (!b) break; VT = Math.max(VT, b.t); if (b.iv) b.t += b.iv; else TM.delete(bid);
      try { if (typeof b.f === 'function') b.f(...b.a); } catch (e) { (window.__terr = window.__terr || []).push(String(e && e.stack || e).slice(0, 400)); } } VT = end; }, get t() { return VT; } };
}

// ------------------------------------------------------------------ in-page harness: fake renderer API, the fake world, hooks, logger, bots
// the fake world and the fake renderer API; calls __GAME.ready(). Leaves window.__W = { A, UF, cam, stat, clearWorld }
function worldLib() {
  const H = window.__W = {}, Mx = () => window.__M, CV = window.__CV;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrapA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
  const r1 = x => Math.round(x * 10) / 10;
  // ---- the world
  const colC = new Map(), flC = new Map(); H.stat = { sdf: 0, col: 0 };
  function col(x, z) { const qx = Math.round(x * 2) / 2, qz = Math.round(z * 2) / 2, k = qx * 1e5 + qz; let c = colC.get(k); if (c) return c; H.stat.col++;
    const R = Mx() && Mx().ROAD; if (!R || !R.nodes || !R.nodes.length) c = { h: -36, cn: 0, rd: 0, crag: .9 }; else { const q = R.col(qx, qz); c = { h: q.h, cn: q.cn, rd: q.rd, crag: q.crag }; }
    if (colC.size > 400000) colC.clear(); colC.set(k, c); return c; }
  H.clearWorld = () => { colC.clear(); flC.clear(); };
  function floorAt(x, z, t) { const CS = Mx() && Mx().CSYS; if (!CS || !CS.length) return t; const qx = Math.round(x), qz = Math.round(z);
    if (!CS.some(C => Math.hypot(qx - C.x, qz - C.z) < C.R + 30)) return t; const k = qx * 1e5 + qz; let v = flC.get(k); if (v !== undefined) return v;
    v = t; for (let y = -63; y < t - 1; y += .5) if (CV.caveD(CS, qx, y, qz, false) < 0) { v = y; break; }  // bottom of the lowest open cave space below the top
    if (flC.size > 200000) flC.clear(); flC.set(k, v); return v; }
  const hS = (x, z, c) => { const t = col(x, z).h; return c ? t : floorAt(x, z, t); };
  window.__SDF = (x, y, z) => { H.stat.sdf++; const c = col(x, z), M = Mx(); let d = (y - c.h) * .5; const bn = 1.35 * c.crag;
    if (Math.abs(d) < bn + 2.5) d += 1.2 * c.crag * CV.fbm(x * .08, y * .08, z * .08, 3) * sst(.75, .9, Math.max(c.cn, c.rd)) + .35 * c.crag * CV.fbm(x * .25, y * .25, z * .25, 2); else d -= Math.sign(d) * bn;
    if (M) { for (const p of M.PRM) { if (p.k === 7 || Math.abs(p.x - x) > 80 || Math.abs(p.z - z) > 80) continue; const e = M.primDist(p, x, y, z); if (e < 40) d = smin(d, e, p.k === 3 ? .6 : 1); }
      if (M.CAVES.length) { let e = M.caveDist(x, y, z); if (e - 1.4 < -d) { e += 1.3 * CV.fbm(x * .13, y * .13, z * .13, 2) + .5 * CV.fbm(x * .5, y * .5, z * .5, 2); d = Math.max(d, -e); } }  // grotto tunnels with the renderer's wall noise (sdG3: tu += 1.3·fbm(p·.13) + .5·fbm(p·.5))
      if (M.CSYS.length) { const e = CV.caveD(M.CSYS, x, y, z, true); if (e < 1e2) d = Math.max(d, -e); } }
    return Math.min(d, y + 63.5); };
  const noop = () => ({});
  const A = { dev: { createBuffer: noop, queue: { writeBuffer() {} } }, SM: () => ({}), RP: noop, BL: noop, BG: noop, lC: {}, DT: {}, ADD: {}, PRE: {}, S_U: '', S_B: '', S_N: '', S_L: '',
    hS, content(g) { H.clearWorld(); H.contentN = (H.contentN || 0) + 1; }, regen: async () => { H.clearWorld(); return { hS, SDG: null }; },
    perf: () => ({ want: 0, chunks: 0, pend: [] }), cv: document.createElement('canvas'), profile: () => 'pc', hw: { ox: -512, oz: -512, c: 4 }, winVer: 0, hmBlocks: [] };
  H.A = A; H.UF = new Float32Array(192); H.cam = { p: [0, 0, 0] }; window.__GAME.ready(A);
}


function pageLib(cfg) {
  const H = window.__H = { runs: [], R: null, cfg }, Mx = () => window.__M, Dx = () => window.__dbg, CV = window.__CV, W = window.__W;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  const r1 = x => Math.round(x * 10) / 10; H.stat = W.stat; const UF = W.UF, cam = W.cam;

  // ---- run records and hooks
  const PK = { 1: 'gate', 2: 'boulder', 3: 'wreck', 4: 'arch', 5: 'spire', 6: 'column', 7: 'mesa' };
  const G = () => Dx().G, RUN = () => Dx().RUN, HZ = () => Mx().HAZ;
  function hazOf(id) { const L = HZ() && HZ().L; return L ? L.find(h => h.id === id) : null; }
  // what was hit at (x,y,z): every hard thing hardDist() knows, re-measured (HDI is not usable: spike ids 6000 + 0..65535 overlap 9000 + hazard id)
  function cause(x, y, z) { const M = Mx(), g = G(); let b = { d: 99, c: 'unknown' }; const t = (d, c, id) => { if (d < b.d) b = { d, c, id }; };
    for (let i = 0; i < M.PRM.length; i++) { const p = M.PRM[i]; if (Math.abs(p.x - x) > 30 || Math.abs(p.z - z) > 30) continue; t(M.primDist(p, x, y, z), 'rock:' + (PK[p.k] || 'prim' + p.k)); }
    if (!g.violet) for (const j of M.JEL) { if (Math.abs(j.x - x) > 6 || Math.abs(j.z - z) > 6) continue; const e = Math.min(Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - clamp(y, j.y - 4, j.y), j.z - z) - .55);
      if (e < b.d) { if (j.hz) { const h = (HZ().L || []).find(h => h.J && h.J.includes(j)); t(e, 'jelly bloom', h ? h.id : null); } else t(e, 'jelly (field)'); } }
    if (M.CSYS.length) t(M.spikeDist(x, y, z), 'rock:spike');
    const Hz = HZ(); if (Hz && Hz.dist) { const e = Hz.dist(x, y, z); if (e < b.d) { const h = hazOf(Hz.id); t(e, h ? h.t : 'hazard', Hz.id); } }
    if (Dx().DIVES[g.di].whale && g.why > -1000) { const px = x - g.whx, py = y - g.why, pz = z - g.whz, s = clamp(px * g.wdx + pz * g.wdz, -7, 7), e = Math.hypot(px - g.wdx * s, py, pz - g.wdz * s) - 2.3;
      if (e < b.d) { const W = Mx().RUN.wr; b = { d: e, c: 'whale body', wy: r1(g.why), ringDy: W && !W.gone ? r1(W.y - g.why) : null, ringR: W ? r1(W.rad) : null }; } }
    const S = M.SHIPB; if (S) { const lx0 = x - S.x, lz0 = z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw), qa = Math.abs(lx0 * s + lz0 * c) - 17, qs = Math.abs(lx0 * c - lz0 * s) - 4.2, qy = Math.abs(y - S.y - 1) - 4;
      t(Math.hypot(Math.max(qa, 0), Math.max(qs, 0), Math.max(qy, 0)) + Math.min(Math.max(qa, qs, qy), 0), 'wreck ship'); }
    const hd = M.hardDist(x, y, z); if (hd < b.d - .3) b = { d: hd, c: 'other' }; return b; }
  function newRun() { if (H.R && !H.R.done) endRun('abandoned'); const R = H.R = { idx: H.runs.length + 1, bot: cfg.bot, light: [], nextL: 0, beats: [], zones: [], cash: [], cuts: [], bumps: [], hints: [], pops: 0, popsDropped: 0,
      gifts: [], last: [], haz: {}, hzType: {}, dusk: [], caves: [], stuck: [], circle: [], inRock: [], jumps: [], max: { fish: 0, rings: 0, jel: 0, loose: 0, haz: 0 }, emptyRings: 0, popT: [], err: [], arrow: { n: 0, back: 0, eps: [] }, fishChk: { strings: 0, fish: 0, bad: 0, by: {}, ex: [] },
      curBeat: null, curZone: 0, sMax: -1e9, prog: [], inCave: 0, prevLight: null, lastCashGain: 0, rockT: 0, done: 0, giftOpen: null };
    H.runs.push(R); H.dbgI = 0; const Hz = HZ(); if (Hz) Hz.dbg = [];
    Object.assign(B, { str: null, ring: null, ringT: 0, tgt: null, dec: 0, prevYaw: null, label: '' }); B.skip.clear(); B.hist.length = 0; }  // the bot's memory is per run (G.t restarts at 0)
  function hz(id, ty) { const R = H.R; return R.haz[id] || (R.haz[id] = { id, t: ty, tell: null, tellD: null, enc: null, ok: null, contacts: [] }); }
  window.__onEv = (k, v) => { const R = H.R, g = G();
    if (k === 'startRun') { newRun(); return; } if (!R) return;
    if (k === 'lastLight') R.last.push({ t: r1(g.t), n: g.n, rescued: false });
    else if (k === 'runOver') R.overCause = v;
    else if (k === 'gift') { const act = (HZ().L || []).filter(h => h.in || (h.d != null && h.d < 15)).map(h => h.t), dk = HZ().duskK ? HZ().duskK() : 0, recent = R.cuts.some(c => g.t - c.t < 3);
      R.gifts.push({ t: r1(g.t), beat: RUN().beat, zone: RUN().zone, haz: act, dusk: +dk.toFixed(2), recentCut: recent, cards: null, pick: null, pickT: null, vt: performance.now() / 1000, light: r1(RUN().light) }); R.giftOpen = R.gifts[R.gifts.length - 1]; } };
  window.__onHint = (t, d) => { const R = H.R; if (!R || !t || R.done) return; R.hints.push({ t: r1(G().t), st: G().st, text: String(t).slice(0, 160) }); };
  window.__onPop = (t, q) => { const R = H.R; if (!R || R.done) return; R.pops++; if (!q) R.popsDropped++; if (G().st === 'play') R.popT.push(r1(G().t)); };
  window.__onCut = (k, why, hdi) => { const R = H.R, g = G(); if (!R || R.done) return; const M = Mx(), px = k ? M.TF[k * 3] : g.x, py = k ? M.TF[k * 3 + 1] : g.y, pz = k ? M.TF[k * 3 + 2] : g.z; let c = cause(px, py, pz);
    if (k >= 8 && c.d > .35 && Math.hypot(px - g.x, py - g.y, pz - g.z) < 1.2) c = { c: 'self (own tail)' };
    if (why) c.c = String(why); R.cuts.push({ t: r1(g.t), lost: g.n - k, n: g.n, cause: c.c, id: c.id != null ? c.id : null, head: k === 0, pos: [Math.round(g.x), Math.round(g.y), Math.round(g.z)], whale: c.wy != null ? { wy: c.wy, ringDy: c.ringDy, ringR: c.ringR } : undefined, cave: M.topY(g.x, g.z) > g.y + 3 ? 1 : 0 });
    if (c.id != null) hz(c.id, c.c).contacts.push(r1(g.t)); };
  window.__onRam = (hdi, n) => { const R = H.R, g = G(); if (!R || R.done || n) return; const c = cause(g.x, g.y, g.z); R.bumps.push({ t: r1(g.t), cause: c.c, id: c.id != null ? c.id : null, pos: [Math.round(g.x), Math.round(g.y), Math.round(g.z)], whale: c.wy != null ? { wy: c.wy, ringDy: c.ringDy } : undefined }); if (c.id != null) hz(c.id, c.c).contacts.push(r1(g.t)); };
  window.__onCash = (n, m) => { const R = H.R, g = G(), run = RUN(); if (!R || R.done) return; if (!n) { R.emptyRings++; return; }
    const Rg = Mx().RINGS.find(Q => Q.used === g.t + 4), ty = !Rg ? '?' : Rg.last ? 'last-light' : Rg.starter ? 'starter gold' : run.wr === Rg ? 'whale gold' : Rg.m === 4 ? 'grotto ×4' : Rg.m >= 2 ? 'gold' : 'white';
    if (run.grace > 0) { const L = R.last[R.last.length - 1]; if (L) L.rescued = r1(g.t); }
    R.cash.push({ t: r1(g.t), n, m, type: ty, beat: run.beat, light: r1(run.light) }); R.cashPending = 1; };
  function endRun(why) { const R = H.R; if (!R || R.done) return; const g = G(), run = RUN(); R.done = 1;
    Object.assign(R, { len: r1(run.t), gt: r1(g.t), cause: why || run.cause || R.overCause || '?', dist: Math.round(g.dist), s: Math.round(R.sMax), zone: run.zone, score: g.score, gifts_ids: (run.gifts || []).slice(), cashN: run.cashN, grazes: g.grazes, biggest: g.biggest });
    for (const L of R.last) if (L.rescued === false && R.cause !== 'light') L.rescued = null;  // run ended otherwise (cap)
    if (R.light[R.light.length - 1] && R.light[R.light.length - 1][0] < R.len) R.light.push([R.len, r1(run.light)]);
    closeStall(g.t); if (R._inRock) { const o = R._inRock; o.dur = r1(g.t - o.t); R.inRock.push(o); R._inRock = null; } }
  // dur counts from the last progress (so it includes the 10 s window); a stall that clears within 3 s of being noticed is dropped
  function closeStall(t) { const R = H.R, o = R._stall; if (!o) return; R._stall = null; o.dur = r1(t - o.t); if (o.dur < 13) return; o.rad = Math.round(o.rad); delete o.cx; delete o.cz; R[o.rad < 12 ? 'stuck' : 'circle'].push(o); }
  H.endRun = endRun;

  // ---- per-frame observer (after frame())
  function observe() { const R = H.R; if (!R || R.done) return; const g = G(), run = RUN(), M = Mx(), Hz = HZ();
    if (g.st === 'runover') { endRun(); return; }
    if (R.giftOpen && g.st === 'gift' && !R.giftOpen.cards) R.giftOpen.cards = [...document.querySelectorAll('#rmg .rmgk b')].map(e => e.textContent.trim());
    if (R.giftOpen && g.st === 'play') { const go = R.giftOpen; go.pickT = r1(g.t); go.pick = H.botPick != null ? (go.cards ? go.cards[H.botPick] || H.botPick : H.botPick) : 'auto: ' + ((go.cards || [])[0] || '?'); go.got = (run.gifts || []).slice(-1)[0] || null; go.wait = r1(performance.now() / 1000 - go.vt); delete go.vt; R.giftOpen = null; H.botPick = null; }
    if (g.st !== 'play') return; const t = g.t;
    if (cfg.trace && t >= (R.trT || 0)) { R.trT = t + .5; const T = B.tgt; (R.trace = R.trace || []).push([r1(t), r1(g.x), r1(g.y), r1(g.z), +g.yaw.toFixed(2), r1(g.v), g.n, B.label || (window.__M.nextTarget() || {}).l || '', T ? [r1(T.x), r1(T.y), r1(T.z)] : null, r1(run.light), run.beat, +(g.idle || 0).toFixed(1), +(g.assist || 0).toFixed(2)]); }
    while (t >= R.nextL) { R.light.push([R.nextL, r1(run.light)]); R.nextL += 5; }
    if (R.prevLight != null && Math.abs(run.light - R.prevLight) > 30) R.jumps.push({ t: r1(t), from: r1(R.prevLight), to: r1(run.light), cash: R.cashPending ? R.cash[R.cash.length - 1] : null });
    R.prevLight = run.light; R.cashPending = 0;
    if (run.beat !== R.curBeat) { R.curBeat = run.beat; R.beats.push({ t: r1(t), beat: run.beat, biome: run.biome, zone: run.zone, s: Math.round(run.s) }); }
    if (run.zone !== R.curZone) { R.curZone = run.zone; R.zones.push({ t: r1(t), zone: run.zone }); }
    const mx = R.max; mx.fish = Math.max(mx.fish, M.nW); mx.rings = Math.max(mx.rings, M.RINGS.length); mx.jel = Math.max(mx.jel, M.JEL.length); mx.loose = Math.max(mx.loose, M.nL); if (Hz && Hz.L) mx.haz = Math.max(mx.haz, Hz.L.length);
    // hazards: encounters from the live list, tells/hits/survivals/Dusk Front from hazards.js's own debug log
    if (Hz && Hz.L) for (const h of Hz.L) { if (h.in && !(R.haz[h.id] && R.haz[h.id].enc != null)) hz(h.id, h.t).enc = r1(t); }
    if (Hz && Hz.dbg) for (; H.dbgI < Hz.dbg.length; H.dbgI++) { const e = Hz.dbg[H.dbgI], ty = e.ty || '';
      if (e.ev === 'tell') { const o = hz(e.id, ty); if (o.tell == null) { o.tell = r1(e.t); o.tellD = Math.round(e.d); } }
      else if (e.ev === 'ok') { hz(e.id, ty).ok = r1(e.t); }
      else if (e.ev === 'hit') { if (ty === 'dusk') { const D2 = R.dusk.find(q => q.id === e.id && q.caught == null); const along = alongRoad(); if (D2) { D2.caught = r1(e.t); D2.along = along; } }
        else { hz(e.id, ty).contacts.push(r1(e.t)); if (ty === 'geyser' || ty === 'sandfall') R.cuts.push({ t: r1(e.t), lost: null, n: g.n, cause: ty + ' (scatter)', id: e.id, head: false, scatter: 1 }); } }
      else if (e.ev === 'wake' && ty === 'dusk') R.dusk.push({ id: e.id, t: r1(e.t), gap: e.x, caught: null, left: null });
      else if (e.ev === 'leave' && ty === 'dusk') { const D2 = R.dusk.find(q => q.id === e.id && q.left == null); if (D2) { D2.left = r1(e.t); D2.escaped = !e.x; } } }
    // progress along the road, stuck (pinned) and circling, caves, inside rock
    const q = M.ROAD && M.ROAD.seg ? M.ROAD.seg(g.x, g.z) : null, s = q ? q.s : g.dist;
    // content check: wild fish whose home is within 0.8 m of something hard (catching one means a head hit) — every new fish string once
    if (t >= (R.bfT || 0)) { R.bfT = t + 1; const seen = H.schSeen || (H.schSeen = new WeakSet()); for (const S of M.SCH) { if (seen.has(S)) continue; seen.add(S); R.fishChk.strings++;
        for (let i = S.i0; i < S.i0 + S.n; i++) { const o = i * 4, x = M.WF[o], y = M.WF[o + 1], z = M.WF[o + 2]; R.fishChk.fish++; if (M.hardDist(x, y, z) < .8) { const c = cause(x, y, z); if (/jelly/.test(c.c)) continue; R.fishChk.bad++; R.fishChk.by[c.c] = (R.fishChk.by[c.c] || 0) + 1; if (R.fishChk.ex.length < 8) R.fishChk.ex.push({ t: r1(t), p: [r1(x), r1(y), r1(z)], c: c.c, d: r1(c.d), beat: run.beat }); } } } }
    // the HUD arrow (nextTarget): how long it points more than 60 m back down the road
    if (q && t >= (R.arT || 0)) { R.arT = t + .5; const T = M.nextTarget(); if (T) { const ts = M.ROAD.seg(T.x, T.z).s, back = s - ts; R.arrow.n++;
        if (back > 60) { R.arrow.back += .5; const e = R.arrow.eps[R.arrow.eps.length - 1]; if (e && t - e.t1 <= .6) { e.t1 = r1(t); e.max = Math.max(e.max, Math.round(back)); } else if (R.arrow.eps.length < 30) R.arrow.eps.push({ t: r1(t), t1: r1(t), l: T.l, max: Math.round(back), n: g.n }); } } }
    R.prog.push([t, s, q ? q.d : 0, g.x, g.z, g.v]); while (R.prog.length && t - R.prog[0][0] > 10.5) R.prog.shift();
    if (s > R.sMax + 5) { R.sMax = s; R.progT = t; } if (R.progT == null) R.progT = t;
    // no road progress for 10 s: "stuck" when the swimmer stays within 12 m of where the stall was noticed (pinned on something), else "circling"
    const noProg = t - R.progT > 10; let so = R._stall;
    if (noProg && !so) so = R._stall = { t: r1(R.progT), beat: run.beat, biome: run.biome, cave: R.inCave, pos: [Math.round(g.x), Math.round(g.y), Math.round(g.z)], roadD: q ? Math.round(q.d) : null, n: g.n, rad: 0, cx: g.x, cz: g.z, tgt: B.label,
      ring: (() => { const Q = M.nextRing(); return Q ? { p: [Math.round(Q.x), Math.round(Q.y), Math.round(Q.z)], m: Q.m, d: Math.round(Math.hypot(Q.x - g.x, Q.z - g.z)), haz: (Hz && Hz.L || []).filter(h => Math.hypot(h.x - Q.x, h.z - Q.z) < (h.R || 10) + 20).map(h => `${h.t} ${Math.round(Math.hypot(h.x - Q.x, h.z - Q.z))} m (R ${Math.round(h.R || 0)})`) } : null; })() };
    if (so) { so.rad = Math.max(so.rad, Math.hypot(g.x - so.cx, g.z - so.cz)); if (R.inCave) so.cave = 1; if (!noProg) closeStall(t); }
    const top = M.topY(g.x, g.z), inC = top > g.y + 3 ? 1 : 0;
    if (inC !== R.inCave) { R.inCave = inC; let nm = ''; for (const C of M.CSYS) if (Math.hypot(C.x - g.x, C.z - g.z) < C.R + 40) nm = C.n || 'cave'; R.caves.push({ t: r1(t), ev: inC ? 'enter' : 'exit', name: nm, n: g.n }); }
    const sd = window.__SDF(g.x, g.y, g.z), ir = sd < -.6; { const o = R._inRock; if (ir && !o) R._inRock = { t: r1(t), sdf: r1(sd), pos: [Math.round(g.x), Math.round(g.y), Math.round(g.z)], cave: inC, beat: run.beat }; else if (!ir && o) { o.dur = r1(t - o.t); if (o.dur >= .3) R.inRock.push(o); R._inRock = null; } else if (o) o.sdf = Math.min(o.sdf, r1(sd)); } }
  function alongRoad() { const R = H.R, P = R.prog; if (P.length < 10) return null; const a = P[Math.max(0, P.length - 90)], b = P[P.length - 1], dt = b[0] - a[0]; if (dt < 1) return null;
    const rate = (b[1] - a[1]) / dt, v = b[5]; return { rate: r1(rate), v: r1(v), roadD: Math.round(b[2]), along: rate > .6 * v && b[2] < 50 }; }

  // ---- bots
  let bs = cfg.seed ^ 0x9e3779b9; const brnd = () => { bs = (bs + 0x6D2B79F5) | 0; let t = Math.imul(bs ^ (bs >>> 15), 1 | bs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(brnd() + 1e-9)) * Math.cos(2 * Math.PI * brnd());
  const key = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.replace('Digit', ''), bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code.replace('Digit', ''), bubbles: true })); };
  const B = H.bot = { mode: cfg.bot, str: null, ring: null, ringT: 0, skip: new Map(), hist: [], nz: [0, 0], tgt: null, dec: 0, giftAt: 0, retryAt: 0, prevYaw: null, label: '' };
  const TH = { steady: { tail: 12, low: 20 }, greedy: { tail: 30, low: 12 } };
  // a player's target: the Last-light ring; else the fish string being worked on (kept while it has fish ahead), or the best string ahead;
  // with a long enough tail (or low light) the next ring (nextRing, the arrow's ring); else the tide road ahead (the HUD arrow)
  const roadD = (x, z) => { const R = Mx().ROAD, q = R && R.seg ? R.seg(x, z) : null; return q ? q.d : 0; };
  function alive(S) { const M = Mx(); for (let i = S.i0; i < S.i0 + S.n; i++) if (M.WS[i] <= 0) return true; return false; }
  function fishIn(S, P, fx, fz) { const M = Mx(); let bi = -1, bd = 1e9; for (let i = S.i0; i < S.i0 + S.n; i++) { if (M.WS[i] > 0) continue; const o = i * 4, dx = M.WF[o] - P.x, dz = M.WF[o + 2] - P.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); if (f < .35 || d > 70) continue; if (d < bd) { bd = d; bi = i; } } return bi; }
  // the ring a player goes for: like nextRing() (the arrow), but not one just passed, and one chased for 15 s without a cash-in is given up for 40 s
  function ringFor(P, fx, fz) { const M = Mx(), g = G(); let best = null, bd = 1e9;
    for (const R of M.RINGS) { if (R.gone || R.off || R.m === 3 || (R.grotto && !R.grotto.open) || R.used > g.t || (B.skip.get(R) || 0) > g.t) continue; const dx = R.x - P.x, dz = R.z - P.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1);
      if (d > 400 || d < 6 || (f < -.2 && d > 40) || roadD(R.x, R.z) > 150) continue; const sc = d * (1.6 - f * .6) * (R === B.ring ? .7 : 1); if (sc < bd) { bd = sc; best = R; } } return best; }
  function pickTarget(P) { const run = RUN(), M = Mx(), th = TH[B.mode], fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    if (run.grace > 0) { const L = M.RINGS.find(R => R.last && !R.gone); if (L) return { x: L.x, y: L.y, z: L.z, R: L, l: 'last ring' }; }
    const want = P.n >= th.tail || (run.light < th.low && P.n >= 3);
    if (!want) { let S = B.str && M.SCH.includes(B.str) && alive(B.str) ? B.str : null, bi = S ? fishIn(S, P, fx, fz) : -1;
      if (bi < 0) { S = null; let bd = 1e9; for (const Q of M.SCH) { let k = 0; for (let i = Q.i0; i < Q.i0 + Q.n; i++) if (M.WS[i] <= 0) k++; if (k < 3) continue;
          const dx = Q.x - P.x, dz = Q.z - P.z, d = Math.hypot(dx, dz), f = (dx * fx + dz * fz) / (d || 1); if (d > 220 || (f < .25 && d > 25)) continue; const rq = roadD(Q.x, Q.z); if (rq > 120) continue; const sc = d * (1.6 - f * .6) + rq;
          if (sc < bd) { const j = fishIn(Q, P, fx, fz); if (j < 0 && d < 60) continue; bd = sc; S = Q; bi = j; } } }
      B.str = S; if (S) return bi >= 0 ? { x: M.WF[bi * 4], y: M.WF[bi * 4 + 1], z: M.WF[bi * 4 + 2], l: 'fish' } : { x: S.x, y: S.y, z: S.z, l: 'fish' }; }
    if (want || P.n >= 6) { const R = ringFor(P, fx, fz); if (R) { if (B.ring !== R) { B.ring = R; B.ringT = G().t; } else if (G().t - B.ringT > 15) { B.skip.set(R, G().t + 40); B.ring = null; return pickTarget(P); } return { x: R.x, y: R.y, z: R.z, R, l: 'ring' }; } }
    if (M.ROAD && M.ROAD.ahead) { const A2 = M.ROAD.ahead(P.x, P.z, 120); if (A2) return { x: A2.x, y: A2.y != null ? A2.y : -20, z: A2.z, l: 'road' }; }
    return null; }
  function steer(dt) { const g = G(), M = Mx(), now = g.t, yr = B.prevYaw == null ? 0 : wrapA(g.yaw - B.prevYaw) / dt; B.prevYaw = g.yaw;
    B.hist.push({ t: now, x: g.x, y: g.y, z: g.z, yaw: g.yaw, yr, vy: g.vy, v: g.v, n: g.n, warn: g.warn }); while (B.hist.length > 2 && now - B.hist[1].t >= .4) B.hist.shift();
    const P = B.hist[0];  // what the player saw 0.4 s ago
    if (now >= B.dec || !B.tgt) { B.tgt = B.mode === 'reverse' ? { x: P.x, y: -20, z: P.z - 300, l: 'back' } : pickTarget(P); B.dec = now + .4; B.label = B.tgt ? B.tgt.l : ''; }
    const T = B.tgt; let tx = 0, ty = 0;
    if (T) { let ax = T.x, ay = T.y, az = T.z; const d = Math.hypot(ax - P.x, az - P.z);
      if (T.R && d > 25) { const n = [T.R.nx, T.R.nz], sd = Math.sign((P.x - T.R.x) * n[0] + (P.z - T.R.z) * n[1]) || 1, b = Math.min(18, d * .3); ax = T.R.x + n[0] * sd * b; az = T.R.z + n[1] * sd * b; }  // line up with the ring's axis
      const yawNow = P.yaw + P.yr * .4 * .8, dyaw = wrapA(Math.atan2(ax - P.x, az - P.z) - yawNow); tx = clamp(-dyaw * 1.6, -1, 1); ty = clamp((Math.atan2(ay - P.y, Math.max(d, 6)) - Math.atan2(P.vy, Math.max(P.v, 1))) * 3, -1, 1); }
    // what a player sees: the seabed rising ahead and the red "!" (a hard thing ahead): pull up, and turn to the clearer side
    { const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), S = window.__SDF;  // rock ahead at swim height: go up or down, whichever side is more open (a cave mouth is below)
      for (const dd of [8, 16, 26]) { const x = P.x + fx * dd, z = P.z + fz * dd; if (S(x, P.y, z) < 2.2) { ty = S(x, P.y + 4, z) >= S(x, P.y - 4, z) ? Math.max(ty, .7) : Math.min(ty, -.7); break; } }
      if (P.warn) { ty = Math.max(ty, .5); const cl = a => { const x = P.x + Math.sin(P.yaw + a) * 12, z = P.z + Math.cos(P.yaw + a) * 12; return Math.min(M.hardDist(x, P.y, z), window.__SDF(x, P.y, z) * 2); }; tx = cl(.6) > cl(-.6) ? -1 : 1; }
      const Hz = M.HAZ; if (Hz && Hz.near) { const c = [P.x + fx * 16, P.z + fz * 16]; if (Hz.near(c[0], c[1], 10)) { const l = [P.x + Math.sin(P.yaw + .7) * 16, P.z + Math.cos(P.yaw + .7) * 16], r = [P.x + Math.sin(P.yaw - .7) * 16, P.z + Math.cos(P.yaw - .7) * 16], lb = Hz.near(l[0], l[1], 10), rb = Hz.near(r[0], r[1], 10); if (!lb || !rb) tx = !lb ? -.9 : .9; } } }
    if (P.y > -10 && ty > 0) ty = 0;
    // hand noise (Ornstein-Uhlenbeck, tau 0.6 s) on the cursor, then point the mouse: curAx() inverts to cursor = sign·(0.06 + |axis|·0.42)/sens
    for (let k = 0; k < 2; k++) B.nz[k] += -B.nz[k] / .6 * dt + .05 * Math.sqrt(2 * dt / .6) * gauss();
    const sens = (M.ST && M.ST.sens) || 1, inv = M.ST && M.ST.inv ? -1 : 1, cx = clamp(Math.sign(tx) * (.06 + Math.abs(tx) * .42) / sens + B.nz[0], -1, 1), cy = clamp(-inv * Math.sign(ty) * (.06 + Math.abs(ty) * .42) / sens + B.nz[1], -1, 1);
    const ev = new PointerEvent('pointermove', { clientX: (cx + 1) / 2 * innerWidth, clientY: (cy + 1) / 2 * innerHeight, pointerType: 'mouse', pointerId: 1, bubbles: true }); document.body.dispatchEvent(ev); }
  H.botTick = dt => { const g = G(), now = performance.now() / 1000;
    if (g.st === 'gift') { if (B.mode !== 'idle') { if (!B.giftAt) B.giftAt = now + (B.mode === 'auto' ? 1 : 1.2 + brnd() * 2); if (now >= B.giftAt) { const k = B.mode === 'auto' ? 0 : brnd() * 3 | 0; H.botPick = k; key('Digit' + (k + 1)); B.giftAt = now + 1; } } return; } B.giftAt = 0;
    if (g.st === 'runover') { if (!B.retryAt) B.retryAt = now + 1.5 + brnd() * 1.5; if (now >= B.retryAt && H.runs.length < cfg.runs) { key('Space'); B.retryAt = now + 1; } return; } B.retryAt = 0;
    if (g.st === 'play' && (B.mode === 'steady' || B.mode === 'greedy' || B.mode === 'reverse')) steer(dt); else { B.hist.length = 0; B.prevYaw = null; } };

  // ---- the driver: n frames of 1/30 s
  H.run = n => { const D = Dx(); for (let i = 0; i < n; i++) { window.__vt.adv(1000 / 30);
      try { H.botTick(1 / 30); window.__GAME.frame(1 / 30, cam); window.__GAME.uni(UF); observe(); } catch (e) { const s = String(e && e.stack || e).slice(0, 500); (H.ferr = H.ferr || []).push(s); if (H.R) H.R.err.push(s); if (H.ferr.length > 20) break; }
      const R = H.R; if (R && !R.done && D.G.st === 'play' && D.G.t > cfg.maxrun) { D.runOver('cap'); } }
    const g = D.G, R = H.R; return { st: g.st, runs: H.runs.length, done: H.runs.length >= cfg.runs && R && R.done, t: g.t, light: D.RUN.light, zone: D.RUN.zone, n: g.n, ferr: (H.ferr || []).length, label: B.label }; };
  H.start = () => Dx().startDive(Dx().DIVES.findIndex(d => d.run && !d.rush));
}

// ------------------------------------------------------------------ play one bot
async function playBot(br, T, bot, cave) {
  const seed = [...bot].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  pg.on('console', m => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await pg.addInitScript(initScript, { date: DATE, seed });
  const CHK = { deep: { runs: 1, maxrun: 900 }, reverse: { runs: 1, maxrun: 60 } }[bot] || { runs: NRUN, maxrun: MAXRUN }, q = '?debug' + (bot === 'auto' ? '&auto&lightloss' : bot === 'deep' ? '&auto' : '') + (SPEED !== 1 ? '&speed=' + SPEED : '');
  await pg.goto('file://' + path.join(T, 'page.html') + q);
  await pg.evaluate(cave);
  await pg.evaluate(`(${worldLib.toString()})()`);
  await pg.evaluate(`(${pageLib.toString()})(${JSON.stringify({ bot, runs: CHK.runs, maxrun: CHK.maxrun, seed, trace: !!arg('trace', false) })})`);
  await pg.evaluate(() => window.__H.run(15));
  await pg.evaluate(() => window.__H.start());
  const t0 = Date.now(); let st, lastLog = 0;
  for (let k = 0; k < 20000; k++) { st = await pg.evaluate(() => window.__H.run(150)); await new Promise(r => setImmediate(r));
    if (st.ferr > 20) break; if (st.done) break;
    if (Date.now() - lastLog > 15000) { lastLog = Date.now(); say(`  [${bot}] run ${st.runs} ${st.st} t=${st.t.toFixed(0)}s light ${st.light.toFixed(0)} zone ${st.zone} tail ${st.n} ${st.label} (${((Date.now() - t0) / 1000).toFixed(0)} s wall)`); } }
  const out = await pg.evaluate(() => { const H = window.__H; if (H.R && !H.R.done) H.endRun('harness stop'); return { runs: H.runs.map(r => { const o = Object.assign({}, r); for (const k of ['prog', 'nextL', 'curBeat', 'curZone', 'prevLight', 'giftOpen', 'inCave', 'rockT', 'progT', 'cashPending', 'trT', 'arT', 'bfT', '_stall', '_inRock', 'lastCashGain', 'done', 'hzType', 'overCause']) delete o[k]; o.haz = Object.values(r.haz); return o; }), ferr: H.ferr || [], terr: window.__terr || [], stat: H.stat }; });
  out.errs = errs; out.wall = (Date.now() - t0) / 1000; await ctx.close(); return out;
}

// ------------------------------------------------------------------ analysis
const med = a => { const s = a.filter(v => v != null && !isNaN(v)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toString(), mmss = s => { if (s == null) return '–'; s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// the longest stretch of play with nothing happening: no cash-in, hazard event (tell, encounter, contact, survived), banner (pop), gift or hint
function gaps(r) { const T = [0, r.len]; for (const c of r.cash) T.push(c.t); for (const h of r.haz) T.push(h.tell, h.enc, h.ok, ...h.contacts); for (const g of r.gifts) T.push(g.t);
  for (const h of r.hints) T.push(h.t); for (const t of r.popT || []) T.push(t); const S = T.filter(t => t != null && t >= 0 && t <= r.len).sort((a, b) => a - b);
  const zAt = t => { let z = 1; for (const q of r.zones || []) if (q.t <= t) z = q.zone; return z; }; let best = { gap: 0 }; const z1 = [];
  for (let k = 1; k < S.length; k++) { const g = S[k] - S[k - 1], o = { gap: Math.round(g * 10) / 10, t0: S[k - 1], t1: S[k], zone: zAt(S[k - 1]) }; if (g > best.gap) best = o; if (g > 25 && o.zone === 1) z1.push(o); }
  return { best, z1 }; }
function summarize(r) {
  const min = Math.max(r.len, 1) / 60, cuts = r.cuts.filter(c => !c.scatter), byT = {};
  for (const h of r.haz) { const o = byT[h.t] || (byT[h.t] = { seen: 0, enc: 0, ok: 0, hit: 0, leads: [] }); if (h.tell != null) o.seen++; if (h.enc != null) o.enc++; if (h.ok != null) o.ok++; if (h.contacts.length) { o.hit++; o.leads.push(h.tell != null ? Math.round((h.contacts[0] - h.tell) * 10) / 10 : null); } }
  const cc = {}; for (const c of r.cuts) cc[c.cause] = (cc[c.cause] || 0) + 1;
  return { len: r.len, cause: r.cause, dist: r.dist, s: r.s, zone: r.zone, score: r.score, cash: r.cash.length, cashMin: r.cash.length / min, cuts: cuts.length, cutsMin: cuts.length / min, scatter: r.cuts.length - cuts.length, cutCauses: cc,
    gifts: r.gifts.filter(g => g.pick != null).length, offers: r.gifts.length, hints: r.hints.length, haz: byT, last: r.last.length, rescued: r.last.filter(l => l.rescued).length,
    dusk: { spawn: r.dusk.length, caught: r.dusk.filter(d => d.caught != null).length, escaped: r.dusk.filter(d => d.escaped).length }, caves: r.caves.filter(c => c.ev === 'enter').length,
    first: r.cash.length ? r.cash[0].t : null, maxTail: r.biggest, max: r.max, gap: gaps(r).best.gap };
}
function anomalies(bot, r, i) {
  const A = [], add = (k, msg, ev) => A.push({ bot, run: i + 1, k, msg, ev });
  if (bot === 'reverse') { for (const e of r.err) add('page error', e.split('\n')[0], null); return A; }  // a crash check only
  for (const s of r.stuck) add('stuck', `no road progress for ${f1(s.dur)} s from t=${s.t}, staying within ${s.rad} m of where the stall was noticed (pinned), ${s.cave ? 'in a cave' : s.beat + '/' + s.biome}, ${s.roadD} m off the road at [${s.pos}], tail ${s.n}${s.tgt ? ', bot target ' + s.tgt : ''}`, s);
  for (const s of r.inRock) add('inside rock', `swimmer ${f1(s.dur)} s inside rock (sdf down to ${s.sdf}) at t=${s.t}, ${s.cave ? 'cave' : s.beat}`, s);
  if ((bot === 'auto' || bot === 'steady') && r.len < 60 && r.cause !== 'harness stop') add('short run', `run lasted ${f1(r.len)} s (< 60 s)`, { len: r.len, cause: r.cause });
  if (!r.cash.length || r.cash[0].t > 45) add('slow first cash-in', r.cash.length ? `first cash-in at t=${r.cash[0].t} s (> 45 s)` : `no cash-in at all (run ${f1(r.len)} s)`, { first: r.cash[0] || null });
  const H = r.hints.filter(h => h.st === 'play' || h.st === 'intro');
  for (let a = 0; a < H.length; a++) { let b = a; while (b + 1 < H.length && H[b + 1].t - H[a].t <= 20) b++; if (b - a + 1 > 3) { add('hint spam', `${b - a + 1} hints within 20 s from t=${H[a].t}`, H.slice(a, b + 1)); a = b; } }
  if (i === 0) { const ts = [0, ...H.map(h => h.t), r.len]; for (let k = 1; k < ts.length; k++) if (ts[k] - ts[k - 1] >= 60) add('hint silence', `run 1: no hint for ${f1(ts[k] - ts[k - 1])} s (t=${f1(ts[k - 1])}..${f1(ts[k])})`, null); }
  for (const g of r.gifts) if (g.haz.length || g.dusk > 0) add('gift during hazard', `gift card at t=${g.t} (${g.beat}) with ${[...g.haz, g.dusk > 0 ? 'Dusk Front k=' + g.dusk : ''].filter(Boolean).join(', ')} active`, g);
  for (const h of r.haz) if (h.contacts.length) { const lead = h.tell != null ? h.contacts[0] - h.tell : null; if (lead == null || lead < 2) add('short tell', `${h.t} #${h.id}: contact at t=${h.contacts[0]} ${lead == null ? 'with no tell logged before it' : 'only ' + f1(lead) + ' s after its tell (first sprite at ' + h.tellD + ' m)'}`, h); }
  for (const d of r.dusk) if (d.caught != null && d.along && d.along.along) add('dusk catch on road', `Dusk Front caught the swimmer at t=${d.caught} while swimming along the road (road progress ${d.along.rate} m/s at ${d.along.v} m/s, ${d.along.roadD} m off the road)`, d);
  for (const j of r.jumps) add('light jump', `light ${j.from} → ${j.to} s at t=${j.t}${j.cash ? ` (cash-in: tail ${j.cash.n}, ${j.cash.type}; refill clamp(2+0.5n, 4, 25) × 2 on gold allows up to +50 s)` : ' (no cash-in this frame)'}`, j);
  // extra checks (not in the brief's list, but they show up in the logs)
  if (r.fishChk && r.fishChk.bad) add('fish on hard things', `${r.fishChk.bad} of ${r.fishChk.fish} wild fish (${r.fishChk.strings} strings) sit within 0.8 m of something hard (${Object.entries(r.fishChk.by).map(([k, v]) => k + ' ' + v).join(', ')}), e.g. ${r.fishChk.ex.slice(0, 3).map(e => `[${e.p}] ${e.c} ${e.d} m (${e.beat})`).join('; ')}`, r.fishChk);
  if (r.arrow && r.arrow.back > 10) add('arrow points back', `HUD arrow (nextTarget) pointed > 60 m back down the road for ${f1(r.arrow.back)} s of ${f1(r.arrow.n / 2)} s: ${r.arrow.eps.slice(0, 4).map(e => `${e.t}–${e.t1}s ${e.l} up to ${e.max} m back (tail ${e.n})`).join('; ')}`, r.arrow);
  { const k = r.cash.findIndex(c => c.type === 'starter gold'); if (k > 0 && r.cash[0].type === 'white' && r.cash[0].t < r.cash[k].t) add('starter line through a road ring', `the first cash-in (t=${r.cash[0].t}, ${r.cash[0].n} fish) was a white ring on the starter line; the starter's gold ring at t=${r.cash[k].t} got ${r.cash[k].n} fish`, [r.cash[0], r.cash[k]]); }
  { const W = r.cuts.filter(c => c.cause === 'whale body'); if (W.length) add('whale body cut', `${W.length} cut(s) by the whale's hard body: ${W.map(c => `t=${c.t} −${c.lost}${c.whale && c.whale.ringDy != null ? ` (its gold ring ${c.whale.ringDy} m above the body centre, ring radius ${c.whale.ringR})` : ''}`).join(', ')}`, W); }
  const C = r.cuts; for (let a = 0; a < C.length; a++) { let b = a; while (b + 1 < C.length && C[b + 1].t - C[a].t <= 5) b++; if (b - a + 1 > 2) { add('cut cluster', `${b - a + 1} cuts within 5 s from t=${C[a].t}: ${C.slice(a, b + 1).map(c => c.cause + (c.lost != null ? ' −' + c.lost : '')).join(', ')}`, C.slice(a, b + 1)); a = b; } }
  for (const g of gaps(r).z1) add('boring gap', `zone 1: nothing happened for ${f1(g.gap)} s (t=${f1(g.t0)}..${f1(g.t1)}; no cash-in, hazard event, banner, gift or hint)`, g);
  for (const e of r.err) add('page error', e.split('\n')[0], null);
  return A;
}

function report(res) {
  const L = [], now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  L.push('# Tide Run bot playtests', '', `Generated by \`node tools/tiderun/bots.cjs\` (${now} UTC, game date ${DATE}, ${NRUN} runs per bot, virtual clock${SPEED !== 1 ? ', ?speed=' + SPEED : ''}, run cap ${MAXRUN} s).`,
    'Real `game/ls.js`, `road.js`, `hazards.js`, `runmeta.js` (`--dev` build), fake renderer with `ROAD.height` terrain, soft-terrain + cave SDF collision, no GPU. Timelines: `tools/tiderun/bot_out/<bot>-<run>.json`.', '');
  L.push('## Per-bot medians', '', 'Run 1 is the first run ever (starter line, 15 s light hold, ×0.8 drain); runs 2+ are retries. They differ a lot, so each is reported on its own.', '',
    '| bot | runs | run length | zones | distance | cash-ins/min | cuts/min | gifts picked | hints | first cash-in | longest quiet gap | wall time |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [bot, o] of Object.entries(res)) for (const [lab, rs] of [['run 1', o.runs.slice(0, 1)], ['runs 2+', o.runs.slice(1)]]) { if (!rs.length) continue; const S = rs.map(summarize);
    L.push(`| ${bot} | ${lab} (${rs.length}) | ${mmss(med(S.map(s => s.len)))} | ${f1(med(S.map(s => s.zone)))} | ${f1(med(S.map(s => s.dist)))} m | ${f1(med(S.map(s => s.cashMin)))} | ${f1(med(S.map(s => s.cutsMin)))} | ${f1(med(S.map(s => s.gifts)))} | ${f1(med(S.map(s => s.hints)))} | ${f1(med(S.map(s => s.first)))} s | ${f1(med(S.map(s => s.gap)))} s | ${lab === 'run 1' ? Math.round(o.wall) + ' s' : ''} |`); }
  L.push('', '`deep` and `reverse` are coverage checks, not player models (see the header of `bots.cjs`).', '');
  const NOTES = path.join(__dirname, 'bot_notes.md'); if (fs.existsSync(NOTES)) L.push('## Findings (hand-written, from the logs below; `tools/tiderun/bot_notes.md`)', '', fs.readFileSync(NOTES, 'utf8').trim(), '');
  const AN = []; for (const [bot, o] of Object.entries(res)) o.runs.forEach((r, i) => AN.push(...anomalies(bot, r, i)));
  for (const [bot, o] of Object.entries(res)) for (const e of [...o.errs, ...o.terr, ...o.ferr.filter(e => !o.runs.some(r => r.err.includes(e)))]) AN.push({ bot, run: '-', k: 'page error', msg: String(e).split('\n')[0].slice(0, 300) });
  { const seen = new Map(); for (let k = AN.length - 1; k >= 0; k--) { const a = AN[k]; if (a.k !== 'page error') continue; const key = a.bot + a.run + a.msg; if (seen.has(key)) { seen.get(key).n++; AN.splice(k, 1); } else { a.n = 1; seen.set(key, a); } }
    for (const a of seen.values()) { const first = AN.find(b => b.k === 'page error' && b.bot === a.bot && b.run === a.run && b.msg === a.msg), st = (res[a.bot].runs[a.run - 1] || { err: [] }).err.find(e => e.startsWith(a.msg)) || '';
      if (a.n > 1) a.msg += ` (×${a.n})`; if (first === a && st) a.msg += ' — ' + st.split('\n').slice(1, 6).map(l => l.trim().replace(/\(file:.*?:(\d+):\d+\)/, '(l.$1 of the built page)')).join(' ← '); } }
  L.push('## Anomalies', '');
  if (!AN.length) L.push('None.'); else { const byK = {}; for (const a of AN) (byK[a.k] = byK[a.k] || []).push(a);
    for (const [k, list] of Object.entries(byK)) { L.push(`### ${k} (${list.length})`, ''); for (const a of list.slice(0, 25)) L.push(`- **${a.bot} run ${a.run}**: ${a.msg}`); if (list.length > 25) L.push(`- … ${list.length - 25} more in the timelines`); L.push(''); } }
  for (const [bot, o] of Object.entries(res)) {
    L.push(`## ${bot}`, '', '| run | length | quiet gap | end | zone | road m | score | cash-ins (white/gold/other) | cuts (+scatter) | max tail | gifts | hints | last light (rescued) | dusk spawn/caught/escaped | caves | stuck/circling | max fish/rings/jellies |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    o.runs.forEach((r, i) => { const s = summarize(r), w = r.cash.filter(c => c.type === 'white').length, gd = r.cash.filter(c => /gold/.test(c.type)).length;
      L.push(`| ${i + 1} | ${mmss(s.len)} | ${f1(s.gap)} s | ${s.cause} | ${s.zone} | ${s.s} | ${s.score} | ${s.cash} (${w}/${gd}/${s.cash - w - gd}) | ${s.cuts} (+${s.scatter}) | ${s.maxTail} | ${s.gifts}/${s.offers} | ${s.hints} | ${s.last} (${s.rescued}) | ${s.dusk.spawn}/${s.dusk.caught}/${s.dusk.escaped} | ${s.caves} | ${r.stuck.length}/${r.circle.length} | ${r.max.fish}/${r.max.rings}/${r.max.jel} |`); });
    L.push('');
    o.runs.forEach((r, i) => { const s = summarize(r);
      L.push(`<details><summary>${bot} run ${i + 1}: ${mmss(s.len)}, ${s.cause}, zone ${s.zone}</summary>`, '');
      L.push('- beats: ' + r.beats.map(b => `${b.t}s ${b.beat}/${b.biome} z${b.zone}`).join(' → '));
      L.push('- cash-ins: ' + (r.cash.map(c => `${c.t}s ${c.n}×${c.type}`).join(', ') || 'none'));
      L.push('- light every 5 s: ' + r.light.map(l => Math.round(l[1])).join(' '));
      L.push('- cuts: ' + (r.cuts.map(c => `${c.t}s ${c.cause}${c.lost != null ? ' −' + c.lost : ''}`).join(', ') || 'none') + (r.bumps.length ? '; bumps (empty tail): ' + r.bumps.map(b => `${b.t}s ${b.cause}`).join(', ') : ''));
      L.push('- hazards: ' + (Object.entries(s.haz).map(([t, h]) => `${t} seen ${h.seen}/met ${h.enc}/survived ${h.ok}/hit ${h.hit}${h.leads.length ? ' (tell lead ' + h.leads.map(f1).join(',') + ' s)' : ''}`).join('; ') || 'none'));
      L.push('- gifts: ' + (r.gifts.map(g => `${g.t}s ${g.beat} → ${g.pick == null ? 'unpicked' : g.pick}${g.wait != null ? ' (card up ' + g.wait + ' s)' : ''}`).join(', ') || 'none'));
      L.push('- hints: ' + (r.hints.map(h => `${h.t}s "${h.text.slice(0, 70)}${h.text.length > 70 ? '…' : ''}"`).join(' · ') || 'none'));
      if (r.last.length) L.push('- last light: ' + r.last.map(l => `${l.t}s tail ${l.n} ${l.rescued ? 'rescued @' + l.rescued : l.rescued === false ? 'not rescued' : ''}`).join(', '));
      if (r.dusk.length) L.push('- dusk front: ' + r.dusk.map(d => `spawn ${d.t}s${d.caught != null ? ', caught ' + d.caught + 's' + (d.along ? ' (' + d.along.rate + ' m/s along at ' + d.along.v + ')' : '') : ''}${d.left != null ? ', ' + (d.escaped ? 'escaped' : 'dissolved') + ' ' + d.left + 's' : ''}`).join('; '));
      if (r.caves.length) L.push('- caves: ' + r.caves.map(c => `${c.t}s ${c.ev} ${c.name}`).join(', '));
      if (r.stuck.length || r.circle.length) L.push('- stuck: ' + r.stuck.map(x => `${x.t}s +${x.dur}s ${x.cave ? 'cave' : x.beat} d${x.roadD}`).join(', ') + ' · no progress (circling): ' + r.circle.map(x => `${x.t}s +${x.dur}s ${x.beat} d${x.roadD}`).join(', '));
      L.push(`- empty-tail ring passes ${r.emptyRings}, pops ${r.pops} (${r.popsDropped} dropped by the 4-deep queue), max loose fish ${r.max.loose}, max hazards ${r.max.haz}`, '', '</details>', ''); }); }
  return L.join('\n');
}

module.exports = { buildPage, caveSrc, initScript, worldLib, ROOT, med, f1, mmss };
if (require.main === module) (async () => {
  const T = buildPage(), cave = caveSrc(); say('built', T);
  const br = await chromium.launch({ headless: true }), res = {};
  fs.mkdirSync(OUT, { recursive: true });
  for (const bot of BOTS) { say(`bot ${bot}…`); const o = await playBot(br, T, bot, cave); res[bot] = o;
    o.runs.forEach((r, i) => fs.writeFileSync(path.join(OUT, `${bot}-${i + 1}.json`), JSON.stringify(r)));
    say(`  ${bot}: ${o.runs.map(r => `${mmss(r.len)} ${r.cause} z${r.zone}`).join(' | ')}  (${Math.round(o.wall)} s wall, ${o.errs.length + o.ferr.length + o.terr.length} errors, sdf calls ${o.stat.sdf})`); }
  await br.close();
  fs.writeFileSync(REPORT, report(res)); say('report', REPORT);
  if (!arg('keep', false)) fs.rmSync(T, { recursive: true, force: true }); else say('kept', T);
})().catch(e => { console.error(e); process.exit(1); });
