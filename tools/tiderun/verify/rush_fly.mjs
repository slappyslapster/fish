// Tide Run verifier B: Riptide (rush) fairness. Re-flies every obstacle set's ROAD.clearLine(i) with the model.mjs swimmer
// (Riptide speed, heading ease and forward carry included) against the set's real obstacles, for several seeds up to tier 10.
//
// Usage: node tools/tiderun/verify/rush_fly.mjs [--seeds 10] [--tier 10] [--swi 2] [--verbose]
//
// Obstacles (all treated as hard; ls.js step() calls rushHit when hardDist < 0.7):
//   prims from ROAD.pieces() (gate panels and bars = boxes k3, pillars = spires k5, arches k4) with ls.js primDist();
//   jelly curtains: a plane across the canyon at the set, open only within the gap circle (gap.r = gw/2 + 1.5) around the gap centre;
//   urchin floors: ellipse 22 x 13 m around the site, spines up to 3.5 m above the site's floor (FL - 2);
//   sandfalls: a pour band from the rim on side sd, w = 0.9·W inward, 40 m long, always pouring (worst case).
// Pilots: "ideal" = pure pursuit, no delay; "delayed" = commands reach the swimmer 0.35 s late (a human's reaction); best of 5 look-ahead/gain settings.
// Speeds: the Sailfin at the envelope speed vEnv(s) (road.js sizes for it), plus the Sailfin holding Dash (+4 m/s) and Manta / Shellback at rushV.
// Pass = min hard distance >= 0.7 m along the whole line. Soft canyon walls (ROAD.height) are reported, never counted as a fail.
import { makeCtx } from './lib/gamectx.mjs';
import { SWIM, stepModel, newState, DT, wrapA, rtOf, rushV } from './model.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const NSEED = +arg('seeds', 10), TMAX = +arg('tier', 10), VERB = !!arg('verbose', false);
const ctx = makeCtx({ dmix: { run: 1, rush: 1 }, modules: ['game/road.js'] });
const primOf = p => Object.assign({}, p, { c: Math.cos(p.yaw || 0), s: Math.sin(p.yaw || 0) });

function setsFor(seed) {
  ctx.call(`ROAD.reset(${seed}, { rush: 1 })`); const R = ctx.ROAD; let n = 0;
  for (let j = 0; j < 4000; j++) { R.ensureSets(j); const RS = R.rushSets(); n = RS.length; if (n && RS[n - 1].s > (TMAX + 1) * 600) break; }
  return R.rushSets().filter(st => st.tier <= TMAX);
}
// everything hard near set i: prims of the segments around it and the hazard spots of those segments
function world(R, st) {
  const S = R.segS(st.s), segs = [R.segI(Math.max(0, S.i - 1)), S, R.segI(S.i + 1)], prims = [], haz = [];
  for (const g of segs) { for (const p of R.pieces(g)) prims.push(primOf(p)); for (const h of R.spotsOf(g)) if (h.k === 'haz') haz.push(h); }
  return { prims, haz };
}
function hardAt(W, R, x, y, z) {
  let d = 99;
  for (const p of W.prims) { if (Math.abs(p.x - x) > 40 || Math.abs(p.z - z) > 40) continue; d = Math.min(d, ctx.primDist(p, x, y, z)); }
  for (const h of W.haz) { const ux = h.dz, uz = -h.dx, px = x - h.x, pz = z - h.z, al = px * h.dx + pz * h.dz, u = px * ux + pz * uz;
    if (h.type === 'jelly' && h.gap) { if (Math.abs(al) < 2.5 && Math.abs(u) < h.r + 4) { const gu = (x - h.gap.x) * ux + (z - h.gap.z) * uz, off = Math.hypot(gu, y - h.gap.y); d = Math.min(d, Math.max(h.gap.r - off, Math.abs(al) - 2)); } }
    else if (h.type === 'urchin') { const a = 22, b = 13, e = (u / a) ** 2 + (al / b) ** 2; if (e < 1) d = Math.min(d, y - (h.y + 3.5)); }
    else if (h.type === 'sandfall') { const W0 = h.w / .9, inner = W0 + 11 - h.w; if (Math.abs(al) < 20) { const su = -h.side * u; /* u measured from the pour point at the rim; inward = toward -side */ const uc = (x - h.x) * ux + (z - h.z) * uz, into = -h.side * uc; if (into > 0 && into < h.w) d = Math.min(d, -1); } } }
  return d;
}
function fly(R, st, P, delay, dL = 4, Kd = 2.2) {
  const line = R.clearLine(st.i); if (line.length < 3) return null;
  const W = world(R, st), cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]));
  const sa = st.i ? R.rushSets()[st.i - 1].s : st.s - 60, dirs = line.map((_, k) => { const f = R.cfr(sa + 2 * k); return [f.tx, f.tz]; });
  const d0 = [line[1][0] - line[0][0], line[1][2] - line[0][2]], s = newState({ x: line[0][0], y: line[0][1], z: line[0][2], yaw: Math.atan2(d0[0], d0[1]), v: P.vRush });
  let k = 0, minH = 99, minW = 99, done = false; const Q = [], nd = Math.round(delay / DT), Ld = Math.max(8, .5 * P.vRush) + (delay ? dL : 0), K = delay ? Kd : 3;
  const Pm = Object.assign({}, P, { rushDir: () => dirs[k] });
  for (let t = 0; t < cum[cum.length - 1] / P.vRush * 2 + 3; t += DT) {
    let bi = k, bd = 1e9; for (let i = Math.max(0, k - 2); i < Math.min(line.length - 1, k + 8); i++) { const dd = Math.hypot(line[i][0] - s.x, line[i][2] - s.z); if (dd < bd) { bd = dd; bi = i; } } k = bi;
    let j = k; while (j < line.length - 1 && cum[j] - cum[k] < Ld) j++; const T = line[j], dx = T[0] - s.x, dy = T[1] - s.y, dz = T[2] - s.z;
    const cmd = { tx: -wrapA(Math.atan2(dx, dz) - s.yaw) * K, ty: (Math.atan2(dy, Math.hypot(dx, dz)) - Math.atan2(s.vy, Math.max(s.v, 1))) * K * 1.6 };
    Q.push(cmd); const use = Q.length > nd ? Q.shift() : { tx: 0, ty: 0 };
    stepModel(s, use, DT, Pm);
    minH = Math.min(minH, hardAt(W, R, s.x, s.y, s.z)); minW = Math.min(minW, s.y - R.height(s.x, s.z));
    if (k >= line.length - 2) { done = true; break; } }
  return { minH, minW, done };
}

