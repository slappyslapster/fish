// Tide Road headless check (pure Node, no GPU): generates the road for seeds 1..20, checks every envelope rule on the zone 1-4 caves numerically,
// flies the swimmer model (ls.js step(): Sailfin at the zone's nExp) along every cave gallery and side loop and through full-lock U-turns in every chamber,
// and checks the beat content (rest beats clear, spire/pillar gaps, canyon width, hazards by zone, rings and shoals), capacities and the renderer table.
//   node tools/tiderun/road_check.mjs [--seeds 20] [--verbose]      Tide Run
//   node tools/tiderun/road_check.mjs --rush [--seeds 20]           Riptide (Canyon Rush): envelope at the local speed, clear lines, tells, bends, bans, capacity
// Wall clearance uses the renderer's caveD (capsules / anisotropic ellipsoids) including its ±1.31 m wall noise; rock above is the road's terrain mirror (topMin).
import { loadRoad, capD, wallNoise, spikeD, fly, uTurn, sailV, clamp, fbm } from './road_lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const NSEED = +arg('seeds', 20), VERB = process.argv.includes('--verbose'), deg = r => r * 180 / Math.PI, TAN28 = Math.tan(28 * Math.PI / 180), RUSHM = process.argv.includes("--rush"), TANL = Math.tan((RUSHM ? 20 : 28) * Math.PI / 180);
const ctx = loadRoad(), R = ctx.ROAD;

// circumradius of three points in xz
const circR = (a, b, c) => { const A = Math.hypot(b[0] - c[0], b[2] - c[2]), B = Math.hypot(a[0] - c[0], a[2] - c[2]), C = Math.hypot(a[0] - b[0], a[2] - b[2]), k = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2; return k < 1e-9 ? Infinity : A * B * C / (4 * k); };

function caveCheck(S) {
  const C = S.cave, rt = S.Rt, segs = C.segs, k = C.kinds, env = { tun: R.tunR(rt), bend: rt + 4, chR: rt + 5, chV: 10 }, f = {}, fail = (n, v) => { (f[n] = f[n] || []).push(v); };
  const tc = new Map(), top = (x, z) => { const key = Math.round(x * 2) + ',' + Math.round(z * 2); let v = tc.get(key); if (v == null) { v = R.plateauMin(x, z); tc.set(key, v); } return v; };
  // 1 tunnel radius, 4 slope, 5 y-range
  let rmin = 99, smax = 0, ylo = 99, yhi = -99;
  segs.forEach((q, i) => { if (q[3] < 0) { ylo = Math.min(ylo, q[1] + q[7]); yhi = Math.max(yhi, q[1] - q[7]); return; } rmin = Math.min(rmin, q[3], q[7]); const sl = Math.abs(q[5] - q[1]) / Math.max(Math.hypot(q[4] - q[0], q[6] - q[2]), 1e-6); smax = Math.max(smax, sl);
    ylo = Math.min(ylo, q[1] - q[3], q[5] - q[7]); if (k[i] !== 'm') yhi = Math.max(yhi, q[1] + q[3], q[5] + q[7]); });
  if (rmin < env.tun - 1e-9) fail('tunnel', rmin); if (smax > TANL + 1e-9) fail('slope', deg(Math.atan(smax))); if (ylo < -58) fail('yLo', ylo); if (yhi > -10) fail('yHi', yhi);
  // 2 bends: (a) horizontal circumradius along the galleries, (b) joint radius min(La,Lb)/2/tan(θ/2) between consecutive tunnel capsules (3D, as verifier B measures it)
  let bh = Infinity, bj = Infinity; for (const rt0 of [C.route, C.loop]) for (let i = 1; i + 1 < rt0.length; i++) { const a = rt0[i - 1], b = rt0[i], c = rt0[i + 1]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 1 || Math.hypot(c[0] - b[0], c[2] - b[2]) < 1) continue; bh = Math.min(bh, circR(a, b, c)); }
  for (let a = 0; a < segs.length; a++) for (let b = 0; b < segs.length; b++) { const A = segs[a], B = segs[b]; if (a === b || A[3] < 0 || B[3] < 0 || Math.hypot(A[4] - B[0], A[5] - B[1], A[6] - B[2]) > 1) continue;
    const d1 = [A[4] - A[0], A[5] - A[1], A[6] - A[2]], d2 = [B[4] - B[0], B[5] - B[1], B[6] - B[2]], l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), th = Math.acos(clamp((d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2]) / l1 / l2, -1, 1)); if (th > .02) bj = Math.min(bj, Math.min(l1, l2) / 2 / Math.tan(th / 2)); }
  if (bh < env.bend) fail('bendH', bh); if (bj < env.bend) fail('bendJ', bj);
  // 3 chambers: R ≥ Rt+5, V ≥ 10, and sideways clearance after the ellipsoid's V/R scaling: R ≥ Rt + 2.8·R/V + 1 (verifier B); one turnaround (m 2) at least
  let chMin = Infinity; for (const c of C.uturn) { chMin = Math.min(chMin, c.R - rt); if (c.R < env.chR) fail('chamberR', c.R); if (c.V < env.chV) fail('chamberV', c.V); if (c.R < rt + 2.8 * c.R / c.V + 1) fail('chamberVR', c.V / c.R); }
  if (!C.uturn.some(c => c.m === 2)) fail('noTurn', 1);
  // 6 roof: points over the upper half of every non-mouth capsule (and the mouth capsules where the plateau is full) keep ≥ 4 m of rock under the plateau's guaranteed top
  let roof = Infinity; segs.forEach((q, i) => { if (k[i] === 'm') return; const ell = q[3] < 0, L = Math.hypot(q[4] - q[0], q[5] - q[1], q[6] - q[2]), n = Math.max(2, Math.ceil(L / 2));
    for (let j = 0; j <= n; j++) { const t = j / n, cx = q[0] + (q[4] - q[0]) * t, cy = q[1] + (q[5] - q[1]) * t, cz = q[2] + (q[6] - q[2]) * t, rh = ell ? -q[3] : q[3] + (q[7] - q[3]) * t, rv = ell ? -q[7] : rh;
      for (let a = 0; a < 12; a++) for (const e of [0, .35, .7, 1]) { const ang = a / 12 * 2 * Math.PI, ch = Math.sqrt(1 - e * e), x = cx + Math.cos(ang) * rh * ch, z = cz + Math.sin(ang) * rh * ch, y = cy + rv * e;
        const c = R.col(x, z); if (c.sky) continue; roof = Math.min(roof, top(x, z) - y); } } });
  if (roof < 4) fail('roof', roof);
  // flights: the approach at notch height, down the 'm' ramp, the whole gallery, out of the far notch; then the side loop
  const nz = (x, y, z) => { const c = capD(segs, x, y, z)[0]; return c > 8 ? 1e3 : c + wallNoise(x, y, z); }, clr = (x, y, z) => Math.min(Math.max(y - top(x, z), -nz(x, y, z)), y + 63.5);
  const v = S.rush ? R.vEnv(S.s0) : sailV(S.nExp), W = (s, y) => { const w = R.W(s, 0); return [w[0], y, w[1]]; }, rt0 = C.route;
  const main = [W(C.sIn - 70, -16), W(C.sIn - 22, -16), ...rt0.slice(1, -1).map(p => p.slice(0, 3)), W(C.sOut + 22, -16), W(C.sOut + 70, -16)];
  const fm = fly(main, v, rt, clr, (x, y, z) => spikeD(segs, x, y, z, q => R.spikeCap(C, q))); let fl = fm.minC, spk = fm.minX, done = fm.done;
  if (C.loop.length) { const L = C.loop.map(p => p.slice(0, 3)); const fL = fly(L, v, rt, clr, (x, y, z) => spikeD(segs, x, y, z, q => R.spikeCap(C, q))); fl = Math.min(fl, fL.minC); spk = Math.min(spk, fL.minX); done = done && fL.done; }
  if (!done) fail('flightIncomplete', 1); if (fl < 1.5) fail('flight', fl);
  // U-turns: full lock from straight flight, best line; zone 2+ also at the Dash's Rt 24
  let ut = Infinity, ud = Infinity; for (const c of C.uturn) { ut = Math.min(ut, uTurn(c, v, rt, clr).minC); if (S.zone > 1) ud = Math.min(ud, uTurn(c, 27, 24, clr).minC); }
  if (ut < 1.5) fail('uturn', ut);
  // zone 1-2: no spike tip within 0.6 × the tunnel radius of the racing line (spikeTips sees the same field as the renderer)
  let tipR = Infinity; if (S.zone <= 2) { ctx.CSYS.length = 0; ctx.CSYS.push(C); for (let i = 0; i + 1 < rt0.length; i++) { const a = rt0[i], b = rt0[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let d = 0; d < L; d += 3) { const t = d / L, p = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * t); for (const q of R.spikeTips(p[0], p[1], p[2], C.rT)) tipR = Math.min(tipR, Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) / C.rT); } } ctx.CSYS.length = 0; if (tipR < .6) fail('spikeTip', tipR); }
  return { f, tipR, n: segs.length, rmin, tun: env.tun, slope: deg(Math.atan(smax)), ylo, yhi, bh, bj, bend: env.bend, chMin, roof, fl, spk, ut, ud, len: C.sOut - C.sIn };
}

