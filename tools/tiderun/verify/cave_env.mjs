// Tide Run verifier B: cave envelope checks against the swimmer's turning envelope.
//
// Usage:
//   node tools/tiderun/verify/cave_env.mjs                      baseline: today's Endless caveSystem() caves (50 caves)
//   node tools/tiderun/verify/cave_env.mjs --road               Tide Road caves from game/road.js (ROAD.reset/build), zones by ROAD.seg().nExp
//   options: --caves 50  --swi 2 (0 Manta, 1 Shellback, 2 Sailfin)  --n 12 (design tail; road mode uses nExp)
//            --top -36 (seabed / plateau top when the CSYS entry has no `top`)  --seed 1  --km 12 (road length to walk)
//            --verbose (one line per cave)  --json file (dump everything)
//
// Distance function = the renderer's caveD() in src/stream.src.html (l.87-99): per segment a capsule (radius lerped
// ra..rb along the axis) or, for a negative radius, an ellipsoidal chamber (-R horizontal, -V vertical):
//   e = (|(q.x, q.y*R/V, q.z)| - R) * (V/R); the nearest segment wins; systems further than C.R+30 from (C.x,C.y,C.z) are skipped
//   (cvh, ls.js l.322); dc > 8 -> no cave; then dc += 1.3*fbm(p*.13,2) + .45*fbm(p*.45,2) (wall noise, up to +-1.31 m).
// Rock = min(max(terrain, -dc), y + 63.5) (sdG3 l.134/136: the cave carves terrain; bedrock at -63.5).
// Terrain is approximated by a flat top at C.top ?? --top (the GPU terrain is not available headless).
// Hard objects (tail cuts): spikeDist() from ls.js (stalactites/stalagmites), run on the same CSYS.
import { makeCtx } from './lib/gamectx.mjs';
import { exists } from './lib/extract.mjs';
import { SWIM, speedOf, rtOf, stepModel, newState, DT, wrapA } from './model.mjs';
import fs from 'fs';

// ---------------------------------------------------------------- renderer noise (S_N in stream.src.html l.18-33)
const hu = x => { let v = (Math.imul(x >>> 0, 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22) ^ v) >>> 0; };
const h3 = (x, y, z) => hu((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) * 2.3283064e-10;
function n3(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), wx = x - ix, wy = y - iy, wz = z - iz, sx = wx * wx * (3 - 2 * wx), sy = wy * wy * (3 - 2 * wy), sz = wz * wz * (3 - 2 * wz);
  const L = (a, b, t) => a + (b - a) * t;
  const a = L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), sx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), sx), sy);
  const b = L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), sx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), sx), sy);
  return L(a, b, sz) * 2 - 1; }
// M3 = mat3x3f(0,.8,.6, -.8,.36,-.48, -.6,-.48,.64) (column-major): M3*q = c0*q.x + c1*q.y + c2*q.z
function fbm(x, y, z, o) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); const nx = (0 * x - .8 * y - .6 * z) * 2.03 + 1.3, ny = (.8 * x + .36 * y - .48 * z) * 2.03 + 7.1, nz = (.6 * x - .48 * y + .64 * z) * 2.03 + 4.7; x = nx; y = ny; z = nz; a *= .5; } return s; }

// ---------------------------------------------------------------- distance functions
export function caveD(Cs, x, y, z, noise = true) {
  let dc = 1e3, inS = false;
  for (const C of Cs) { const cy = C.y ?? -48; if (Math.hypot(x - C.x, y - cy, z - C.z) >= C.R + 30) continue; inS = true;
    for (const q of C.segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, px = x - ax, py = y - ay, pz = z - az;
      const h = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4))), cx = ax + ex * h, cyy = ay + ey * h, cz = az + ez * h; let e;
      if (q[3] < 0) { const R = -q[3], r = -q[7]; e = (Math.hypot(x - cx, (y - cyy) * R / r, z - cz) - R) * (r / R); } else e = Math.hypot(x - cx, y - cyy, z - cz) - (q[3] + (q[7] - q[3]) * h);
      if (e < dc) dc = e; } }
  if (!inS || dc > 8) return 1e3;
  return noise ? dc + 1.3 * fbm(x * .13, y * .13, z * .13, 2) + .45 * fbm(x * .45, y * .45, z * .45, 2) : dc;
}
// signed distance to rock (positive = open water)
export const rock = (Cs, top, x, y, z, noise = true) => Math.min(Math.max(y - top(x, z), -caveD(Cs, x, y, z, noise)), y + 63.5);