const CASES = [['Sailfin vEnv', 2, s => Math.min(29, 17 + .004 * s), 0], ['Sailfin Dash', 2, s => Math.min(29, 17 + .004 * s) + 4, 0], ['Manta', 0, s => rushV(0, s), 0], ['Shellback', 1, s => rushV(1, s), 0]];
const tab = {}; let total = 0;
for (let seed = 1; seed <= NSEED; seed++) { const RS = setsFor(seed), R = ctx.ROAD;
  for (const st of RS) { total++; for (const [name, swi, vf] of CASES) for (const delay of [0, .35]) {
      const v = vf(st.s); let r = fly(R, st, { swi, vRush: v }, delay); if (!r) continue;
      if (delay) for (const [dL, Kd] of [[0, 2.2], [8, 1.6], [0, 1.6], [12, 1.3]]) { if (r.minH >= .7 && r.done) break; const r2 = fly(R, st, { swi, vRush: v }, delay, dL, Kd); if (r2 && r2.minH > r.minH) r = r2; }  /* the best of a few delayed pilots (a human adapts their look-ahead) */ const key = name + (delay ? ' delayed' : ' ideal'), T = (tab[key] = tab[key] || {}), c = (T[st.tier] = T[st.tier] || { n: 0, ok: 0, wall: 0, types: {} });
      c.n++; const ok = r.minH >= .7 && r.done; if (ok) c.ok++; else c.types[st.type] = (c.types[st.type] || 0) + 1; if (r.minW < 0) c.wall++;
      if (VERB && !ok && delay) console.log(`seed ${seed} set ${st.i} tier ${st.tier} ${st.type} axis ${st.axis} v ${v.toFixed(1)} ${name}: min hard ${r.minH.toFixed(2)}`); } } }
console.log(`Riptide clear-line fairness: ${NSEED} seeds, ${total} obstacle sets up to tier ${TMAX}; share of sets flown clean (hard distance >= 0.7 m)`);
console.log('pilot'.padEnd(26) + Array.from({ length: TMAX + 1 }, (_, t) => ('t' + t).padStart(6)).join('') + '   fails by type');
for (const [key, T] of Object.entries(tab)) { const ty = {}; for (const c of Object.values(T)) for (const [k, n] of Object.entries(c.types)) ty[k] = (ty[k] || 0) + n;
  console.log(key.padEnd(26) + Array.from({ length: TMAX + 1 }, (_, t) => T[t] ? (Math.round(100 * T[t].ok / T[t].n) + '%').padStart(6) : '     -').join('') + '   ' + Object.entries(ty).map(([k, n]) => k + ' ' + n).join(', ')); }
const w = Object.values(tab['Sailfin vEnv ideal'] || {}).reduce((a, c) => a + c.wall, 0); console.log(`(soft canyon-wall contacts on the ideal Sailfin line: ${w})`);
console.log('\nturn radius at the Riptide speeds (road.js rtV sizes for the Sailfin at vEnv):');
for (let swi = 0; swi < 3; swi++) { const cap = rushV(swi, 1e9); console.log(`  ${SWIM[swi].n.padEnd(9)} cap ${cap} m/s -> Rt ${rtOf(cap, swi).toFixed(1)} m${swi === 2 ? `; Dash at cap ${cap + 4} m/s -> Rt ${rtOf(cap + 4, 2).toFixed(1)} m; Dash at 21+4 -> ${rtOf(25.01, 2).toFixed(1)} vs rtV(21) ${rtOf(21, 2).toFixed(1)}` : ''}`); }