// beat content: rest beats clear, gaps, canyon width and pillar gaps, fish clearance, hazards by zone, rings/shoals/whale markers
const HMIN = { current: 1, jelly: 1, urchin: 2, geyser: 2, murk: 2, dusk: 3, rockfall: 3, sandfall: 3 };
function contentCheck(nSeg) {
  const f = {}, fail = (n, v) => { (f[n] = f[n] || []).push(v); }; let restClr = Infinity, gap = Infinity, cw = Infinity, pg = Infinity, cmR = Infinity, fishC = Infinity, roadR = Infinity, hazRest = Infinity;
  const SG = []; for (let i = 0; i < nSeg; i++) SG.push(R.segI(i));
  for (const S of SG) { const pc = R.pieces(S), sp = R.spotsOf(S), b = S.beat;
    if (b === 'rest' || b === 'rest2') { for (let s = Math.max(S.s0, 0); s <= S.s1; s += 10) { const w = R.W(s, 0); for (let j = Math.max(0, S.i - 1); j <= Math.min(nSeg - 1, S.i + 1); j++) { for (const p of R.pieces(SG[j])) restClr = Math.min(restClr, Math.hypot(p.x - w[0], p.z - w[1]) - p.rad);
          if (SG[j].isl) for (const I of SG[j].isl) restClr = Math.min(restClr, Math.hypot(I[0] - w[0], I[1] - w[1]) - .65 * I[2]); for (const h of R.spotsOf(SG[j])) if (h.k === 'haz') hazRest = Math.min(hazRest, Math.hypot(h.x - w[0], h.z - w[1])); } }
      if (!sp.some(q => q.k === 'ring' && q.m === 1)) fail('restRing', S.i); if (S.i > 0 && !sp.some(q => q.k === 'whale')) fail('whale', S.i); }
    if (b === 'build' && !sp.some(q => q.k === 'fish' && q.gold)) fail('shoal', S.i);
    if (b === 'peakA' && !sp.some(q => q.k === 'ring' && q.m === 2)) fail('exitGold', S.i);
    if (S.cave) { if (!sp.some(q => q.k === 'ring' && q.m === 2 && q.cave)) fail('caveGold', S.i); if (S.zone > 1 && !sp.some(q => q.k === 'ring' && q.m === 4)) fail('caveX4', S.i); }
    for (const q of sp) if (q.k === 'haz' && !(HMIN[q.type] <= S.zone)) fail('hazZone', q.type + '@z' + S.zone); for (const q of sp) if (q.k === 'haz' && q.type === 'dusk' && b !== 'peakA') fail('duskBeat', b);
    if (S.zone === 1) for (const q of sp) if (q.k === 'haz' && !['current', 'jelly'].includes(q.type)) fail('hazZ1', q.type);
    // gaps between hard objects near the road: ≥ 2·Rt_exp (surface to surface; arches are fly-through gates and only spaced along the road)
    const hard = pc.filter(p => p.k !== 4 && Math.abs(p.u) < 60); for (let a = 0; a < hard.length; a++) for (let c = a + 1; c < hard.length; c++) { const g = (Math.hypot(hard[a].x - hard[c].x, hard[a].z - hard[c].z) - hard[a].rad - hard[c].rad) / (2 * S.Rt); gap = Math.min(gap, g); }
    const ar = pc.filter(p => p.k === 4).sort((a, c) => a.s - c.s); for (let a = 1; a < ar.length; a++) gap = Math.min(gap, (ar[a].s - ar[a - 1].s - ar[a].rad * 0 - 2 * 2.2) / (2 * S.Rt));
    if (S.biome === 'canyon') { cw = Math.min(cw, (2 * S.W) / (2 * S.Rt + 8)); for (const p of pc) if (p.k === 5) { const off = Math.abs(p.u - S.A * (22 * Math.sin(p.s * .011) + 9 * Math.sin(p.s * .029 + 1.3))); pg = Math.min(pg, (S.W + off - p.rad) / (2 * S.Rt)); }
      const pts = []; for (let s = S.s0 + 20; s < S.s1 - 20; s += 15) { const w = R.W(s, S.A * (22 * Math.sin(s * .011) + 9 * Math.sin(s * .029 + 1.3))); pts.push([w[0], 0, w[1]]); } for (let i = 2; i + 2 < pts.length; i++) cmR = Math.min(cmR, circR(pts[i - 2], pts[i], pts[i + 2]) / S.Rt); }
    for (const q of sp) if (q.k === 'fish' && !q.cave && pc.length) for (const p of q.pts) { for (const h of pc) { const dx = p[0] - h.x, dz = p[2] - h.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue; let e;
          if (h.k === 5) { const by = h.b0 + 64, py = p[1] + 64, t = clamp((dx * h.b2 + py * by) / (h.b2 * h.b2 + by * by), 0, 1); e = Math.hypot(dx - h.b2 * t, py - by * t, dz) - h.b1; }
          else if (h.k === 4) { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; e = Math.hypot(Math.hypot(lx, p[1] - h.y) - h.b0, lz) - h.b1; }
          else { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, ly = p[1] - h.y; e = (Math.hypot(lx / h.b0, ly * (ly < 0 ? .55 : 1) / h.b1, lz / h.b2) - 1) * Math.min(h.b0, h.b1, h.b2); }
          fishC = Math.min(fishC, e); } } }
  // rings: the first at s ≈ 150 (none closer than 140), no gap along the road over 350 m; hazard sites ≥ 25 m from every ring and out of the chambers
  const RS = SG.flatMap(S => R.spotsOf(S).filter(q => q.k === 'ring').map(q => q.s)).sort((a, c) => a - c), HZ = SG.flatMap(S => R.spotsOf(S).filter(q => q.k === 'haz')), RG = SG.flatMap(S => R.spotsOf(S).filter(q => q.k === 'ring')), CH = SG.flatMap(S => S.cave ? S.cave.uturn : []);
  let ringGap = 0; for (let i = 1; i < RS.length; i++) if (RS[i] < SG[nSeg - 1].s1) ringGap = Math.max(ringGap, RS[i] - RS[i - 1]); const ring0 = RS[0]; let hazRing = Infinity, hazCh = 0; for (const h of HZ) { for (const q of RG) hazRing = Math.min(hazRing, Math.hypot(h.x - q.x, h.z - q.z)); for (const c of CH) if (Math.hypot(h.x - c.x, h.z - c.z) < c.R + 6) hazCh++; }
  if (ring0 < 140 || ring0 > 165) fail('firstRing', ring0); if (ringGap > 350) fail('ringGap', ringGap); if (hazRing < 25) fail('hazRing', hazRing); if (hazCh) fail('hazChamber', hazCh);
  const N = R.nodes; for (let i = 12; i + 1 < N.length && N[i].s < SG[nSeg - 1].s1; i++) roadR = Math.min(roadR, circR([N[i - 1].x, 0, N[i - 1].z], [N[i].x, 0, N[i].z], [N[i + 1].x, 0, N[i + 1].z]));
  if (restClr < 60) fail('restHard', restClr); if (hazRest < 60) fail('restHaz', hazRest); if (gap < 1) fail('gap', gap); if (cw < 1) fail('canyonWidth', cw); if (pg < 1) fail('pillarGap', pg); if (fishC < 3) fail('fishClear', fishC);
  return { f, restClr, hazRest, gap, cw, pg, cmR, fishC, roadR, ringGap, ring0, hazRing };
}