// ---------------------------------------------------------------- envelope requirements
export function envelope(Rt) { return { Rt, tunnel: Math.max(7, .55 * Rt + 3), bend: Rt + 4, chamberR: Rt + 5, chamberV: 10, slope: 28, yLo: -58, yHi: -10, roof: 4 }; }
export const rtExp = (n, swi = 2) => rtOf(speedOf(swi, n), swi);

// ---------------------------------------------------------------- geometry analysis of one CSYS entry
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function inSeg(q, p, slack = 0) { const A = [q[0], q[1], q[2]], B = [q[4], q[5], q[6]], e = sub(B, A), t = Math.min(1, Math.max(0, dot(sub(p, A), e) / Math.max(dot(e, e), 1e-4))), c = [A[0] + e[0] * t, A[1] + e[1] * t, A[2] + e[2] * t];
  if (q[3] < 0) { const R = -q[3], V = -q[7]; return (Math.hypot(p[0] - c[0], (p[1] - c[1]) * R / V, p[2] - c[2]) - R) * (V / R) < slack; } return len(sub(p, c)) - (q[3] + (q[7] - q[3]) * t) < slack; }

export function graph(C, topY) {
  const nodes = [], edges = [];
  const node = (p, ch) => { for (let i = 0; i < nodes.length; i++) if (len(sub(nodes[i].p, p)) < 1.0) { if (ch) nodes[i].ch = ch; return i; } nodes.push({ p, ch: ch || null, adj: [] }); return nodes.length - 1; };
  C.segs.forEach((q, si) => { if (q[3] < 0) { const A = [q[0], q[1], q[2]], B = [q[4], q[5], q[6]]; node([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], { si, R: -q[3], V: -q[7], hl: len(sub(B, A)) / 2, ax: len(sub(B, A)) > .1 ? nrm(sub(B, A)) : [1, 0, 0] }); } });
  C.segs.forEach((q, si) => { if (q[3] >= 0) { const a = node([q[0], q[1], q[2]]), b = node([q[4], q[5], q[6]]); edges.push({ si, a, b, r: Math.min(q[3], q[7]), L: len(sub(nodes[b].p, nodes[a].p)), k: 't' }); } });
  const link = (a, b, k) => { if (a === b || edges.some(e => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return; edges.push({ a, b, k, r: 99, L: len(sub(nodes[a].p, nodes[b].p)) }); };
  nodes.forEach((n, i) => { if (n.ch) return; C.segs.forEach((q, si) => { if (q[3] < 0 && inSeg(q, n.p, .5)) link(i, nodes.findIndex(m => m.ch && m.ch.si === si), 'ch'); }); });
  // a tunnel end lying inside another tunnel (a branch off mid-segment): join it to the nearer end of that tunnel
  nodes.forEach((n, i) => { if (n.ch) return; for (const e of edges) { if (e.k !== 't' || e.a === i || e.b === i) continue; if (inSeg(C.segs[e.si], n.p, -.5)) { const da = len(sub(nodes[e.a].p, n.p)), db = len(sub(nodes[e.b].p, n.p)); link(i, da < db ? e.a : e.b, 'in'); } } });
  for (const [k, e] of edges.entries()) { nodes[e.a].adj.push(k); nodes[e.b].adj.push(k); }
  nodes.forEach(n => { n.ent = !n.ch && n.p[1] >= topY(n.p[0], n.p[2]) - 1; });
  return { nodes, edges };
}

export function analyse(C, env, topY) {
  const g = graph(C, topY), out = { tunnels: [], chambers: [], fails: {} };
  const fail = (k, v) => { (out.fails[k] = out.fails[k] || []).push(v); };
  let yLo = 1e9, yHi = -1e9;
  for (const e of g.edges) { if (e.k !== 't') continue; const q = C.segs[e.si], A = g.nodes[e.a].p, B = g.nodes[e.b].p, hl = Math.hypot(B[0] - A[0], B[2] - A[2]), dy = B[1] - A[1], slope = Math.atan2(Math.abs(dy), hl) * 180 / Math.PI;
    const ent = g.nodes[e.a].ent || g.nodes[e.b].ent, roofY = Math.max(A[1] + q[3], B[1] + q[7]), floorY = Math.min(A[1] - q[3], B[1] - q[7]);
    const roof = ent ? null : Math.min(topY(A[0], A[2]), topY(B[0], B[2])) - roofY;
    out.tunnels.push({ si: e.si, r: e.r, L: e.L, slope, ent, roof });
    if (e.r < env.tunnel - 1e-6) fail('tunnel', e.r); if (slope > env.slope) fail('slope', slope); if (roof != null && roof < env.roof) fail('roof', roof);
    yLo = Math.min(yLo, floorY); if (!ent) yHi = Math.max(yHi, roofY); }
  for (const n of g.nodes) if (n.ch) { const c = n.ch; out.chambers.push({ R: c.R, V: c.V, hl: c.hl, y: n.p[1], roof: topY(n.p[0], n.p[2]) - (n.p[1] + c.V) });
    if (c.R < env.chamberR) fail('chamberR', c.R); if (c.V < env.chamberV) fail('chamberV', c.V); yLo = Math.min(yLo, n.p[1] - c.V); yHi = Math.max(yHi, n.p[1] + c.V);
    const rf = topY(n.p[0], n.p[2]) - (n.p[1] + c.V); if (rf < env.roof) fail('roof', rf); }
  if (!out.chambers.some(c => c.R >= env.chamberR && c.V >= env.chamberV)) fail('noTurnChamber', 1);
  out.yLo = yLo; out.yHi = yHi; if (yLo < env.yLo) fail('yLo', yLo); if (yHi > env.yHi) fail('yHi', yHi);
  // bends along every tunnel->tunnel junction (chambers excluded: they are judged as chambers)
  out.bends = [];
  g.nodes.forEach((n, i) => { if (n.ch) return; const ts = n.adj.map(k => g.edges[k]).filter(e => e.k === 't'); if (n.adj.some(k => g.edges[k].k === 'ch')) return;
    for (let a = 0; a < ts.length; a++) for (let b = a + 1; b < ts.length; b++) { const ea = ts[a], eb = ts[b], pa = g.nodes[ea.a === i ? ea.b : ea.a].p, pb = g.nodes[eb.a === i ? eb.b : eb.a].p;
      const d1 = nrm(sub(n.p, pa)), d2 = nrm(sub(pb, n.p)), th = Math.acos(Math.max(-1, Math.min(1, dot(d1, d2)))); if (th < .02) continue;
      const R = Math.min(ea.L, eb.L) / 2 / Math.tan(th / 2); out.bends.push({ deg: th * 180 / Math.PI, R, junction: ts.length > 2 }); if (R < env.bend) fail('bend', R); } });
  // renderer bounding sphere: cvh = (C.x, C.y, C.z, C.R + 30) must contain every segment's volume (+8 m for the dc<8 band)
  let bOut = 0; for (const q of C.segs) for (const o of [0, 4]) { const r = q[3] < 0 ? Math.max(-q[3], -q[7]) : q[o + 3]; bOut = Math.max(bOut, Math.hypot(q[o] - C.x, q[o + 1] - (C.y ?? -48), q[o + 2] - C.z) + r - (C.R + 30)); }
  out.bound = bOut; if (bOut > 0) fail('bound', bOut);
  out.graph = g; return out;
}

// ---------------------------------------------------------------- flying
function pilot(s, path, cum, st, Ld, K) { // pure pursuit along a polyline; returns {tx, ty}; st = {i} progress index
  const p = [s.x, s.y, s.z]; let best = 1e9, bi = st.i, bt = 0;
  for (let i = Math.max(0, st.i - 1); i < Math.min(path.length - 1, st.i + 4); i++) { const A = path[i], e = sub(path[i + 1], A), t = Math.min(1, Math.max(0, dot(sub(p, A), e) / Math.max(dot(e, e), 1e-6))), d = len(sub(p, [A[0] + e[0] * t, A[1] + e[1] * t, A[2] + e[2] * t])); if (d < best) { best = d; bi = i; bt = t; } }
  st.i = bi; st.s = cum[bi] + bt * (cum[bi + 1] - cum[bi]); let sT = st.s + Ld, k = bi; while (k < path.length - 2 && cum[k + 1] < sT) k++;
  const t = Math.min(1, Math.max(0, (sT - cum[k]) / Math.max(cum[k + 1] - cum[k], 1e-6))), T = [path[k][0] + (path[k + 1][0] - path[k][0]) * t, path[k][1] + (path[k + 1][1] - path[k][1]) * t, path[k][2] + (path[k + 1][2] - path[k][2]) * t];
  const d = sub(T, p), yawT = Math.atan2(d[0], d[2]), pitT = Math.atan2(d[1], Math.hypot(d[0], d[2])), pitNow = Math.atan2(s.vy, Math.max(s.v, 1));
  return { tx: -wrapA(yawT - s.yaw) * K, ty: (pitT - pitNow) * K * 1.6 };
}
export function fly(path, sim, P) { // sim = { clr(x,y,z), hard(x,y,z) }; P = model params; tries several lookaheads, keeps the best
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + len(sub(path[i], path[i - 1]))); const total = cum[cum.length - 1];
  let best = null;
  for (const [Ld, K] of [[5, 3], [8, 3], [12, 3], [8, 6]]) {
    const d0 = sub(path[1], path[0]), s = newState({ x: path[0][0], y: path[0][1], z: path[0][2], yaw: Math.atan2(d0[0], d0[2]), v: speedOf(P.swi, P.n) }), st = { i: 0, s: 0 };
    let minC = 1e9, minH = 1e9, scrape = 0, maxDev = 0, where = null;
    for (let t = 0; t < (total / s.v) * 3 + 8; t += DT) { stepModel(s, pilot(s, path, cum, st, Ld, K), DT, P);
      const c = sim.clr(s.x, s.y, s.z); if (c < minC) { minC = c; where = [s.x, s.y, s.z]; } if (c < 1.5) scrape += DT; if (sim.hard) minH = Math.min(minH, sim.hard(s.x, s.y, s.z));
      if (st.s >= total - 2) break; }
    const r = { Ld, K, minC, minH, scrape, done: st.s >= total - 2, where }; if (!best || r.minC > best.minC) best = r; }
  return best;
}
// best horizontal U-turn inside a volume: centre c, horizontal axis a, half-length hl, half-width w (searches offsets and turn-in points)
export function uTurnIn(sim, c, a, hl, w, P) {
  const perp = [a[2], 0, -a[0]]; let best = null;
  for (let oi = -4; oi <= 4; oi++) { const o = oi / 4 * Math.max(0, w - 1);
    for (const f of [0, .25, .5, .75, 1]) { const u0 = -(hl + w * .6), x0 = c[0] + a[0] * u0 + perp[0] * o, z0 = c[2] + a[2] * u0 + perp[2] * o;
      if (sim.clr(x0, c[1], z0) < 1.5) continue;
      const s = newState({ x: x0, y: c[1], z: z0, yaw: Math.atan2(a[0], a[2]), v: speedOf(P.swi, P.n) }), straight = f * (2 * hl + w * 1.2) / s.v; let minC = 1e9, rev = -1;
      for (let t = 0; t < 12; t += DT) { const lock = t >= straight && rev < 0; stepModel(s, { tx: lock ? 1 : 0, ty: (c[1] - s.y) * .3 }, DT, Object.assign({}, P, { hover: lock && P.hover }));
        minC = Math.min(minC, sim.clr(s.x, s.y, s.z)); if (rev < 0 && t > straight && Math.cos(s.yaw - Math.atan2(a[0], a[2])) < -.995) rev = t; if (rev >= 0 && t > rev + .6) break; }
      if (rev < 0) continue; const r = { minC, o, f }; if (!best || r.minC > best.minC) best = r; } }
  return best || { minC: -99 };
}

// route polylines: from the first entrance to every other entrance and to every dead end
export function routes(C, g, topY) {
  const ents = g.nodes.map((n, i) => n.ent ? i : -1).filter(i => i >= 0); if (!ents.length) return [];
  const e0 = ents.includes(g.nodes.findIndex(n => len(sub(n.p, [C.segs[0][0], C.segs[0][1], C.segs[0][2]])) < 1)) ? g.nodes.findIndex(n => len(sub(n.p, [C.segs[0][0], C.segs[0][1], C.segs[0][2]])) < 1) : ents[0];
  const prev = new Map([[e0, -1]]), Qu = [e0]; while (Qu.length) { const i = Qu.shift(); for (const k of g.nodes[i].adj) { const e = g.edges[k], j = e.a === i ? e.b : e.a; if (!prev.has(j)) { prev.set(j, i); Qu.push(j); } } }
  const goals = [...prev.keys()].filter(i => i !== e0 && (g.nodes[i].ent || (g.nodes[i].adj.length === 1 && !g.nodes[i].ch)));
  const R = [];
  for (const gi of goals) { const ids = []; for (let i = gi; i >= 0; i = prev.get(i)) ids.unshift(i);
    const pts = ids.map(i => g.nodes[i].p.slice());
    // entrance: enter where the shaft/ramp centreline crosses top+3; approach from 45 m out, level, along the entry heading
    const fixEnd = (pts, rev) => { const P0 = rev ? pts[pts.length - 1] : pts[0], P1 = rev ? pts[pts.length - 2] : pts[1], ty = topY(P0[0], P0[2]) + 3;
      let W = P0; if (P0[1] > ty && P1[1] < ty) { const t = (P0[1] - ty) / (P0[1] - P1[1]); W = [P0[0] + (P1[0] - P0[0]) * t, ty, P0[2] + (P1[2] - P0[2]) * t]; }
      let h = [P1[0] - W[0], 0, P1[2] - W[2]]; if (Math.hypot(h[0], h[2]) < 3) { const P2 = rev ? pts[pts.length - 3] : pts[2]; if (P2) h = [P2[0] - W[0], 0, P2[2] - W[2]]; } h = nrm(h);
      const S = [W[0] - h[0] * 45, Math.max(W[1], ty + 1), W[2] - h[2] * 45]; if (rev) { pts[pts.length - 1] = W; pts.push(S); } else { pts[0] = W; pts.unshift(S); } };
    fixEnd(pts, false); if (g.nodes[gi].ent) fixEnd(pts, true);
    R.push({ goal: gi, exit: g.nodes[gi].ent, pts, ids }); }
  return R;
}

// ---------------------------------------------------------------- full check of a set of caves
export function checkCaves(list, o) { // list: [{ C, Cs (all systems in that build), env, P, top }]
  const res = [];
  for (const it of list) { const { C, Cs, env, P } = it, topY = it.topY;
    const sim = { clr: (x, y, z) => rock(Cs, topY, x, y, z), hard: o.hard ? (x, y, z) => o.hard(Cs, x, y, z) : null };
    const A = analyse(C, env, topY), rts = routes(C, A.graph, topY), flights = [];
    for (const r of rts) flights.push(Object.assign({ exit: r.exit, n: r.ids.length }, fly(r.pts, sim, P)));
    const turns = []; for (const n of A.graph.nodes) if (n.ch) { const c = n.ch; turns.push({ R: c.R, V: c.V, best: uTurnIn(sim, n.p, c.ax, c.hl, c.R, P), hover: P.swi !== 2 ? uTurnIn(sim, n.p, c.ax, c.hl, c.R, Object.assign({}, P, { hover: 1 })) : null }); }
    const dead = []; for (const r of rts) if (!r.exit) { const ids = r.ids, n = A.graph.nodes[ids[ids.length - 1]], m = A.graph.nodes[ids[ids.length - 2]], e = A.graph.edges.find(e => (e.a === ids[ids.length - 1] && e.b === ids[ids.length - 2]) || (e.b === ids[ids.length - 1] && e.a === ids[ids.length - 2]));
      const ax = nrm([n.p[0] - m.p[0], 0, n.p[2] - m.p[2]]), L = Math.hypot(n.p[0] - m.p[0], n.p[2] - m.p[2]), c = [n.p[0] - ax[0] * L / 2, (n.p[1] + m.p[1]) / 2, n.p[2] - ax[2] * L / 2];
      dead.push({ r: e ? e.r : 0, best: uTurnIn(sim, c, ax, L / 2, e ? e.r : 3, P) }); }
    res.push({ C, A, flights, turns, dead, env, label: it.label }); }
  return res;
}

function pct(a, b) { return b ? (100 * a / b).toFixed(0) + '%' : '-'; }
const q = (arr, p) => { if (!arr.length) return NaN; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
export function report(res, title) {
  const T = res.flatMap(r => r.A.tunnels), B = res.flatMap(r => r.A.bends), CH = res.flatMap(r => r.A.chambers), F = res.flatMap(r => r.flights), U = res.flatMap(r => r.turns), DE = res.flatMap(r => r.dead);
  const env = res[0] && res[0].env; if (!env) { console.log('no caves'); return {}; }
  const failK = ['tunnel', 'bend', 'chamberR', 'chamberV', 'noTurnChamber', 'slope', 'roof', 'yLo', 'yHi', 'bound'];
  console.log(`\n== ${title}: ${res.length} caves, ${T.length} tunnel segments, ${CH.length} chambers, ${F.length} flown routes`);
  if (res.every(r => r.env.Rt === env.Rt)) console.log(`envelope at Rt ${env.Rt.toFixed(1)} m: tunnel r >= ${env.tunnel.toFixed(1)}, bend R >= ${env.bend.toFixed(1)}, chamber R >= ${env.chamberR.toFixed(1)} & V >= 10, slope <= 28°, y in [-58,-10], roof >= 4`);
  console.log('caves failing each rule: ' + failK.map(k => `${k} ${pct(res.filter(r => r.A.fails[k]).length, res.length)}`).join(' | '));
  console.log(`caves passing every rule: ${res.filter(r => !Object.keys(r.A.fails).length).length}/${res.length}`);
  console.log(`tunnel radius: min ${q(T.map(t => t.r), 0).toFixed(1)}  p50 ${q(T.map(t => t.r), .5).toFixed(1)}  max ${q(T.map(t => t.r), .999).toFixed(1)} m; below min ${pct(T.filter(t => t.r < t.r * 0 + (env.tunnel)).length, T.length)} of segments`);
  console.log(`slopes: p50 ${q(T.map(t => t.slope), .5).toFixed(0)}°  p90 ${q(T.map(t => t.slope), .9).toFixed(0)}°  max ${q(T.map(t => t.slope), .999).toFixed(0)}°; > 28°: ${pct(T.filter(t => t.slope > 28).length, T.length)}, > 37° (unflyable): ${pct(T.filter(t => t.slope > 36.9).length, T.length)}; entrance segments p50 ${q(T.filter(t => t.ent).map(t => t.slope), .5).toFixed(0)}°`);
  if (B.length) console.log(`bends: ${B.length}, deflection p50 ${q(B.map(b => b.deg), .5).toFixed(0)}° max ${q(B.map(b => b.deg), .999).toFixed(0)}°; centreline radius p10 ${q(B.map(b => b.R), .1).toFixed(1)} p50 ${q(B.map(b => b.R), .5).toFixed(1)} m; below min ${pct(B.filter(b => b.R < env.bend).length, B.length)}`);
  if (CH.length) console.log(`chambers: R p50 ${q(CH.map(c => c.R), .5).toFixed(1)} (min ${q(CH.map(c => c.R), 0).toFixed(1)}), V p50 ${q(CH.map(c => c.V), .5).toFixed(1)} (min ${q(CH.map(c => c.V), 0).toFixed(1)}) m; R ok ${pct(CH.filter(c => c.R >= env.chamberR).length, CH.length)}, V ok ${pct(CH.filter(c => c.V >= 10).length, CH.length)}; caves with no chamber ${pct(res.filter(r => !r.A.chambers.length).length, res.length)}`);
  const roofs = T.filter(t => t.roof != null).map(t => t.roof); if (roofs.length) console.log(`roof cover (interior tunnels, vs flat top): p10 ${q(roofs, .1).toFixed(1)} p50 ${q(roofs, .5).toFixed(1)} m; < 4 m ${pct(roofs.filter(r => r < 4).length, roofs.length)}`);
  console.log(`y extent: lowest floor ${Math.min(...res.map(r => r.A.yLo)).toFixed(1)}, highest interior roof ${Math.max(...res.map(r => r.A.yHi)).toFixed(1)}; renderer bound overflow in ${res.filter(r => r.A.fails.bound).length} caves`);
  console.log(`flights (pure pursuit on the centreline, best of 4 pilots): reached the end ${pct(F.filter(f => f.done).length, F.length)}; min wall clearance p10 ${q(F.map(f => f.minC), .1).toFixed(2)} p50 ${q(F.map(f => f.minC), .5).toFixed(2)} m; hit rock (<0) ${pct(F.filter(f => f.minC < 0).length, F.length)}, scraped (<1.5) ${pct(F.filter(f => f.minC < 1.5).length, F.length)}; spike hits ${pct(F.filter(f => f.minH < 0).length, F.length)}`);
  const Fe = F.filter(f => f.exit); if (Fe.length) console.log(`  through-routes (entrance->exit): ${Fe.length}, clean (>=1.5 m) ${pct(Fe.filter(f => f.minC >= 1.5).length, Fe.length)}`);
  if (U.length) console.log(`chamber U-turns (best line, full lock, no hover): fit with >= 1.5 m ${pct(U.filter(u => u.best.minC >= 1.5).length, U.length)}, touch rock ${pct(U.filter(u => u.best.minC < 0).length, U.length)}; min clearance p50 ${q(U.map(u => u.best.minC), .5).toFixed(2)} m` + (U[0].hover ? `; with hover fit ${pct(U.filter(u => u.hover.minC >= 1.5).length, U.length)}` : ''));
  if (DE.length) console.log(`dead ends: ${DE.length} (${(DE.length / res.length).toFixed(1)} per cave), U-turn possible at the end (>= 0 m clearance): ${pct(DE.filter(d => d.best.minC >= 0).length, DE.length)}`);
  return { T, B, CH, F, U, DE };
}

// ---------------------------------------------------------------- CLI
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
if (import.meta.url === 'file://' + process.argv[1]) {
  const swi = +arg('swi', 2), verbose = !!arg('verbose', false);
  const ctx = makeCtx({ dmix: arg('road', false) ? { run: 1 } : {}, modules: arg('road', false) ? ['game/road.js'] : [] });
  const hardFast = (Cs, x, y, z) => { if (ctx.__hc !== Cs) { ctx.__hc = Cs; ctx.CSYS.length = 0; ctx.CSYS.push(...Cs); } return ctx.spikeDist(x, y, z); };
  let res;
  if (!arg('road', false)) {
    const N = +arg('caves', 50), n = +arg('n', 12), top0 = +arg('top', ctx.run('D.floor')), Rt = rtExp(n, swi), env = envelope(Rt), P = { swi, n }, list = [];
    for (let r = 0, k = 0; list.length < N && r < 30; r++) for (let i = -r; i <= r && list.length < N; i++) for (let j = -r; j <= r && list.length < N; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      ctx.run('CSYS.length = 0; SPOTS.length = 0;'); ctx.call(`caveSystem(${i}, ${j})`); const C = ctx.run('CSYS[0]'); if (!C) continue; const Cc = JSON.parse(JSON.stringify(C));
      list.push({ C: Cc, Cs: [Cc], env, P, topY: () => (Cc.top ?? top0), label: `cell ${i},${j}` }); }
    console.log(`Baseline: today's Endless caveSystem() (ls.js), seabed top ${top0} m (flat), ${SWIM[swi].n} at tail ${n}: v ${speedOf(swi, n).toFixed(1)} m/s, Rt ${Rt.toFixed(1)} m`);
    res = checkCaves(list, { hard: hardFast });
  } else {
    if (!exists('game/road.js')) { console.log('FAIL: --road given but game/road.js does not exist'); process.exit(1); }
    const seed = +arg('seed', 1), km = +arg('km', 12), top0 = arg('top', null);
    ctx.call(`ROAD.reset(${seed})`); const seen = new Map(), caps = []; ctx.run('var __TOP = (x, z) => (ROAD.height ? ROAD.height(x, z) : -14);');  // spikes need the real top surface (A.hS)
    for (let s = 0; s <= km * 1000; s += 300) { const p = s === 0 ? { x: 0, z: 0 } : ctx.call(`ROAD.ahead(0, 0, ${s})`); if (!p) break;
      ctx.run('PRM.length = 0; MESAS.length = 0; CSYS.length = 0; SPOTS.length = 0; GROT.length = 0; CAVES.length = 0;'); ctx.call(`ROAD.build(${p.x}, ${p.z})`);
      const Cs = JSON.parse(JSON.stringify(ctx.run('CSYS'))), nseg = Cs.reduce((a, C) => a + C.segs.length, 0);
      const near = Cs.filter(C => { const sg = ctx.call(`ROAD.seg(${C.x}, ${C.z})`); return sg && Math.abs(sg.d) < 150; }).length;
      caps.push({ s, sys: Cs.length, nseg, near });
      for (const C of Cs) { const key = Math.round(C.x) + ',' + Math.round(C.z); if (seen.has(key)) continue; const sg = ctx.call(`ROAD.seg(${C.x}, ${C.z})`) || {}; const nE = sg.nExp ?? 12;
        seen.set(key, { C, Cs, env: envelope(rtExp(nE, 2)), P: { swi, n: nE }, topY: () => (C.top ?? C.plateau ?? C.ptop ?? (top0 != null ? +top0 : -14)), label: `s=${s} zone ${sg.zone} nExp ${nE}`, zone: sg.zone }); } }
    console.log(`Tide Road caves (game/road.js, seed ${seed}, ${km} km walked): ${seen.size} unique systems; stubbed globals: ${[...new Set(ctx.__stubbed)].join(', ') || 'none'}`);
    const bad = caps.filter(c => c.sys > 8 || c.nseg > 96 || c.near > 2); console.log((bad.length ? 'FAIL' : 'PASS') + ` capacity per build (<= 8 systems, <= 96 segments, <= 2 caves within 150 m of the road): worst systems ${Math.max(...caps.map(c => c.sys))}, segments ${Math.max(...caps.map(c => c.nseg))}, near-road ${Math.max(...caps.map(c => c.near))}`);
    if (!seen.size) console.log('FAIL: ROAD.build produced no cave systems in ' + km + ' km');
    res = checkCaves([...seen.values()], { hard: hardFast });
    for (const z of [1, 2, 3, 4]) { const sub2 = res.filter((r, i) => [...seen.values()][i].zone === z); if (sub2.length) report(sub2, `zone ${z}`); }
  }
  const all = report(res, arg('road', false) ? 'all Tide Road caves' : 'today\'s caves (baseline)');
  if (verbose) for (const r of res) console.log(`${r.label.padEnd(14)} segs ${String(r.C.segs.length).padStart(2)} ch ${r.A.chambers.length} fails: ${Object.entries(r.A.fails).map(([k, v]) => k + '×' + v.length).join(' ') || 'none'} | flights minC ${r.flights.map(f => f.minC.toFixed(1)).join(',')} | U ${r.turns.map(u => u.best.minC.toFixed(1)).join(',')}`);
  const pass = res.length && res.every(r => !Object.keys(r.A.fails).length) && all.F.every(f => f.minC >= 1.5) && all.U.every(u => u.best.minC >= 1.5);
  console.log(`\n${pass ? 'PASS' : 'FAIL'}: envelope ${pass ? 'holds' : 'violated'} for ${res.length} caves`);
  if (arg('json', false)) fs.writeFileSync(arg('json'), JSON.stringify(res.map(r => ({ label: r.label, fails: r.A.fails, tunnels: r.A.tunnels, bends: r.A.bends, chambers: r.A.chambers, flights: r.flights, turns: r.turns, dead: r.dead })), null, 1));
}
