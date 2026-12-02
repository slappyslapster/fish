// Riptide (Canyon Rush, code flag `rush`) bot playtests (Worker 5): the rush mode of lt_features/canyonrush_spec.md (with the design-review revision at its end), played by bots in the same fake world as
// tools/tiderun/bots.cjs (ROAD.height terrain, the renderer-mirror soft SDF, virtual clock, audio off; the game files are never touched).
//
//   node tools/tiderun/bots_rush.cjs [--bots line,steady,idle] [--runs 3] [--maxrun 600] [--view 120] [--date 2026-12-02]
//                                    [--out tools/tiderun/bot_out] [--report tools/tiderun/bot_rush_report.md] [--quiet] [--keep]
//   --dive N   play DIVES[N] instead of the rush entry (harness self-test, e.g. on Tide Run while the mode is being built)
//
// While the build has no DIVES entry with `rush: 1` the suite prints a skip message, writes a stub report and exits 0.
// Bots (pointing the mouse through the real pointermove path, like bots.cjs). line is the ideal reference (it knows the racing line); steady and
// novice only use what a player can see (canyon walls and direction, gap fish within 120 m / 60 m in caves, the HUD's red "!"):
//   line    follows the racing line (ROAD.cen at a speed-scaled lookahead), or the obstacle set's clear line (ROAD.clearLine(i)) when one is near
//   steady  0.35 s reaction delay, hand noise, picks the gap 0.8 s late on 10% of gap strings; holds hover (Space) in squeezes when an obstacle is under 1 s ahead
//   novice  0.6 s delay, twice the noise, never hovers
//   idle    no input (idle assist only)
// Interface read defensively (spec): D.rush, RUSH { dist, tier, ... } (optional), rushV(s) (optional), ROAD.cen(s), ROAD.seg(x,z).beat,
// ROAD.clearLine(i) -> { s|s0, pts: [[x,y,z]...] } | [[x,y,z]...] | null (optional). Missing pieces are reported, not fatal.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { buildPage, caveSrc, initScript, worldLib, ROOT, med, f1, mmss } = require('./bots.cjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const BOTS = String(arg('bots', 'line,steady,novice,idle')).split(','), NRUN = +arg('runs', 3), MAXRUN = +arg('maxrun', 360), VIEW = +arg('view', 120), DATE = String(arg('date', '2026-12-02'));
const OUT = path.resolve(ROOT, arg('out', 'tools/tiderun/bot_out')), REPORT = path.resolve(ROOT, arg('report', 'tools/tiderun/bot_rush_report.md')), QUIET = !!arg('quiet', false), DIVE = arg('dive', null);
const say = (...a) => { if (!QUIET) console.log(...a); };