// capacity and the renderer table: walk build() along the road; the table must reproduce the terrain mirror wherever chunks can be built
function tableColG(T, x, z, FL, SD, isl) { // a line-by-line port of colG()'s road branch reading the Float32Array table (no landmarks, X4 off)
  const n = T[0], ns = T[1], sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a * (1 - t) + b * t; let bd = 1e9, bs = 0, bu = 0;
  for (let i = 0; i < n - 1; i++) { const o = 4 + i * 4, ax = T[o], az = T[o + 1], bx = T[o + 4], bz = T[o + 5], tax = Math.sin(T[o + 3]), taz = Math.cos(T[o + 3]), tbx = Math.sin(T[o + 7]), tbz = Math.cos(T[o + 7]), da = (x - ax) * tax + (z - az) * taz, db = (x - bx) * tbx + (z - bz) * tbz;
    if (!(da >= 0 && db <= 0)) continue; const t = da / Math.max(da - db, 1e-6), px = mix(ax, bx, t), pz = mix(az, bz, t); let Tx = mix(tax, tbx, t), Tz = mix(taz, tbz, t); const l = Math.hypot(Tx, Tz), u = (Tz * (x - px) - Tx * (z - pz)) / l;
    if (Math.abs(u) < bd) { bd = Math.abs(u); bs = mix(T[o + 2], T[o + 6], t); bu = u; } }
  if (bd >= 1e8) { bd = Math.hypot(x - T[4], z - T[5]); bs = T[6]; bu = bd; }
  const wr = 1 - sst(100, 160, bd), a2 = [0, 0, 0, 0], a3 = [0, 0, 0, 0], cp = [0, 0, 0, 0]; let ws = 0, cw = 0, RP = [0, 0, 0];
  for (let k = 0; k < ns; k++) { const o = 4 + 64 * 4 + k * 16, w = sst(T[o] - 30, T[o] + 30, bs) * (1 - sst(T[o + 1] - 30, T[o + 1] + 30, bs)); if (w <= 0) continue; ws += w; for (let j = 0; j < 4; j++) { a2[j] += w * T[o + 4 + j]; a3[j] += w * T[o + 8 + j]; }
    if (T[o + 2] === 1) { cw += w; for (let j = 0; j < 4; j++) cp[j] += w * T[o + 12 + j]; } if (T[o + 2] === 2) { const wp = sst(T[o + 13] - 25, T[o + 13], bs) * (1 - sst(T[o + 14], T[o + 14] + 25, bs)) * (1 - sst(T[o + 15] - 25, T[o + 15], bd)); if (wp > RP[0]) RP = [wp, T[o + 3], T[o + 12]]; } }
  const N2 = [.8, 0, 4, 0], N3 = [.2, .8, 0, .9], P2 = N2.map((v, j) => mix(v, a2[j] + (1 - ws) * v, wr)), P3 = N3.map((v, j) => mix(v, a3[j] + (1 - ws) * v, wr));
  let h = FL + 9 * P2[0] * fbm(x * .0035, z * .0035, SD, 4) + 3.5 * P3[1] * fbm(x * .013, z * .013, SD + 3, 3) + P3[2]; let cn = 1 - Math.abs(fbm(x * .0028, z * .0028, SD + 7, 3) * 2); h -= P2[1] * sst(P3[0], .96, cn);
  if (cw > 0) { const rc = cw * wr, Wc = cp[1] / cw, Ac = cp[2] / cw, rise = cp[3] / cw, mv = Ac * (22 * Math.sin(bs * .011) + 9 * Math.sin(bs * .029 + 1.3)), wl = sst(Wc, Wc + 22, Math.abs(bu - mv)); const fl = FL - 2 + 2.5 * fbm(x * .02, z * .02, SD + 5, 2), tp = Math.max(h, FL + rise + 3 * fbm(x * .011, z * .011, SD + 83, 2)); h = mix(h, mix(fl, tp, wl), rc); }
  const rd = 1 - Math.abs(fbm(x * .0024, z * .0024, SD + 11, 3) * 2); h += P2[2] * sst(.85, .98, rd) * (.6 + .4 * fbm(x * .02, z * .02, SD, 2));
  if (P2[3] > 0) { const hh = (h - FL) / 6, th = FL + (Math.floor(hh) + sst(.3, .7, hh - Math.floor(hh))) * 6; h = mix(h, th, P2[3]); }
  if (RP[0] > 0) { let pt = RP[1] + 1.5 * fbm(x * .02, z * .02, SD + 71, 3); if (RP[2] > 0) pt = mix(pt, -24, 1 - sst(7, 12, Math.hypot(bs - RP[2], bu))); h = mix(h, pt, RP[0]); }
  const h0 = Math.min(h, FL); for (const I of isl) { const r = Math.hypot(x - I[0], z - I[1]); if (r >= I[2] * 1.6) continue; const w = fbm(x * .006, z * .006, SD + 61, 3), t = clamp(1 - r / (I[2] * (1 + .5 * w)), 0, 1), rid = 1 - Math.abs(fbm(x * .017, z * .017, SD + 67, 3) * 2); h = Math.max(h, h0 + (-15 - h0) * sst(0, .55, t) + (I[3] + 15) * sst(.5, .6, t) + 16 * t * (1 - t) * (rid - .45)); }
  return h; }
function capCheck(km) { let sys = 0, seg = 0, caves = 0, prm = 0, tab = 0, nn = 0, nsg = 0, slope = 0; const f = {};
  for (let s = 0; s <= km * 1000; s += 300) { const p = R.ahead(0, 0, s); ctx.clear(); R.build(p.x, p.z); sys = Math.max(sys, ctx.CSYS.length); seg = Math.max(seg, ctx.CSYS.reduce((a, C) => a + C.segs.length, 0)); caves = Math.max(caves, ctx.CSYS.filter(C => C.road).length); prm = Math.max(prm, ctx.PRM.length);
    const g = {}; R.gmap(g); const T = g.road; nn = Math.max(nn, T[0]); nsg = Math.max(nsg, T[1]); const cx = (Math.floor(p.x / 600) + .5) * 600, cz = (Math.floor(p.z / 600) + .5) * 600, isl = ctx.ISL.slice(0, 4);
    for (let k = 0; k < 24; k++) { const a = k * 2.4, d = 750 * Math.sqrt((k + .5) / 24), q = R.seg(cx + Math.cos(a) * d, cz + Math.sin(a) * d), w = R.W(q.s + (k % 5 - 2) * 20, (k % 7 - 3) * 40), x = w[0], z = w[1]; if (Math.abs(x - cx) > 750 || Math.abs(z - cz) > 750) continue;  // chunks are built within ~450 m of a swimmer who is inside the centre cell
      const c = R.col(x, z); if (ctx.ISL.slice(4).some(I => Math.hypot(I[0] - x, I[1] - z) < I[2] * 1.7)) continue; const dd = Math.abs(tableColG(T, x, z, -36, 47.5, isl) - c.h); if (VERB && dd > .01) console.log('table mismatch', x.toFixed(0), z.toFixed(0), 's', c.s.toFixed(0), 'd', c.d.toFixed(0), 'dh', dd.toFixed(2), 'nodes', T[0], 'segs', T[1], 'isl', ctx.ISL.length); tab = Math.max(tab, dd);
      if (!R.segs.some(S => S.isl && S.isl.some(I => Math.hypot(I[0] - x, I[1] - z) < I[2] * 1.5))) for (let j = 0; j < 6; j++) { const a2 = j * 1.05, x2 = x + Math.cos(a2) * .25, z2 = z + Math.sin(a2) * .25; slope = Math.max(slope, Math.abs(R.col(x2, z2).h - c.h) / .25); } } }  // steps in the terrain would show up as huge slopes
  if (sys > 8) f.systems = [sys]; if (seg > 96) f.segments = [seg]; if (caves > 2) f.caves = [caves]; if (prm > 256) f.prims = [prm]; if (tab > .01) f.table = [tab]; if (slope > 4) f.slope = [slope]; return { f, sys, seg, caves, prm, tab, nn, nsg, slope }; }