// ------------------------------------------------------------------ in-page: rush logger and bots (after worldLib)
function rushLib(cfg) {
  const H = window.__RH = { runs: [], R: null, cfg, notes: [] }, M = () => window.__M, D = () => window.__dbg, W = window.__W;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, r1 = x => Math.round(x * 10) / 10;
  const G = () => D().G, ROAD = () => M().ROAD, RUSH = () => M().RUSH;
  const note = s => { if (!H.notes.includes(s)) H.notes.push(s); };
  const seg = (x, z) => { try { const R = ROAD(); return R && R.seg ? R.seg(x, z) : null; } catch (e) { note('ROAD.seg threw: ' + e.message); return null; } };
  const cen = s => { try { const R = ROAD(); return R && R.cen ? R.cen(s) : null; } catch (e) { note('ROAD.cen threw: ' + e.message); return null; } };
  const dist = () => { const X = RUSH(); if (X && X.dist != null) return X.dist; const q = seg(G().x, G().z); return q ? q.s : G().dist; };
  const tier = () => { const X = RUSH(); return X && X.tier != null ? X.tier : Math.floor(Math.max(0, dist()) / 600); };
  const PK = { 1: 'gate', 2: 'boulder', 3: 'bar', 4: 'arch', 5: 'spire', 6: 'column', 7: 'mesa' };
  // obstacle sets: ROAD.rushSets() is the ground truth ({ s, type, axis: 'h'|'v', v, i, ... }); only the sets already generated are read
  const sets = () => { const R = ROAD(); try { return R && R.rushSets ? R.rushSets() : null; } catch (e) { note('ROAD.rushSets threw: ' + e.message); return null; } };
  const clC = new Map(); function clearLine(i) { if (clC.has(i)) return clC.get(i); const R = ROAD(); let c = null; try { c = R && R.clearLine ? R.clearLine(i) : null; } catch (e) { note('ROAD.clearLine threw: ' + e.message); }
    const pts = c ? (Array.isArray(c) ? c : c.pts || null) : null; clC.set(i, pts); return pts; }
  const nearSet = s => { const L = sets(); if (!L || !L.length) return null; let b = null; for (const q of L) if (!b || Math.abs(q.s - s) < Math.abs(b.s - s)) b = q; return b; };
  function lineDist(x, y, z) { const q = seg(x, z), st = q ? nearSet(q.s) : null, pts = st ? clearLine(st.i) : null; let best = null;
    if (pts) for (let k = 0; k + 1 < pts.length; k++) { const A = pts[k], B2 = pts[k + 1], ex = B2[0] - A[0], ey = B2[1] - A[1], ez = B2[2] - A[2], t = clamp(((x - A[0]) * ex + (y - A[1]) * ey + (z - A[2]) * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-6), 0, 1), d = Math.hypot(x - A[0] - ex * t, y - A[1] - ey * t, z - A[2] - ez * t);
      if (!best || d < best.d) best = { d, set: st.i, type: st.type, axis: st.axis, src: 'clearLine' }; }
    if (best) return best; const C = q ? cen(q.s) : null; return C ? { d: Math.hypot(x - C.x, y - (C.y ?? y), z - C.z), set: null, src: 'cen' } : null; }
  function cause(x, y, z) { const m = M(), g = G(); let b = { d: 99, c: 'unknown' }; const t = (d, c, id) => { if (d < b.d) b = { d, c, id }; };
    for (const p of m.PRM) { if (Math.abs(p.x - x) > 30 || Math.abs(p.z - z) > 30) continue; t(m.primDist(p, x, y, z), (p.road ? '' : 'scenery ') + (PK[p.k] || 'prim' + p.k)); }
    if (!g.violet) for (const j of m.JEL) { if (Math.abs(j.x - x) > 6 || Math.abs(j.z - z) > 6) continue; t(Math.min(Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - clamp(y, j.y - 4, j.y), j.z - z) - .55), j.hz ? 'jelly curtain' : 'jelly'); }
    if (m.CSYS.length) t(m.spikeDist(x, y, z), 'cave spike'); const Hz = m.HAZ; if (Hz && Hz.dist) { const e = Hz.dist(x, y, z); if (e < b.d) { const h = (Hz.L || []).find(h => h.id === Hz.id); t(e, h ? h.t : 'hazard'); } }
    const hd = m.hardDist(x, y, z); if (hd < b.d - .3) b = { d: hd, c: 'other (whale/ship)' }; return b; }

  // ---- runs and hooks
  function newRun() { if (H.R && !H.R.done) endRun('abandoned'); H.R = { idx: H.runs.length + 1, bot: cfg.bot, hits: [], shield: [], hints: [], speed: [], nextV: 0, tells: [], obs: new Map(), clamp: [], sets: 0, opens: [], beat: null, over: [], setT: new Map(), max: { prims: 0, jel: 0, fish: 0 }, err: [], done: 0, lastN: 0, pend: null };
    H.runs.push(H.R); Object.assign(B, { hist: [], tgt: null, prevYaw: null, cmd: [] }); }
  window.__onEv = (k, v) => { if (k === 'startRun') newRun(); else if (k === 'runOver' && H.R) H.R.overCause = v; };
  window.__onHint = (t) => { const R = H.R; if (R && t && !R.done) R.hints.push({ t: r1(G().t), text: String(t).slice(0, 140) }); };
  function hit(kind, lost, px, py, pz) { const R = H.R, g = G(); if (!R || R.done) return; const c = cause(px, py, pz), L = lineDist(g.x, g.y, g.z);
    const m = M(), x = g.x, y = g.y, z = g.z, prims = m.PRM.filter(p => Math.abs(p.x - x) < 40 && Math.abs(p.z - z) < 40).map(p => ({ k: PK[p.k] || p.k, d: r1(m.primDist(p, x, y, z)), y: p.k === 3 ? [r1(p.y - p.b1), r1(p.y + p.b1)] : r1(p.y), at: [r1(p.x), r1(p.z)] })).sort((a, b) => a.d - b.d).slice(0, 3);
    const hard = { hardDist: r1(m.hardDist(x, y, z)), prims, spike: m.CSYS.length ? r1(m.spikeDist(x, y, z)) : null, haz: m.HAZ && m.HAZ.dist ? r1(m.HAZ.dist(x, y, z)) : null, terrainSdf: r1(window.__SDF(x, y, z)), top: r1(m.topY(x, z)) };
    let lineClr = null, cenOff = null; if (L && L.set != null) { const pts = clearLine(L.set) || []; let mh = 1e9, ms = 1e9, mp = 1e9, mk = 1e9, wq = null; for (const q of pts) { const hd = m.hardDist(q[0], q[1], q[2]); if (hd < mh) { mh = hd; wq = q; } ms = Math.min(ms, window.__SDF(q[0], q[1], q[2]) * 2); if (m.CSYS.length) mk = Math.min(mk, m.spikeDist(q[0], q[1], q[2])); for (const p of m.PRM) if (Math.abs(p.x - q[0]) < 40 && Math.abs(p.z - q[2]) < 40) mp = Math.min(mp, m.primDist(p, q[0], q[1], q[2])); } lineClr = { hard: r1(mh), prims: r1(mp), spikes: mk < 1e8 ? r1(mk) : null, rock: r1(ms), n: pts.length, worst: wq ? [r1(wq[0]), r1(wq[1]), r1(wq[2])] : null };
      const q = seg(x, z), C = q ? cen(q.s) : null; if (C && pts.length) { let b = 1e9; for (const p2 of pts) b = Math.min(b, Math.hypot(p2[0] - C.x, p2[1] - (C.y ?? p2[1]), p2[2] - C.z)); cenOff = r1(b); } }
    const bar = null, appr = (R.ap || []).filter(a => g.t - a[0] <= 3);
    R.hits.push({ t: r1(g.t), s: Math.round(dist()), kind, hard, lineClr, cenOff, appr, y: r1(g.y), lift: r1(g.lift || 0), assist: r1(g.assist || 0), idle: r1(g.idle || 0), bar, obstacle: c.c, set: L && L.set != null ? L.set : null, setType: L ? L.type : null, tail: lost, nL: M().nL, after: [], ended: false, line: L ? r1(L.d) : null, lineSrc: L ? L.src : null, onLine: !!(L && L.d < 2.5), pos: [r1(g.x), r1(g.y), r1(g.z)] });
    if (lost > 0) R.pend = { t: g.t, i: R.hits.length - 1 }; }
  window.__onRush = (type, n) => { const g = G(); H.rushHook = 1; hit(type || 'crash', n, g.x, g.y, g.z); };
  window.__onRam = (hdi, lost) => { if (H.rushHook || D().DIVES[G().di].rush) return; const g = G(); hit('head', lost, g.x, g.y, g.z); };
  window.__onCut = (k, why) => { const g = G(), m = M(); if (k === 0 || why === 'hard') return;  // cut(0) is the head hit, already logged by __onRam
    hit('tail', g.n - k, m.TF[k * 3], m.TF[k * 3 + 1], m.TF[k * 3 + 2]); };
  function endRun(why) { const R = H.R; if (!R || R.done) return; const g = G(); R.done = 1; R.len = r1(g.t); R.cause = R.capped ? 'capped' : why || R.overCause || (D().RUN && D().RUN.cause) || '?'; R.dive = D().DIVES[g.di].n; R.dist = Math.round(dist()); R.tier = tier(); R.score = g.score;
    const last = R.hits[R.hits.length - 1]; if (last && g.t - last.t < .5 && !R.capped) last.ended = true;
    if (R.speed.length && R.speed[R.speed.length - 1][0] < R.len) R.speed.push([R.len, r1(g.v), r1(dist())]);
    for (const o of R.obs.values()) if (o.seen != null && o.min < 8 && o.tc != null) R.tells.push({ k: o.k, seen: o.seen, closest: o.tc, lead: r1(o.tc - o.seen), min: r1(o.min), s: o.s });
    // set-level checks from ROAD.rushSets (the ground truth): neighbouring sets of different axes within 1.0 s of travel, sets within 1.5 s after a bend
    { const L = (sets() || []).filter(q => q.s <= R.dist + 10), vAt = q => q.v || (M().rushV ? M().rushV(q.s) : 20); R.mix = []; R.afterBend = [];
      for (let k = 1; k < L.length; k++) { const a2 = L[k - 1], b2 = L[k]; if (a2.axis !== b2.axis && b2.s - a2.s < vAt(a2) * 1.0) R.mix.push({ s0: Math.round(a2.s), s1: Math.round(b2.s), a: a2.type + '/' + a2.axis, b: b2.type + '/' + b2.axis, gap: r1((b2.s - a2.s) / vAt(a2)) }); }
      const yawAt = s2 => { const a3 = cen(s2), b3 = cen(s2 + 4); return a3 && b3 ? Math.atan2(b3.x - a3.x, b3.z - a3.z) : null; };
      for (const q of L) { const w = 1.5 * vAt(q), y0 = yawAt(q.s - w), y1 = yawAt(q.s); if (y0 != null && y1 != null && Math.abs(wrapA(y1 - y0)) > 30 * Math.PI / 180) R.afterBend.push({ s: Math.round(q.s), type: q.type, turn: Math.round(Math.abs(wrapA(y1 - y0)) * 180 / Math.PI), window: Math.round(w) }); }
      R.setTells = [...R.setT.values()].filter(o => o.at != null); delete R.setT; }
    delete R.obs; delete R.pend; delete R.ap; }
  H.endRun = endRun;
  // line of sight through the soft terrain (caves and canyon walls occlude), sampled every 2 m
  const los = (x0, y0, z0, x1, y1, z1) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.ceil(L / 2); for (let k = 1; k < n; k++) { const u = k / n; if (window.__SDF(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u) < 0) return false; } return true; };
  function observe() { const R = H.R; if (!R || R.done) return; const g = G(), m = M(); if (g.st === 'runover') { endRun(); return; } if (g.st !== 'play') return; const t = g.t, s = dist();
    while (t >= R.nextV) { const rv = m.rushV ? (() => { try { return r1(m.rushV(s)); } catch (e) { return null; } })() : null; R.speed.push([R.nextV, r1(g.v), Math.round(s), rv]); R.nextV += 5; }
    { const q = seg(g.x, g.z), b = q ? String(q.beat || '') : ''; if (b !== R.beat) { if (/open/i.test(b)) R.opens.push(r1(t)); R.beat = b; } }
    if (m.rushV && !(g.dashT > 0)) { let rv = null; try { rv = m.rushV(s); } catch (e) {} if (rv != null && g.v > rv + .5) { const l = R.over[R.over.length - 1]; if (l && t - l.t1 < .2) { l.t1 = r1(t); l.max = Math.max(l.max, r1(g.v - rv)); } else R.over.push({ t: r1(t), t1: r1(t), s: Math.round(s), v: r1(g.v), rv: r1(rv), max: r1(g.v - rv) }); } }
    { const Ld = lineDist(g.x, g.y, g.z); (R.ap = R.ap || []).push([r1(t), r1(g.y), Ld ? r1(Ld.d) : null, Ld ? Ld.set : null, B.label]); if (R.ap.length > 100) R.ap.shift(); }
    R.max.prims = Math.max(R.max.prims, m.PRM.length); R.max.jel = Math.max(R.max.jel, m.JEL.length); R.max.fish = Math.max(R.max.fish, m.nW);
    for (const h of R.hits) if (h.after.length < 3) { const dtH = t - h.t, want = [1 / 30 + .001, .2, 1][h.after.length]; if (dtH >= want) h.after.push([r1(dtH), g.n, m.nL]); }
    // shield: after a hit that scattered the tail, how long until 1 and 5 fish are back
    if (R.pend) { const h = R.hits[R.pend.i]; if (h.back1 == null && g.n >= 1) h.back1 = r1(t - R.pend.t); if (h.back5 == null && g.n >= 5) { h.back5 = r1(t - R.pend.t); R.shield.push({ t: h.t, back1: h.back1, back5: h.back5 }); R.pend = null; } }
    // obstacle sets passed (by clear line s)
    { const L = sets(); if (L) { R.sets = L.filter(q => q.s < s).length;
        // tell lead per set: first frame its gap point is within view range ahead AND in line of sight (terrain SDF) -> the frame the swimmer passes its s
        for (const q of L) { if (q.s < s - 5 || q.s > s + cfg.view * 2) continue; let o = R.setT.get(q.i); const P2 = cen(q.s); if (!P2) continue;
          if (!o) { const dd = Math.hypot(P2.x - g.x, P2.z - g.z), ah = (P2.x - g.x) * Math.sin(g.yaw) + (P2.z - g.z) * Math.cos(g.yaw) > 0; if (dd < cfg.view && ah && los(g.x, g.y, g.z, P2.x, P2.y ?? g.y, P2.z)) R.setT.set(q.i, o = { i: q.i, type: q.type, axis: q.axis, s: Math.round(q.s), seen: r1(t), at: null }); }
          if (o && o.at == null && s >= q.s) { o.at = r1(t); o.lead = r1(t - o.seen); } } } }
    // tell lead: first frame an obstacle is within view range ahead -> its closest approach
    const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw), seen = (key, k, x, z, dd, sx, pk) => { let o = R.obs.get(key); const ahead = (x - g.x) * fx + (z - g.z) * fz > 0, cd = Math.hypot(x - g.x, z - g.z);
      if (!o) { if (!(ahead && cd < cfg.view)) return; const q = seg(x, z); o = { k, seen: r1(t), min: 1e9, tc: null, s: Math.round(sx), pk: pk == null ? null : pk, ps: q ? q.s : null, rd: q ? q.d : null }; R.obs.set(key, o); } if (dd < o.min) { o.min = dd; o.tc = r1(t); } };
    for (const p of m.PRM) { if (p.k === 7 || Math.abs(p.x - g.x) > cfg.view || Math.abs(p.z - g.z) > cfg.view) continue; seen('p' + Math.round(p.x) + ',' + Math.round(p.z) + ',' + p.k, PK[p.k] || 'prim', p.x, p.z, Math.hypot(p.x - g.x, p.z - g.z) < 40 ? m.primDist(p, g.x, g.y, g.z) : 99, s, p.k); }
    for (const j of m.JEL) { if (Math.abs(j.x - g.x) > cfg.view || Math.abs(j.z - g.z) > cfg.view) continue; seen('j' + Math.round(j.cx) + ',' + Math.round(j.cz) + ',' + r1(j.cy), j.hz ? 'jelly curtain' : 'jelly', j.x, j.z, Math.hypot(j.x - g.x, j.y - g.y, j.z - g.z) - j.r, s); }
    if (m.HAZ && m.HAZ.L) for (const h of m.HAZ.L) if (h.t !== 'jelly') seen('h' + h.id + h.t, h.t, h.x, h.z, Math.max(0, h.d != null ? h.d : Math.hypot(h.x - g.x, h.z - g.z) - (h.R || 0)), s);
    // heading clamp fighting input: the bot has held a turn for 1 s, yaw has not moved, and the heading is well inside the ±70° clamp
    if (B.cmd.length) { const c0 = B.cmd[0], q = seg(g.x, g.z), rd = q && q.dir ? Math.atan2(q.dir[0], q.dir[1]) : null;
      if (t - c0.t >= 1 && B.cmd.every(c => Math.abs(c.tx) > .5 && Math.sign(c.tx) === Math.sign(c0.tx)) && Math.abs(wrapA(g.yaw - c0.yaw)) < .05 && rd != null && Math.abs(wrapA(g.yaw - rd)) < 60 * Math.PI / 180) {
        const l = R.clamp[R.clamp.length - 1]; if (l && t - l.t1 < .2) l.t1 = r1(t); else R.clamp.push({ t: r1(c0.t), t1: r1(t), tx: r1(c0.tx), off: Math.round(wrapA(g.yaw - rd) * 180 / Math.PI) }); } } }

  // ---- bots
  let bs = cfg.seed ^ 0x51f15e; const brnd = () => { bs = (bs + 0x6D2B79F5) | 0; let t = Math.imul(bs ^ (bs >>> 15), 1 | bs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(brnd() + 1e-9)) * Math.cos(2 * Math.PI * brnd());
  const key = (code, up = true) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); if (up) window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
  const B = H.bot = { mode: cfg.bot, str: null, late: 0, lates: 0, hist: [], nz: [0, 0], prevYaw: null, cmd: [], hover: 0, retryAt: 0, label: '' };
  // the ideal line: the racing line at a speed-scaled lookahead, but with an obstacle set under 1.2 s ahead it aims at the gap itself (cen at the
  // set's s), so the pursuit does not cut the corner through a tooth or bar (it did: 4 m under set #38's gap before the fix)
  function aimPoint(P) { const q = seg(P.x, P.z), s2 = q ? q.s : 0, v = Math.max(P.v, 8), look = Math.max(15, .9 * v), L = sets() || [];
    const st = L.find(o => o.s > s2 + 4 && o.s < s2 + 1.2 * v); if (st) { const C2 = cen(st.s); if (C2) { B.label = 'gap of set #' + st.i + ' ' + st.type; return C2; } }
    const C = cen(s2 + look); B.label = C ? 'racing line' : ''; return C; }
  // what a player can see: the canyon (its direction, and how close each wall is), the gap fish strings within view range (120 m, 60 m in a
  // cave) and, through the HUD's red "!", the nearest hard thing ahead (G.warn). No racing line, no ROAD.cen, no set list
  function aimSeen(P) { const m = M(), q = seg(P.x, P.z), dir = q && q.dir ? q.dir : [Math.sin(P.yaw), Math.cos(P.yaw)], cave = m.topY(P.x, P.z) > P.y + 3, view = cave ? cfg.view / 2 : cfg.view, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    let best = null, bd = 1e9, bs = null;
    for (const S of m.SCH) for (let i = S.i0; i < S.i0 + S.n; i++) { if (m.WS[i] > 0) continue; const o = i * 4, dx = m.WF[o] - P.x, dz = m.WF[o + 2] - P.z, d = Math.hypot(dx, dz);
      if (d < 5 || d > view || (dx * fx + dz * fz) / d < .45) continue; if (d < bd) { bd = d; best = i; bs = S; } }
    if (best != null) { if (bs !== B.str) { B.str = bs; B.late = brnd() < .1 ? P.t + .8 : 0; if (B.late) B.lates++; }  // 10%: the gap is picked 0.8 s late
      if (!(B.late && P.t < B.late)) { B.label = 'gap fish'; return { x: m.WF[best * 4], y: m.WF[best * 4 + 1], z: m.WF[best * 4 + 2] }; } }
    // no fish to follow (or picking late): down the canyon, nudged away from the nearer wall, at the current depth
    const l = [dir[1], -dir[0]], S = window.__SDF, wl = S(P.x - l[0] * 8, P.y, P.z - l[1] * 8), wr = S(P.x + l[0] * 8, P.y, P.z + l[1] * 8), side = clamp((wr - wl) * 2, -10, 10);
    B.label = B.late && P.t < B.late ? 'late' : 'canyon'; return { x: P.x + dir[0] * 40 + l[0] * side, y: P.y, z: P.z + dir[1] * 40 + l[1] * side }; }
  function point(tx, ty) { const m = M(), sens = (m.ST && m.ST.sens) || 1, inv = m.ST && m.ST.inv ? -1 : 1;
    const cx = clamp(Math.sign(tx) * (.06 + Math.abs(tx) * .42) / sens + B.nz[0], -1, 1), cy = clamp(-inv * Math.sign(ty) * (.06 + Math.abs(ty) * .42) / sens + B.nz[1], -1, 1);
    document.body.dispatchEvent(new PointerEvent('pointermove', { clientX: (cx + 1) / 2 * innerWidth, clientY: (cy + 1) / 2 * innerHeight, pointerType: 'mouse', pointerId: 1, bubbles: true })); }
  function steer(dt) { const g = G(), m = M(), t = g.t, yr = B.prevYaw == null ? 0 : wrapA(g.yaw - B.prevYaw) / dt; B.prevYaw = g.yaw;
    B.hist.push({ t, x: g.x, y: g.y, z: g.z, yaw: g.yaw, yr, vy: g.vy, v: g.v, warn: g.warn }); const seen = B.mode !== 'line', delay = { steady: .35, novice: .6 }[B.mode] || 0; while (B.hist.length > 1 && t - B.hist[1].t >= delay) B.hist.shift();
    const P = B.hist[0], T = seen ? aimSeen(P) : aimPoint(P); if (!T) return; const d = Math.hypot(T.x - P.x, T.z - P.z), yawNow = P.yaw + P.yr * delay * .8;
    let tx = clamp(-wrapA(Math.atan2(T.x - P.x, T.z - P.z) - yawNow) * 2.2, -1, 1), ty = clamp((Math.atan2((T.y ?? P.y) - P.y, Math.max(d, 6)) - Math.atan2(P.vy, Math.max(P.v, 1))) * 3, -1, 1);
    if (seen && P.warn) { const S = window.__SDF, hd = (a, dy) => { const x = P.x + Math.sin(P.yaw + a) * 12, z = P.z + Math.cos(P.yaw + a) * 12; return Math.min(m.hardDist(x, P.y + dy, z), S(x, P.y + dy, z) * 2); };  // the red "!": dodge to the clearer side
      const L = hd(.6, 0), Rr = hd(-.6, 0), U = hd(0, 4), Dn = hd(0, -4); if (Math.max(U, Dn) > Math.max(L, Rr)) ty = U >= Dn ? .8 : -.8; else tx = L > Rr ? -1 : 1; }
    if (seen) { const sg = { steady: .05, novice: .1 }[B.mode]; for (let k = 0; k < 2; k++) B.nz[k] += -B.nz[k] / .6 * dt + sg * Math.sqrt(2 * dt / .6) * gauss(); }
    if (B.mode === 'steady') {
      // hover (Space) in squeezes when an obstacle is under 1 s ahead
      const q = seg(P.x, P.z), sq = q && /squeeze/i.test(String(q.beat || '')), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
      const near = sq && m.PRM.some(p => p.k !== 7 && Math.hypot(p.x - P.x, p.z - P.z) < P.v * 1 && (p.x - P.x) * fx + (p.z - P.z) * fz > 0);
      if (near !== !!B.hover) { if (near) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true })); else window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true })); B.hover = near ? 1 : 0; } }
    B.cmd.push({ t, tx, yaw: g.yaw }); while (B.cmd.length > 1 && t - B.cmd[0].t > 1.05) B.cmd.shift(); point(tx, ty); }
  H.botTick = dt => { const g = G(), now = performance.now() / 1000;
    if (g.st === 'runover') { if (B.hover) { window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true })); B.hover = 0; } if (!B.retryAt) B.retryAt = now + 1.5 + brnd() * 1.5; if (now >= B.retryAt && H.runs.length < cfg.runs) { key('Space'); B.retryAt = now + 1; } return; } B.retryAt = 0;
    if (g.st === 'gift') { key('Digit1'); return; }  // the spec has no gifts; if a card shows up anyway, take the first
    if (g.st === 'play' && B.mode !== 'idle') steer(dt); else { B.hist.length = 0; B.cmd.length = 0; B.prevYaw = null; } };
  H.run = n => { const d = D(); for (let i = 0; i < n; i++) { window.__vt.adv(1000 / 30);
      try { H.botTick(1 / 30); window.__GAME.frame(1 / 30, W.cam); window.__GAME.uni(W.UF); observe(); } catch (e) { const s = String(e && e.stack || e).slice(0, 500); (H.ferr = H.ferr || []).push(s); if (H.R) H.R.err.push(s); if (H.ferr.length > 20) break; }
      if (H.R && !H.R.done && d.G.st === 'play' && d.G.t > cfg.maxrun) { H.R.capped = 1; const m = M(); if (d.DIVES[d.G.di].rush && m.rushOver) m.rushOver('cap'); else d.runOver('cap'); } }
    const g = d.G; return { st: g.st, runs: H.runs.length, done: H.runs.length >= cfg.runs && H.R && H.R.done, t: g.t, ferr: (H.ferr || []).length, tier: H.R ? tier() : 0, label: B.label }; };
  H.rushIndex = () => D().DIVES.findIndex(d => d.rush);
  H.start = i => { if (i == null) i = H.rushIndex(); D().startDive(i); };
  H.ensureRun = () => { if (!H.R && G().st === 'play') newRun(); };
}