// ---------------------------------------------------------------- Riptide: road_check.mjs --rush (tiers 0-10, i.e. the first 6.6 km of every seed)
function primD(p, x, y, z) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx0 = x - p.x, ly = y - p.y, lz0 = z - p.z, lx = lx0 * c - lz0 * s, lz = lx0 * s + lz0 * c;  // ls.js primDist
  if (p.k === 5) { const by = p.b0 + 64, bx = p.b2, py = ly + 64, t = clamp((lx * bx + py * by) / (bx * bx + by * by), 0, 1); return Math.hypot(lx - bx * t, py - by * t, lz) - p.b1; }
  if (p.k === 4) return Math.hypot(Math.hypot(lx, ly) - p.b0, lz) - p.b1 - .25;
  if (p.k === 3) { const qx = Math.abs(lx) - p.b0, qy = Math.abs(ly) - p.b1, qz = Math.abs(lz) - p.b2; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .15; }
  return 99; }
function rushMain() { const SMAX = 7800, T = {}, Fails = {}, caves = [], capR = { prm: 0, seg: 0, sys: 0 }, row = t => T[t] = T[t] || { rings: 0, rclr: Infinity, rgap: 0, w: Infinity, rad: Infinity, n: 0, clr: Infinity, ter: Infinity, lr: Infinity, jel: Infinity, tell: Infinity, bend: 0, ban: 0, axis: 0, done: 0 };
  const fail = (k, v) => { (Fails[k] = Fails[k] || []).push(v); }; let opMax = 0, starts = [], tab = 0, axMin = Infinity, rgapMax = 0, barMin = Infinity, t0types = new Set(), winMin = Infinity;
  for (let seed = 1; seed <= NSEED; seed++) { R.reset(seed, { rush: 1 }); let i = 0; for (; R.segI(i).s0 < SMAX; i++) R.setsOf(R.segI(i)); const SG = R.segs.slice(0, i);
    // envelope along the canyon: half width ≥ Rt + 5 (floor ≥ 2·Rt + 10), centreline bend radius ≥ Rt + 8, at the local speed
    for (let s = 0; s < SMAX; s += 10) { const S = R.segS(s); if (S.kind !== 1) continue; const cp = R.cParam(s), rt = R.rtV(R.vEnv(s)), r0 = row(R.tierOf(s)); if (cp.cw < .99) continue; r0.w = Math.min(r0.w, cp.W - (rt + 5));
      const a = R.cfr(s - 20), b = R.cfr(s), c = R.cfr(s + 20); r0.rad = Math.min(r0.rad, circR([a.x, 0, a.z], [b.x, 0, b.z], [c.x, 0, c.z]) / (rt + 8)); }
    // Openings: ≤ 40 s from the end of one to the start of the next (at the local speed)
    let acc = 0, gear = 0; for (const S of SG) { if (S.beat === 'opening') { opMax = Math.max(opMax, acc); acc = 0; gear++; } else acc += S.L / Math.min(15 + gear, 15 + .004 * (S.s0 + S.s1) / 2, 27); }  // a Manta in W1's gears: +1 m/s per Opening, never above its envelope
    // caves (ramps ≤ 20°): every rule of the Tide Road check
    for (const S of SG) if (S.cave) { const r = caveCheck(S); caves.push(r); for (const k in r.f) fail('cave.' + k, r.f[k][0]); }
    // obstacle sets: clear line flown at the local speed with no hover; tells; bends; banned combinations; one axis per set
    const sets = R.rushSets().filter(s => s.s < SMAX), pcs = SG.flatMap(S => R.pieces(S)), hz = SG.flatMap(S => R.spotsOf(S).filter(q => q.k === 'haz'));
    const f0 = sets[0]; starts.push(f0.s); if (f0.s < 6 * R.vEnv(0) - 1 || f0.type !== 'pillar' || f0.gw < 18) fail('start', f0.s);
    sets.forEach((st, k) => { const r0 = row(st.tier), v = R.vEnv(st.s), rt = R.rtV(v), pv = sets[k - 1]; r0.n++;
      const near = pcs.filter(p => Math.abs(p.set - st.i) <= 1), line = R.clearLine(st.i), cn = R.segs.filter(S => S.cave && Math.abs((S.cave.sIn + S.cave.sOut) / 2 - st.s) < 900).map(S => S.cave), clrP = (x, y, z) => { let d = 99; for (const p of near) d = Math.min(d, primD(p, x, y, z)); for (const C of cn) d = Math.min(d, spikeD(C.segs, x, y, z, q => R.spikeCap(C, q))); return d; }, cvs = R.segs.filter(S => S.cave).map(S => S.cave.segs), ter = (x, y, z) => { let cd = 1e3; for (const sg of cvs) cd = Math.min(cd, capD(sg, x, y, z)[0]); return Math.min(Math.max(y - R.topMin(x, z), cd < 8 ? -(cd + wallNoise(x, y, z)) : -1e3), y + 63.5); };  // rock SDF: terrain carved by the caves (wall noise included)
      for (const p of line) r0.lr = Math.min(r0.lr, ter(p[0], p[1], p[2])); if (r0.lr < 3) fail('lineRock', r0.lr);
      const fl = fly(line, v, rt, clrP, ter); r0.clr = Math.min(r0.clr, fl.minC); r0.ter = Math.min(r0.ter, fl.minX); if (fl.minX < 1.5) fail('flownRock', fl.minX); if (VERB && fl.minX < 3) console.log('wall', seed, st.i, st.type, 's', st.s.toFixed(0), 'clr', fl.minX.toFixed(1), 'at', fl.atX.map(v => v.toFixed(0)).join(','), 'line len', line.length * 2, 'seg', R.segS(R.near(fl.atX[0], fl.atX[2]).s).beat); if (fl.done) r0.done++; else fail('lineIncomplete', st.i); if (fl.minC < 1.5) { fail('clearLine', fl.minC); if (VERB) console.log('clearLine', seed, st.i, st.type, st.s.toFixed(0), 'u', st.u.toFixed(1), 'prev', pv && pv.type, pv && pv.u.toFixed(1), 'gw', st.gw, 'clr', fl.minC.toFixed(2), 'at', fl.at.map(v => v.toFixed(0)).join(',')); }
      if (st.ring) { const rl = R.clearLine(st.i, true), fr2 = fly(rl, v, rt, clrP), rc = R.rushSets()[st.i], p = R.cfr(st.s), rx = p.x + rc.ring.u * p.nx, rz = p.z + rc.ring.u * p.nz, ry = rc.ring.y; let thr = Infinity; const at = []; { const sw = { x: rl[0][0], y: rl[0][1], z: rl[0][2] }; }
        const fly2 = fly(rl, v, rt, (x, y, z) => { thr = Math.min(thr, Math.hypot(x - rx, y - ry, z - rz)); return clrP(x, y, z); }); r0.rclr = Math.min(r0.rclr, fly2.minC); if (fly2.minC < 1.5) { fail('ringLine', fly2.minC); if (VERB) console.log('ringLine', seed, st.i, st.type, 's', st.s.toFixed(0), 'tier', st.tier, 'u', st.u.toFixed(1), 'ring', JSON.stringify(rc.ring), 'prev u', pv && pv.u.toFixed(1), 'gw', st.gw, 'clr', fly2.minC.toFixed(2)); } if (thr > rc.ring.rad - .5) fail('ringMissed', thr);
        const e = R.cen(st.s); if (Math.hypot(e.x - rx, e.y - ry, e.z - rz) < rc.ring.rad + 1.5) fail('ringOnEasyLine', st.i); }
      if (st.type === 'jelly') { const h = hz.find(q => q.set === st.i && q.type === 'jelly'), g = h.gap; let dmin = Infinity; for (const p of line) dmin = Math.min(dmin, Math.hypot(p[0] - g.x, p[1] - g.y, p[2] - g.z)); const m = g.r - dmin; r0.jel = Math.min(r0.jel, m); if (m < 1.5) fail('jellyGap', m);
        const nx = sets[k + 1]; if (nx && nx.axis === 'h' && Math.abs(nx.u - st.u) > (nx.s - st.s) ** 2 / (12 * R.rtV(R.vEnv(nx.s))) + 1e-6) { r0.ban++; fail('curtainGate', st.i); } }
      // tell: the canyon centre 2.5 s back sees the set over the terrain; bend: ≤ 18° of heading change in the 1.5 s before it
      // tells by line of sight (terrain, canyon bends, cave mouths and walls) from the racing line t seconds back to the set's gap, and to each of its hazards' tell points
      const seen = (Tp, need) => { let t = need; for (; t <= 4.001; t += .25) { const A = R.cen(st.s - t * v); let vis = true; for (let q = 1; q < 16 && vis; q++) { const f = q / 16; if (ter(A.x + (Tp[0] - A.x) * f, A.y + (Tp[1] - A.y) * f, A.z + (Tp[2] - A.z) * f) < .5) vis = false; } if (!vis) break; } return t - .25; };
      { const g = R.cen(st.s); let tl = seen([g.x, g.y, g.z], 2.5); for (const h of hz.filter(q => q.set === st.i && q.type !== 'edge')) { const need = h.type === 'sandfall' ? 3 : 2.5, W0 = R.cParam(st.s).W, f = R.cfr(st.s), Tp = h.type === 'jelly' ? [h.gap.x, h.gap.y, h.gap.z] : h.type === 'sandfall' ? [f.x + h.side * W0 * .9 * f.nx, -32, f.z + h.side * W0 * .9 * f.nz] : [h.x, h.y + 1.5, h.z], th = seen(Tp, need); if (th < need) fail('hazTell', h.type + '@' + st.s.toFixed(0)); tl = Math.min(tl, th); }
        r0.tell = Math.min(r0.tell, tl < 2.5 ? 0 : tl); if (tl < 2.5) fail('tell', st.i); }
      if (!st.cave) { const h0 = Math.atan2(R.cfr(st.s).tx, R.cfr(st.s).tz); for (const q of [.5, 1, 1.5]) { const f = R.cfr(st.s - q * v); let d = Math.atan2(f.tx, f.tz) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > .315) { r0.bend++; fail('bend', st.i); break; } } }
      if (pv && pv.axis !== st.axis) { const t = (st.s - pv.s) / R.vEnv(pv.s); axMin = Math.min(axMin, t); if (t < 1.2) fail('axisGap', t); }
      if (pv && !!pv.cave === !!st.cave && pv.gal === st.gal && ((st.axis === 'h' && Math.abs(st.y - pv.y) > 1e-6) || (st.axis === 'v' && Math.abs(st.u - pv.u) > 1e-6))) { r0.axis++; fail('twoAxis', st.i); }
      const isBar = q => q.type === 'lowbar' || q.type === 'highbar' || q.type === 'teeth'; if (pv && isBar(pv)) { const t = (st.s - pv.s) / R.vEnv(pv.s); barMin = Math.min(barMin, t); if (t < 3.5) fail('barGap', t); if (isBar(st)) fail('barAfterBar', st.i); }  // 3.5 s of open water after a bar, never bar after bar
      if (st.s < 600) t0types.add(st.type); if (st.s < 600 && st.type !== 'gate' && st.type !== 'pillar') fail('tier0', st.type);  // the first 600 m: left/right only
      if (st.type === 'sandfall' && R.segI(st.seg).beat === 'squeeze') { r0.ban++; fail('sandfallSqueeze', st.i); }
      if (st.type === 'lowbar' && hz.some(q => q.type === 'urchin' && st.s >= q.s - 5 && st.s <= q.s + q.len + 10)) { r0.ban++; fail('lowbarUrchin', st.i); } });
    { const BR = SG.flatMap(S => R.spotsOf(S).filter(q => q.k === 'ring' && q.bonus)).filter(q => q.s < SMAX).sort((a, b) => a.s - b.s); let last = 0;  // every bonus ring: count per tier, seconds between them for a Manta in gears, never on the easy line
      for (const q of BR) { const t = R.tierOf(q.s), vm = Math.min(15 + R.segS(q.s).cyc, 15 + .004 * q.s, 27), g = (q.s - last) / vm; row(t).rings++; row(t).rgap = Math.max(row(t).rgap, g); rgapMax = Math.max(rgapMax, g); last = q.s; const e = R.cen(q.s); if (Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) < q.rad + 1.5) fail('ringOnEasyLine', q.s); } }
    { // ≥ 3 sets in every 600 m of travel outside the Openings (Openings cut out of the distance, caves included)
      const NO = SG.filter(S => S.beat !== 'opening').map(S => [S.s0, Math.min(S.s1, SMAX)]), cum = s => { let c = 0; for (const [a, b] of NO) { if (s <= a) break; c += Math.min(s, b) - a; } return c; }, tot = cum(SMAX), xs = R.rushSets().filter(q => q.s < SMAX).map(q => cum(q.s));
      for (let a = 0; a + 600 <= tot; a += 25) { const n = xs.filter(x => x >= a && x < a + 600).length; winMin = Math.min(winMin, n); if (n < 3) fail('thinStretch', a); } }
    // capacity along the run, and the renderer table against the terrain mirror
    for (let s = 0; s <= SMAX; s += 300) { const p = R.ahead(0, 0, s); ctx.clear(); R.build(p.x, p.z); capR.prm = Math.max(capR.prm, ctx.PRM.length); capR.sys = Math.max(capR.sys, ctx.CSYS.length); capR.seg = Math.max(capR.seg, ctx.CSYS.reduce((a, C) => a + C.segs.length, 0));
      const g = {}; R.gmap(g); const cx = (Math.floor(p.x / 600) + .5) * 600, cz = (Math.floor(p.z / 600) + .5) * 600; for (let k = 0; k < 10; k++) { const q = R.seg(cx + (k - 5) * 70, cz + (k % 3 - 1) * 200), w = R.W(q.s, (k - 5) * 12); if (Math.abs(w[0] - cx) > 750 || Math.abs(w[1] - cz) > 750) continue; tab = Math.max(tab, Math.abs(tableColG(g.road, w[0], w[1], -36, 47.5, ctx.ISL.slice(0, 4)) - R.col(w[0], w[1]).h)); } } }
  if (capR.prm > 256) fail('prims', capR.prm); if (capR.seg > 96) fail('caveSegs', capR.seg); if (capR.sys > 8) fail('systems', capR.sys); if (opMax > 32) fail('openingGap', opMax); if (tab > .01) fail('table', tab);
  const fx = (v, d = 1) => v === Infinity ? '   -' : v.toFixed(d).padStart(5);
  console.log(`Riptide (rush) check: ${NSEED} seeds, tiers 0-12 (first ${SMAX} m), Sailfin at the local speed v(s) = min(29, 17 + 0.004·s), no hover\n`);
  console.log('tier  v m/s  Rt   W−(Rt+5)  bend R/(Rt+8)  sets  line clr [≥1.5]  line rock [≥3]  flown rock [≥1.5]  jelly gap margin [≥1.5]  tell s [≥2.5]  after bend  banned  two-axis  lines flown  rings  ring line clr [≥1.5]  max s between rings');
  for (let t = 0; t <= 12; t++) { const r0 = T[t]; if (!r0) continue; const v = R.vEnv(t * 600 + 300); console.log(`${String(t).padStart(3)}  ${v.toFixed(1).padStart(5)} ${R.rtV(v).toFixed(1).padStart(5)}  ${fx(r0.w)}     ${fx(r0.rad, 2)}       ${String(r0.n).padStart(4)}   ${fx(r0.clr, 2)}          ${fx(r0.lr, 1)}           ${fx(r0.ter, 1)}       ${fx(r0.jel, 2)}                  ${fx(r0.tell, 2)}         ${String(r0.bend).padStart(3)}     ${String(r0.ban).padStart(3)}     ${String(r0.axis).padStart(3)}     ${r0.done}/${r0.n}     ${String(r0.rings).padStart(4)}     ${fx(r0.rclr, 2)}              ${fx(r0.rgap, 1)}`); }
  const cm = k => Math.min(...caves.map(c => c[k])), cM = k => Math.max(...caves.map(c => c[k]));
  console.log(`\ncaves: ${caves.length}, segments ≤ ${cM('n')}, slope ≤ ${fx(cM('slope'), 1)}° [≤20], tunnel r − min ${fx(Math.min(...caves.map(c => c.rmin - c.tun)), 1)}, bend ≥ ${fx(cm('bj'), 1)} m, roof ≥ ${fx(cm('roof'), 1)} m [≥4], flight clr ≥ ${fx(cm('fl'), 2)} m [≥1.5]`);
  console.log(`first set at s ${Math.min(...starts).toFixed(0)}–${Math.max(...starts).toFixed(0)} m [≥ 6 s = ${(6 * R.vEnv(0)).toFixed(0)} m], longest stretch between Openings ${opMax.toFixed(1)} s for a Manta in gears [≤32], longest gap between bonus rings ${rgapMax.toFixed(1)} s, sets of different dodge axes ≥ ${axMin.toFixed(2)} s apart [≥1.2], open water after a bar ≥ ${barMin.toFixed(2)} s [≥3.5], tier-0 set types: ${[...t0types].join('/')}, fewest sets in 600 m outside Openings ${winMin} [≥3]; capacity: prims ${capR.prm} [≤256], cave segments ${capR.seg} [≤96], systems ${capR.sys} [≤8]; table vs mirror |Δh| ${tab.toExponential(1)} m`);
  const ok = !Object.keys(Fails).length; if (!ok) console.log('fails: ' + Object.entries(Fails).map(([k, v]) => `${k} ×${v.length} (${typeof v[0] === 'number' ? v[0].toFixed(2) : v[0]})`).join(', '));
  console.log(`\n${ok ? 'PASS' : 'FAIL'}`); process.exit(ok ? 0 : 1); }
if (RUSHM) rushMain();
// ---------------------------------------------------------------- run
const rows = [], crow = [], cap = []; let allPass = true; const t0 = Date.now();
for (let seed = 1; seed <= NSEED; seed++) { R.reset(seed);
  for (let z = 1; z <= 4; z++) { const S = R.segI(5 * (z - 1) + 4), r = caveCheck(S); r.seed = seed; r.zone = z; r.Rt = S.Rt; r.nExp = S.nExp; rows.push(r); if (Object.keys(r.f).length) allPass = false; }
  const c = contentCheck(20); c.seed = seed; crow.push(c); if (Object.keys(c.f).length) allPass = false;
  const k = capCheck(seed <= 5 ? 10 : 4); k.seed = seed; cap.push(k); if (Object.keys(k.f).length) allPass = false; }
const fx = (v, d = 1) => v === Infinity ? '  inf' : v.toFixed(d).padStart(5), F = o => Object.keys(o.f).length ? 'FAIL ' + Object.entries(o.f).map(([k, v]) => k + '(' + (typeof v[0] === 'number' ? v[0].toFixed(2) : v[0]) + ')').join(' ') : 'pass';
console.log(`Tide Road check: ${NSEED} seeds × zones 1-4, Sailfin at nExp 12/20/28/36 (Rt ${[12, 20, 28, 36].map(n => R.rtExp(n).toFixed(1)).join('/')} m); ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
console.log('caves: per zone, worst over all seeds (requirement in brackets)');
console.log('zone  Rt   segs  tunnel r [min]   bend H / joint [Rt+4]  chamber R−Rt [≥5]  slope° [≤28]  y lo / hi [−58,−10]  roof m [≥4]  flight clr [≥1.5]  U-turn clr [≥1.5]  U@Rt24  spikes  tip/rT [≥.6]  len m  result');
for (let z = 1; z <= 4; z++) { const Z = rows.filter(r => r.zone === z), mn = k => Math.min(...Z.map(r => r[k])), mx = k => Math.max(...Z.map(r => r[k])), np = Z.filter(r => !Object.keys(r.f).length).length;
  console.log(`  ${z}  ${Z[0].Rt.toFixed(1).padStart(4)}  ${String(mx('n')).padStart(3)}   ${fx(mn('rmin'))} [${Z[0].tun.toFixed(1)}]     ${fx(mn('bh'))} / ${fx(mn('bj'))} [${Z[0].bend.toFixed(1)}]     ${fx(mn('chMin'))}            ${fx(mx('slope'))}        ${fx(mn('ylo'))} / ${fx(mx('yhi'))}        ${fx(mn('roof'))}        ${fx(mn('fl'), 2)}             ${fx(mn('ut'), 2)}          ${z > 1 ? fx(mn('ud'), 2) : '    -'}   ${fx(mn('spk'), 1)}   ${z <= 2 ? fx(mn('tipR'), 2) : '    -'}        ${fx(mx('len'), 0)}   ${np}/${Z.length} pass`); }
if (VERB) for (const r of rows) console.log(`  seed ${String(r.seed).padStart(2)} z${r.zone}: ${F(r)}  flight ${r.fl.toFixed(2)} U ${r.ut.toFixed(2)} U24 ${r.zone > 1 ? r.ud.toFixed(2) : '-'} roof ${r.roof.toFixed(1)} bendJ ${r.bj.toFixed(1)}`);
const cm = k => Math.min(...crow.map(r => r[k]));
console.log(`\ncontent (segments 0-19 of every seed): rest beats clear of hard objects ${fx(cm('restClr'), 0)} m [≥60], of hazard sites ${fx(cm('hazRest'), 0)} m [≥60]; gaps/(2·Rt) ${fx(cm('gap'), 2)} [≥1]; canyon floor/(2Rt+8) ${fx(cm('cw'), 2)} [≥1];`);
console.log(`  pillar-to-far-wall/(2Rt) ${fx(cm('pg'), 2)} [≥1]; canyon centreline radius/Rt ${fx(cm('cmR'), 1)}; fish clear of pieces ${fx(cm('fishC'), 1)} m [≥3]; road bend radius ${fx(cm('roadR'), 0)} m;\n  first ring at s ${fx(Math.min(...crow.map(r => r.ring0)), 0)}–${fx(Math.max(...crow.map(r => r.ring0)), 0)} [140–165], longest ring gap ${fx(Math.max(...crow.map(r => r.ringGap)), 0)} m [≤350], hazards to rings ${fx(cm('hazRing'), 0)} m [≥25]; ${crow.filter(r => !Object.keys(r.f).length).length}/${crow.length} seeds pass` + crow.filter(r => Object.keys(r.f).length).map(r => `\n  seed ${r.seed}: ${F(r)}`).join(''));
const km = k => Math.max(...cap.map(r => r[k]));
console.log(`capacity (build() every 300 m): systems ${km('sys')} [≤8], cave segments ${km('seg')} [≤96], road caves ${km('caves')} [≤2], road prims ${km('prm')} [≤256]; table nodes ${km('nn')}/64, beats ${km('nsg')}/20; table vs mirror max |Δh| ${km('tab').toExponential(1)} m; steepest terrain slope near the road (island cliffs aside) ${km('slope').toFixed(2)} [no steps]; ${cap.filter(r => !Object.keys(r.f).length).length}/${cap.length} pass` + cap.filter(r => Object.keys(r.f).length).map(r => `\n  seed ${r.seed}: ${F(r)}`).join(''));
console.log(`\n${allPass ? 'PASS' : 'FAIL'}`); process.exit(allPass ? 0 : 1);