async function playBot(br, T, cave, bot) {
  const seed = [...('rush' + bot)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  pg.on('console', m => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await pg.addInitScript(initScript, { date: DATE, seed });
  await pg.goto('file://' + path.join(T, 'page.html') + '?debug');
  await pg.evaluate(cave); await pg.evaluate(`(${worldLib.toString()})()`);
  await pg.evaluate(`(${rushLib.toString()})(${JSON.stringify({ bot, runs: NRUN, maxrun: MAXRUN, view: VIEW, seed })})`);
  const di = DIVE != null ? +DIVE : await pg.evaluate(() => window.__RH.rushIndex());
  if (di < 0) { await ctx.close(); return { skip: true }; }
  await pg.evaluate(() => window.__RH.run(15)); await pg.evaluate(i => window.__RH.start(i), di);
  const t0 = Date.now(); let st, lastLog = 0;
  for (let k = 0; k < 20000; k++) { st = await pg.evaluate(() => { window.__RH.ensureRun(); return window.__RH.run(150); }); await new Promise(r => setImmediate(r));
    if (st.ferr > 20 || st.done) break; if (Date.now() - lastLog > 15000) { lastLog = Date.now(); say(`  [${bot}] run ${st.runs} ${st.st} t=${st.t.toFixed(0)}s tier ${st.tier} ${st.label}`); } }
  const out = await pg.evaluate(() => { const H = window.__RH; if (H.R && !H.R.done) H.endRun('harness stop'); return { runs: H.runs, notes: H.notes, ferr: H.ferr || [], terr: window.__terr || [], dive: window.__dbg.DIVES[window.__dbg.G.di].n }; });
  out.errs = errs; out.wall = (Date.now() - t0) / 1000; await ctx.close(); return out;
}

function anomalies(bot, r, i) { const A = [], add = (k, msg) => A.push({ bot, run: i + 1, k, msg });
  for (const h of r.hits) if (bot === 'line' && h.onLine) add('unavoidable hit', `line bot hit ${h.obstacle} at t=${h.t} (s ${h.s}) while ${h.line} m from the ${h.lineSrc === 'clearLine' ? 'clear line of set #' + h.set : 'racing line (no ROAD.clearLine)'}`);
  if (r.len < 20 && r.cause !== 'capped' && r.cause !== 'harness stop') add('early death', `run ended at t=${r.len} s (${r.cause})`);
  for (let a = 0; a < r.hits.length; a++) { let b = a; while (b + 1 < r.hits.length && r.hits[b + 1].t - r.hits[a].t <= 3) b++; if (b - a + 1 > 2) { add('hit cluster', `${b - a + 1} hits within 3 s from t=${r.hits[a].t}: ${r.hits.slice(a, b + 1).map(h => h.obstacle).join(', ')}`); a = b; } }
  if (r.len < 15 && r.cause !== 'harness stop' && r.cause !== 'capped') add('death in the first 15 s', `run ended at t=${r.len} s (${r.cause}): the revised spec says no run can end before 15 s`);
  { const T = [0, ...(r.opens || []), r.len]; for (let k = 1; k < T.length; k++) if (T[k] - T[k - 1] > 40) add('openings too far apart', `${f1(T[k] - T[k - 1])} s between ${k === 1 ? 'the start' : 'an Opening at t=' + T[k - 1]} and ${k === T.length - 1 ? 'the end of the run' : 'the next at t=' + T[k]} (max 40 s)`); }
  for (const o of r.over || []) add('speed above rushV', `t=${o.t}–${o.t1} at s ${o.s}: ${o.v} m/s vs rushV ${o.rv} (up to +${o.max})`);
  for (const q of r.mix || []) add('mixed-axis sets within 1 s', `sets at s ${q.s0} (${q.a}) and ${q.s1} (${q.b}) are ${q.gap} s apart at design speed (min 1.0 s)`);
  for (const o of r.setTells || []) if (o.lead < 2.5) add('short set tell', `set #${o.i} ${o.type} at s ${o.s}: within ${VIEW} m at t=${o.seen}, passed at t=${o.at}: lead ${o.lead} s`);
  for (const q of r.afterBend || []) add('set right after a bend', `${q.type} set at s ${q.s} follows a ${q.turn}° bend within 1.5 s of travel (${q.window} m)`);
  for (const o of r.tells) if (o.lead < 2.5 && !(r.setTells || []).length) add('short tell', `${o.k} at s ${o.s}: first within ${VIEW} m at t=${o.seen}, closest (${o.min} m) at t=${o.closest}: lead ${o.lead} s`);
  if (bot === 'idle' && r.len < 60 && r.cause !== 'harness stop' && r.cause !== 'capped') add('idle under 60 s', `idle run lasted ${r.len} s (${r.cause})`);
  for (const c of r.clamp) add('clamp fights input', `t=${c.t}–${c.t1}: input turn ${c.tx} held, yaw did not move, heading ${c.off}° off the canyon (inside the ±70° clamp)`);
  for (const e of r.err) add('page error', e.split('\n')[0]);
  return A; }

function report(res, skipped) { const L = ['# Riptide (Canyon Rush) bot playtests', '', `Generated by \`node tools/tiderun/bots_rush.cjs\` (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, game date ${DATE}, ${NRUN} runs per bot, view range ${VIEW} m, run cap ${MAXRUN} s). Same fake world as \`bots.cjs\`.`, ''];
  if (skipped) { L.push('**Skipped:** this build has no `DIVES` entry with `rush: 1` (Riptide / Canyon Rush, `lt_features/canyonrush_spec.md`, is not merged yet). Nothing was played.', ''); return L.join('\n'); }
  const first = Object.values(res)[0]; L.push(`Played: **${[...new Set(Object.values(res).flatMap(o => o.runs.map(r => r.dive)))].join(', ')}**${DIVE != null ? ' (forced with --dive: harness self-test, not the rush mode)' : ''}.`, '');
  const notes = [...new Set(Object.values(res).flatMap(o => o.notes))]; if (notes.length) L.push('Interface notes: ' + notes.join('; '), '');
  L.push('## Per bot: run 1 and the retries', '', 'Capped runs (the ' + MAXRUN + ' s cap) are reported as "capped", not as deaths. Worst opening gap = the longest stretch between Openings (from the start, to the end), at the bot\'s own speed.', '',
    '| bot | runs | run length (median) | distance | tier | hits | ends | worst opening gap | shield back to 5 fish | min set tell lead | target | met |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  const TG = { novice: ['–', () => true], idle: ['≥ 60 s', S => med(S.map(s => s.len)) >= 60], steady: ['2–4 min', S => { const m = med(S.map(s => s.len)); return m >= 120 && m <= 240; }], line: ['tier ≥ 8', S => Math.max(...S.map(s => s.tier)) >= 8] };
  const og = r => { const T = [0, ...(r.opens || []), r.len]; let w = 0; for (let k = 1; k < T.length; k++) w = Math.max(w, T[k] - T[k - 1]); return w; };
  for (const [bot, o] of Object.entries(res)) for (const [lab, S] of [['run 1', o.runs.slice(0, 1)], ['retries', o.runs.slice(1)]]) { if (!S.length) continue; const tg = TG[bot], ends = {}; for (const r of S) ends[r.cause] = (ends[r.cause] || 0) + 1;
    L.push(`| ${bot} | ${lab} (${S.length}) | ${mmss(med(S.map(r => r.len)))} | ${f1(med(S.map(r => r.dist)))} m | ${f1(med(S.map(r => r.tier)))} | ${S.map(r => r.hits.length).join(', ')} | ${Object.entries(ends).map(([k, v]) => v + '× ' + k).join(', ')} | ${f1(Math.max(...S.map(og)))} s | ${f1(med(S.flatMap(r => r.shield.map(x => x.back5))))} s | ${f1(Math.min(...S.flatMap(r => (r.setTells || []).map(x => x.lead)), Infinity))} s | ${tg ? tg[0] : '–'} | ${tg ? (tg[1](S) ? 'yes' : '**no**') : '–'} |`); }
  const AN = []; for (const [bot, o] of Object.entries(res)) { o.runs.forEach((r, i) => AN.push(...anomalies(bot, r, i))); for (const e of [...o.errs, ...o.terr]) AN.push({ bot, run: '-', k: 'page error', msg: String(e).split('\n')[0].slice(0, 300) }); }
  L.push('', '## Anomalies', ''); if (!AN.length) L.push('None.'); else { const by = {}; for (const a of AN) (by[a.k] = by[a.k] || []).push(a); for (const [k, l] of Object.entries(by)) { L.push(`### ${k} (${l.length})`, ''); for (const a of l.slice(0, 25)) L.push(`- **${a.bot} run ${a.run}**: ${a.msg}`); if (l.length > 25) L.push(`- … ${l.length - 25} more`); L.push(''); } }
  for (const [bot, o] of Object.entries(res)) { L.push(`## ${bot}`, '', '| run | mode | length | end | distance | tier | hits | sets passed | openings | max prims/jellies/fish | hints |', '|---|---|---|---|---|---|---|---|---|---|---|');
    o.runs.forEach((r, i) => L.push(`| ${i + 1} | ${r.dive} | ${mmss(r.len)} | ${r.cause} | ${r.dist} m | ${r.tier} | ${r.hits.length} | ${r.sets} | ${(r.opens || []).length} | ${r.max.prims}/${r.max.jel}/${r.max.fish} | ${r.hints.length} |`)); L.push('');
    o.runs.forEach((r, i) => { L.push(`<details><summary>${bot} run ${i + 1}</summary>`, '');
      L.push('- hits: ' + (r.hits.map(h => `${h.t}s s${h.s} ${h.obstacle}${h.setType ? ' [set #' + h.set + ' ' + h.setType + ']' : ''} (${h.kind}, tail ${h.tail}→${(h.after || []).map(a => a[1]).join('/')}${h.ended ? ', ENDED the run' : ''}, ${h.line} m from the ${h.lineSrc || '?'} line)`).join('; ') || 'none'));
      L.push('- shield rebuilds (1 / 5 fish back): ' + (r.shield.map(x => `${x.t}s: ${x.back1} / ${x.back5} s`).join(', ') || 'none'));
      L.push('- speed every 5 s (m/s @ m): ' + r.speed.map(x => `${x[1]}@${x[2]}`).join(' '));
      L.push(`- tells (obstacles passed within 8 m): ${r.tells.length}, lead min ${f1(Math.min(...r.tells.map(x => x.lead), Infinity))} s, median ${f1(med(r.tells.map(x => x.lead)))} s`);
      L.push('- hints: ' + (r.hints.map(h => `${h.t}s "${h.text.slice(0, 70)}"`).join(' · ') || 'none'), '', '</details>', ''); }); }
  return L.join('\n'); }

(async () => {
  const T = buildPage({ lenient: true }), cave = caveSrc(), br = await chromium.launch({ headless: true }), res = {};
  fs.mkdirSync(OUT, { recursive: true }); let skipped = false;
  for (const bot of BOTS) { say(`rush bot ${bot}…`); const o = await playBot(br, T, cave, bot);
    if (o.skip) { skipped = true; console.log('Riptide (Canyon Rush) is not in this build (no DIVES entry with rush: 1): skipping the rush bots. Use --dive N to self-test the harness on another mode.'); break; }
    res[bot] = o; o.runs.forEach((r, i) => fs.writeFileSync(path.join(OUT, `rush-${bot}-${i + 1}.json`), JSON.stringify(r)));
    say(`  ${bot}: ${o.runs.map(r => `${mmss(r.len)} ${r.cause} tier ${r.tier} ${r.hits.length} hits`).join(' | ')} (${Math.round(o.wall)} s wall, ${o.errs.length + o.ferr.length + o.terr.length} errors)`); }
  await br.close(); fs.writeFileSync(REPORT, report(res, skipped)); say('report', REPORT);
  if (!arg('keep', false)) fs.rmSync(T, { recursive: true, force: true }); else say('kept', T);
})().catch(e => { console.error(e); process.exit(1); });
