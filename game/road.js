// Tide Road (Worker 2): the seeded route, its biome beat table, envelope-sized reef-plateau caves, content spots and the renderer's road table.
// Interface: lt_features/tiderun_contract.md (ROAD). Pure maths: nothing here calls into ls.js at load time; only build() touches PRM/CSYS/ISL/SPOTS.
// Geometry is laid out in road coordinates (s = metres along the route polyline, u = metres to its side) and mapped to the world through a smooth frame.
// The renderer gets the same polyline and beat table (gmap -> g.road -> SP.rdh/rdn/rds), and colG in src/stream.src.html reads it exactly as colR() below does.
var ROAD = (() => {
  const SPC = 60, NN = 64, NS = 20, CW = 600, PT = -13, SPK = .3, TA = 26 * Math.PI / 180, RV = 45;  // node spacing, table capacity, cell, plateau top, stalactite cap (× radius), ramp slope, vertical-arc radius
  const PMIN = PT - 1.3125 - .315 - .05, ROOF = PMIN - 4.3;  // plateau's guaranteed lowest top (bounded top noise + surface noise), highest allowed cave roof
  const BEATS = ['rest', 'build', 'peakA', 'rest2', 'peakB'], TB = [[10, 22, 24, 8, 25], [12, 24, 28, 10, 32], [12, 26, 34, 10, 42]];  // seconds per beat (zone 1, 2, 3+) at an along-road pace of 0.4·(15 + 0.125·nExp): the steady bot makes ~6.7 m/s along the road (it weaves for fish)
  // biome terrain: P2 = [hills, noise canyons, ridges, terraces], P3 = [kelp threshold (renderer kelp placement; lower = denser, .9 = none), roughness, base offset, crag]; N2/N3 = the neutral plain off the road
  const BIO = { open: [[.45, 0, 0, 0], [-.35, .5, 7, .7]], kelp: [[.4, 0, 0, 0], [-.6, .6, 5, .7]], spires: [[.7, 0, 3, 0], [.35, .8, 0, .9]], arches: [[.6, 0, 2, .25], [.35, .7, 0, 1]], isles: [[.8, 0, 5, 0], [.35, .9, -2, 1]],
    canyon: [[.6, 0, 0, 0], [.4, .8, 0, 1.2]], islands: [[.5, 0, 0, 0], [.3, .6, -3, .8]], cave: [[.4, 0, 0, 0], [.9, .6, -9, .8]] }, N2 = [.8, 0, 4, 0], N3 = [.2, .8, 0, .9];
  const HZ = { canyon: ['current', 'rockfall', 'sandfall', 'dusk'], islands: ['current', 'jelly', 'dusk'], spires: ['urchin'], arches: ['urchin'], isles: ['urchin'], open: ['jelly', 'geyser'], kelp: ['jelly', 'geyser'], cave: ['urchin', 'murk'] },
    HMIN = { current: 1, jelly: 1, urchin: 2, geyser: 2, murk: 2, dusk: 3, rockfall: 3, sandfall: 3 };
  const CNAME = ['The Lantern Hollow', 'The Glass Vault', 'The Coral Throat', 'The Tide Halls', 'The Sunken Nave', 'The Pearl Gallery', 'The Ember Deep', 'The Whale Road'];
  const clp = (v, a, b) => v < a ? a : v > b ? b : v, sst = (a, b, x) => { const t = clp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a * (1 - t) + b * t;
  // the renderer's hash and value noise (S_N), so heights here match the GPU
  const hu = x => { let v = (Math.imul(x >>> 0, 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22) ^ v) >>> 0; };
  const h3 = (x, y, z) => hu((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) * 2.3283064e-10;
  const n3 = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), wx = x - ix, wy = y - iy, wz = z - iz, sx = wx * wx * (3 - 2 * wx), sy = wy * wy * (3 - 2 * wy), sz = wz * wz * (3 - 2 * wz);
    const a = mix(mix(h3(ix, iy, iz), h3(ix + 1, iy, iz), sx), mix(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), sx), sy), b = mix(mix(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), sx), mix(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), sx), sy); return mix(a, b, sz) * 2 - 1; };
  const fbm = (x, y, z, o) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); const X = (-.8 * y - .6 * z) * 2.03 + 1.3, Y = (.8 * x + .36 * y - .48 * z) * 2.03 + 7.1, Z = (.6 * x - .48 * y + .64 * z) * 2.03 + 4.7; x = X; y = Y; z = Z; a *= .5; } return s; };
  // swimmer envelope (sized against the Sailfin: base 17, +0.25 m/s per fish, turns 20% wider above 25 m/s)
  const nExp = z => Math.min(40, 4 + 8 * z), rtExp = n => { const v = 17 + .25 * Math.min(Math.max(n, 0), 40); return (6 + 14 * clp((v - 13) / 14, 0, 1)) * (v > 25 ? 1.2 : 1); }, tunR = rt => Math.max(7, .55 * rt + 3);
  let RM = 0, RS = [], SETN = 0, SEED = 1, FL = -36, SD = 47.5, CPS = [], ND = [], SG = [], CX = 0, CZ = 0, GJ = 1, GT = 0, GP = null, GQ = null, GD = 0;
  const rng = (a, b) => { let h = hu((SEED ^ Math.imul(a + 0x51ed, 0x9E3779B1) ^ Math.imul(b + 0x2545, 0x85EBCA77)) >>> 0); return () => (h = hu((h + 0x6D2B79F5) >>> 0)) / 4294967296; };
  const syncD = () => { if (typeof D === 'undefined' || !D) return; const f = D.floor != null ? D.floor : -36, s = D.seed != null ? D.seed : 47.5; if (f !== FL || s !== SD) { FL = f; SD = s; for (const S of SG) { S.pc = null; S.sp = null; S.sp0 = null; S.sets = null; } RS = []; SETN = 0; } };

  // ---------------------------------------------------------------- the route: a Catmull-Rom spline through control points every 300 m, resampled to a 60 m polyline
  function ctrl(k) { while (CPS.length <= k) { const i = CPS.length; if (i < 3) { CPS.push({ x: 0, z: (i - 1) * 300, th: 0 }); continue; } const p = CPS[i - 1], r = rng(1, i), th = clp(p.th * .55 + (r() - .5) * .9, -.55, .55); CPS.push({ x: p.x + 300 * Math.sin(th), z: p.z + 300 * Math.cos(th), th }); } return CPS[k]; }
  function cr(j, t) { const a = ctrl(j - 1), b = ctrl(j), c = ctrl(j + 1), d = ctrl(j + 2), t2 = t * t, t3 = t2 * t, f = (p0, p1, p2, p3) => .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3); return [f(a.x, b.x, c.x, d.x), f(a.z, b.z, c.z, d.z)]; }
  function grow() { for (;;) { if (!GQ) { GT += .025; if (GT > .99999) { GT = 0; GJ++; } GQ = cr(GJ, GT); } const dx = GQ[0] - GP[0], dz = GQ[1] - GP[1], L = Math.hypot(dx, dz);
    if (GD + L >= SPC) { const f = (SPC - GD) / L; GP = [GP[0] + dx * f, GP[1] + dz * f]; GD = 0; const x = Math.fround(GP[0]), z = Math.fround(GP[1]), p = ND[ND.length - 1]; ND.push({ x, z, s: Math.fround(p.s + Math.hypot(x - p.x, z - p.z)) }); return; } GD += L; GP = GQ; GQ = null; } }
  const needS = s => { while (ND[ND.length - 1].s < s) grow(); }, needZ = z => { while (ND[ND.length - 1].z < z) grow(); };
  const bsr = (k, v) => { let lo = 0, hi = ND.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ND[m][k] <= v) lo = m; else hi = m - 1; } return lo; };  // last node with ND[i][k] <= v (z and s both rise along the road)
  const tg = i => { const a = ND[Math.max(0, i - 1)], b = ND[i], c = ND[i + 1]; let x = 0, z = 0; if (i > 0) { const l = Math.hypot(b.x - a.x, b.z - a.z); x += (b.x - a.x) / l; z += (b.z - a.z) / l; } const l2 = Math.hypot(c.x - b.x, c.z - b.z); x += (c.x - b.x) / l2; z += (c.z - b.z) / l2; const l = Math.hypot(x, z); return [x / l, z / l]; };
  // a smooth (C1 Hermite) frame through the nodes, so geometry laid out along the road has no kinks where the polyline has them
  function fr(s) { needS(s + SPC * 3); const i = bsr('s', s), A = ND[i], B = ND[i + 1], t = (s - A.s) / (B.s - A.s), ta = tg(i), tb = tg(i + 1), L = Math.hypot(B.x - A.x, B.z - A.z), t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = 3 * t2 - 2 * t3, h11 = t3 - t2, d00 = 6 * t2 - 6 * t, d10 = 3 * t2 - 4 * t + 1, d01 = 6 * t - 6 * t2, d11 = 3 * t2 - 2 * t;
    const tx = d00 * A.x + d10 * L * ta[0] + d01 * B.x + d11 * L * tb[0], tz = d00 * A.z + d10 * L * ta[1] + d01 * B.z + d11 * L * tb[1], l = Math.hypot(tx, tz);
    return { x: h00 * A.x + h10 * L * ta[0] + h01 * B.x + h11 * L * tb[0], z: h00 * A.z + h10 * L * ta[1] + h01 * B.z + h11 * L * tb[1], tx: tx / l, tz: tz / l }; }
  const W = (s, u) => { const f = fr(s); return [f.x + u * f.tz, f.z - u * f.tx]; };  // road coordinates -> world x,z (u > 0 to the +x side of a +z heading)
  // nearest point of the polyline (the same search and tie-break as rdQ() in the renderer)
  // road coordinates of a point: mitred slabs between the nodes' bisector planes (node tangent = heading angle `a`), so s and u are continuous across
  // the polyline's joints (plain nearest-point projection jumps s on the inside of every bend). The same test, order and tie-break as rdQ() in the renderer.
  const na = i => { const N = ND[i]; if (N.a == null) { const t = tg(i); N.a = Math.fround(Math.atan2(t[0], t[1])); } return N.a; };
  function near(x, z) { needZ(z + 400); const k = bsr('z', z); let bd = Infinity, bi = -1, bt = 0, bu = 0, bT = null;
    const test = i => { const A = ND[i], B = ND[i + 1], aa = na(i), ab = na(i + 1), tax = Math.sin(aa), taz = Math.cos(aa), tbx = Math.sin(ab), tbz = Math.cos(ab), da = (x - A.x) * tax + (z - A.z) * taz, db = (x - B.x) * tbx + (z - B.z) * tbz;
      if (!(da >= 0 && db <= 0)) return; const t = da / Math.max(da - db, 1e-6), px = A.x + (B.x - A.x) * t, pz = A.z + (B.z - A.z) * t; let Tx = tax + (tbx - tax) * t, Tz = taz + (tbz - taz) * t; const l = Math.hypot(Tx, Tz); Tx /= l; Tz /= l;
      const u = Tz * (x - px) - Tx * (z - pz), au = Math.abs(u); if (au < bd || (au === bd && i < bi)) { bd = au; bi = i; bt = t; bu = u; bT = [Tx, Tz]; } };
    const lim = () => Math.min(bd, 2500) + SPC; for (let i = k; i >= 0; i--) { if (z - ND[i + 1].z > lim()) break; test(i); } for (let i = k + 1; i < ND.length - 2; i++) { if (ND[i].z - z > lim()) break; test(i); }  // bounded scan: total for any point, however far off the road
    if (bi < 0) { const A = ND[0], a = na(0), tx = Math.sin(a), tz = Math.cos(a), d = Math.hypot(x - A.x, z - A.z); return { d, s: A.s, u: d, dir: [tx, tz], i: 0 }; }  // behind the first node (600 m behind the start) or in no slab
    const A = ND[bi], B = ND[bi + 1]; return { d: bd, s: A.s + (B.s - A.s) * bt, u: bu, dir: bT, i: bi }; }

  // ---------------------------------------------------------------- the beat table: rest -> build -> peakA -> rest2 -> peakB (cave), one zone per cycle, lengths from time × pace
  function mkSeg(i) { if (RM) return mkRush(i); needS((i ? SG[i - 1].s1 : 0) + 1500); const c = i / 5 | 0, b = i % 5, zone = c + 1, nE = nExp(zone), rt = rtExp(nE), R = rng(2, i), pace = .4 * (15 + .125 * nE), L = TB[Math.min(zone - 1, 2)][b] * pace, s0 = i ? SG[i - 1].s1 : 0;
    let biome = 'open'; if (b === 0) biome = i && R() < .4 ? 'kelp' : 'open'; else if (b === 1) { const o = ['spires', 'arches', 'isles'].filter(v => !(i >= 5 && SG[i - 5].biome === v)); biome = o[R() * o.length | 0]; } else if (b === 2) biome = i === 2 || R() < .62 ? 'canyon' : 'islands'; else if (b === 4) biome = 'cave';
    const S = { i, s0, s1: s0 + L, t0: i ? s0 : -2000, L, pace, beat: BEATS[b], biome, zone, nExp: nE, Rt: rt, kind: biome === 'canyon' ? 1 : biome === 'cave' ? 2 : 0, P2: BIO[biome][0], P3: BIO[biome][1], S3: [0, 0, 0, 0], PT: 0, pc: null, sp: null };
    if (S.kind === 1) { S.W = rt + 7; S.A = .3; S.S3 = [0, S.W, S.A, 22]; }
    SG.push(S);
    if (S.kind === 2) caveLay(S);
    if (biome === 'islands') { const r = rng(6, i), n = clp(Math.floor((L - 120) / 140) + 1, 1, 3); S.isl = []; for (let k = 0; k < n; k++) { const Ri = 55 + r() * 20, s = n > 1 ? s0 + 60 + k * (L - 120) / (n - 1) : s0 + L / 2, u = (k % 2 ? 1 : -1) * (1.25 * Ri + rt + 6), w = W(s, u); S.isl.push([w[0], w[1], Ri, 5 + r() * 8, s, u]); } }
    return S; }
  function segS(s) { while (!SG.length || SG[SG.length - 1].s1 <= s) mkSeg(SG.length); let lo = 0, hi = SG.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (SG[m].s1 > s) hi = m; else lo = m + 1; } return SG[lo]; }
  const segI = i => { while (SG.length <= i) mkSeg(SG.length); return SG[i]; };
  const mvC = (S, s) => S.A * (22 * Math.sin(s * .011) + 9 * Math.sin(s * .029 + 1.3));  // canyon centre offset (the renderer's X4 meander, along the road)

  // ---------------------------------------------------------------- terrain mirror: colG() of the renderer in road mode (without landmark flattening and the dive-only X4 canyon)
  function colR(x, z) { const Q = near(x, z), d = Q.d, s = Q.s, u = Q.u, wr = 1 - sst(100, 160, d), sd = SD; let a2 = [0, 0, 0, 0], a3 = [0, 0, 0, 0], ws = 0, cw = 0, cp = [0, 0, 0, 0], RP = [0, 0, 0];
    const S0 = segS(s); for (let i = Math.max(0, S0.i - 1); i <= S0.i + 1; i++) { const S = segI(i), w = sst(S.t0 - 30, S.t0 + 30, s) * (1 - sst(S.s1 - 30, S.s1 + 30, s)); if (w <= 0) continue; ws += w;
      for (let k = 0; k < 4; k++) { a2[k] += w * S.P2[k]; a3[k] += w * S.P3[k]; }
      if (S.kind === 1) { cw += w; for (let k = 0; k < 4; k++) cp[k] += w * S.S3[k]; }
      if (S.kind === 2) { const q = S.S3, wp = sst(q[1] - 25, q[1], s) * (1 - sst(q[2], q[2] + 25, s)) * (1 - sst(q[3] - 25, q[3], d)); if (wp > RP[0]) RP = [wp, S.PT, q[0]]; } }
    const P2 = N2.map((n, k) => mix(n, a2[k] + (1 - ws) * n, wr)), P3 = N3.map((n, k) => mix(n, a3[k] + (1 - ws) * n, wr)), bo = P3[2];
    let h = FL + 9 * P2[0] * fbm(x * .0035, z * .0035, sd, 4) + 3.5 * P3[1] * fbm(x * .013, z * .013, sd + 3, 3) + bo;
    let cn = 1 - Math.abs(fbm(x * .0028, z * .0028, sd + 7, 3) * 2); h -= P2[1] * sst(P3[0], .96, cn);
    if (cw > 0) { const rc = cw * wr, Wc = cp[1] / cw, Ac = cp[2] / cw, rise = cp[3] / cw, mv = Ac * (22 * Math.sin(s * .011) + 9 * Math.sin(s * .029 + 1.3)), wl = sst(Wc, Wc + 22, Math.abs(u - mv));
      const fl = FL - 2 + 2.5 * fbm(x * .02, z * .02, sd + 5, 2), top = Math.max(h, FL + rise + 3 * fbm(x * .011, z * .011, sd + 83, 2)); h = mix(h, mix(fl, top, wl), rc); cn = Math.max(cn, rc * (1 - Math.abs(2 * wl - 1))); }
    let rd = 1 - Math.abs(fbm(x * .0024, z * .0024, sd + 11, 3) * 2); h += P2[2] * sst(.85, .98, rd) * (.6 + .4 * fbm(x * .02, z * .02, sd, 2));
    if (P2[3] > 0) { const hh = (h - FL) / 6, th = FL + (Math.floor(hh) + sst(.3, .7, hh - Math.floor(hh))) * 6; h = mix(h, th, P2[3]); }
    let crag = P3[3];
    if (RP[0] > 0) { let pt = RP[1] + 1.5 * fbm(x * .02, z * .02, sd + 71, 3); if (RP[2] > 0) { const hw = 1 - sst(7, 12, Math.hypot(s - RP[2], u)); pt = mix(pt, -24, hw); } h = mix(h, pt, RP[0]); cn *= 1 - RP[0]; rd *= 1 - RP[0]; crag = mix(crag, .6, RP[0]); }
    const h0 = Math.min(h, FL); for (let i = Math.max(0, S0.i - 2); i <= S0.i + 2; i++) { const S = segI(i); if (!S.isl) continue; for (const I of S.isl) { const r = Math.hypot(x - I[0], z - I[1]); if (r >= I[2] * 1.6) continue; const w = fbm(x * .006, z * .006, sd + 61, 3), t = clp(1 - r / (I[2] * (1 + .5 * w)), 0, 1), rid = 1 - Math.abs(fbm(x * .017, z * .017, sd + 67, 3) * 2);
      h = Math.max(h, h0 + (-15 - h0) * sst(0, .55, t) + (I[3] + 15) * sst(.5, .6, t) + 16 * t * (1 - t) * (rid - .45)); } }
    return { h, cn, rd, crag, wp: RP[0], sky: RP[2] > 0 && Math.hypot(s - RP[2], u) < 13, s, u, d }; }
  // lowest the rock surface can be at x,z: the surface-net noise of sdG3 displaces it by at most 2·(1.2·crag·0.875·S + 0.35·crag·0.75)
  const topMin = (x, z, c) => { c = c || colR(x, z); return c.h - 2 * (1.2 * c.crag * .875 * sst(.75, .9, Math.max(c.cn, c.rd)) + .35 * c.crag * .75) - .05; };
  const plateauMin = (x, z) => { const c = colR(x, z); return c.wp >= 1 && !c.sky ? PMIN : topMin(x, z, c); };

  // ---------------------------------------------------------------- caves: laid out by a 3D turtle in road coordinates, sized from the swimmer's envelope
  // One gallery that follows the road: a ramp down from a notch in the plateau's near cliff (≤ 26°, funnel 16 m → tunnel), a weave of arcs (radius ≥ max(Rt,24)+7),
  // a turnaround chamber (gold ring), a side loop through a second chamber (×4 ring), and a ramp up to a notch in the far cliff. Zone 1: ramp, one chamber under a skylight, ramp.
  function caveLay(S) { const rt = S.Rt, z1 = S.zone === 1 || !!S.rush, ta = S.rush ? 19.5 * Math.PI / 180 : TA, rT = tunR(rt) + 1, Rf = Math.max(16, rT + 3), rtc = Math.max(rt, 24), rho = rtc + 10, dv = RV * (1 - Math.cos(ta));
    // chambers: the renderer's ellipsoid distance is (|q.xz, q.y·R/V| − R)·V/R, so sideways clearance shrinks by V/R; all chambers take a full-lock turn at Rt 24
    const yc = Math.min(ROOF - 19, ROOF - rT - dv), V = Math.min(19, yc + 57.7), Rc = rtc + 12;  // every chamber, zone 1's too, takes a full-lock turn at Rt 24 (a long tail or a Dash)
    const lay = flip => { const R = rng(5, S.i), caps = [], main = [], loop = [], cham = [], gal = []; let P = [0, 0, -12.5], ph = 0, pt = -ta, rc = Rf, out = main, sl = 0, ls = [0, 0]; main.push(P.slice());
    const mv = (L, r1, k) => { if (k === 't' && L > 25) { const n = Math.ceil(L / 25), r0 = rc; for (let j = 1; j <= n; j++) mv(L / n, r0 + (r1 - r0) * j / n, 'T'); for (let j = 1; j <= n; j++) caps[caps.length - j].k = 't'; return; }  // long tunnels in <= 25 m pieces, so they bend with the road
      const Q = [P[0] + Math.cos(pt) * Math.cos(ph) * L, P[1] + Math.cos(pt) * Math.sin(ph) * L, P[2] + Math.sin(pt) * L]; caps.push({ a: [...P, rc], b: [...Q, r1], k }); P = Q; rc = r1; out.push(P.slice()); };
    const harc = (ang, rr = rho) => { const n = Math.max(1, Math.ceil(Math.abs(ang) / .42)), da = ang / n, L = 2 * rr * Math.sin(Math.abs(da) / 2); for (let k = 0; k < n; k++) { ph += da / 2; mv(L, rT, 't'); ph += da / 2; } };
    const varc = (dp) => { const n = Math.max(1, Math.ceil(Math.abs(dp) / .2)), da = dp / n, L = 2 * RV * Math.sin(Math.abs(da) / 2); for (let k = 0; k < n; k++) { pt += da / 2; mv(L, rT, 't'); pt += da / 2; } };
    const chamber = (Rr, Vv, hl, lst, m) => { const cs = P[0] + hl + Rr - 4; caps.push({ a: [cs - hl, P[1], P[2], -Rr], b: [cs + hl, P[1], P[2], -Vv], k: 'c' }); lst.push({ s: cs, u: P[1], y: P[2], R: Rr, V: Vv, hl, m }); mv(2 * (hl + Rr - 4), rT, 't'); };
    // the way in: one straight 'm' (mouth) capsule from the notch down to where a tunnel's roof clears the plateau by 4 m, more ramp, then level out
    mv((-12.5 - (ROOF - rT)) / Math.sin(ta), rT, 'm'); const rest = (P[2] - (yc + dv)) / Math.sin(ta); if (rest > (S.rush ? 4 : .5)) mv(rest, rT, "t"); varc(ta);
    if (z1 && S.rush) { gal.push([P[0], 0, P[2]]); mv(S.lg, rT, 't'); gal[0][1] = P[0]; chamber(Rc, V, 2, cham, 2); gal.push([P[0], 0, P[2]]); mv(S.lg, rT, 't'); gal[1][1] = P[0]; }  // Riptide: a level gallery either side of the hall, for the cave's own sets
    else if (z1) { mv(6, rT, 't'); chamber(Rc, V, 2, cham, 2); mv(6, rT, 't'); }
    else { mv(10, rT, 't'); const sg = (R() < .5 ? 1 : -1) * flip, th = .45 + R() * .2; if (S.zone > 2) { harc(sg * th); harc(-2 * sg * th); harc(sg * th); mv(8, rT, 't'); } chamber(Rc, V, 8, cham, 2); mv(10, rT, 't');
      // side loop: leaves 3 m into the next straight (inside it, so it's a branch and not a kink), swings 2*rho out through a second chamber, and rejoins 3 m before its end
      const Rs = Rc, Ls = 2 * (8 + Rs - 4), Lm = 4 * (rho + 4) + Ls + 6, P0 = P.slice(); sl = -sg; ls = [P0[0], P0[0] + Lm]; mv(Lm, rT, 't'); const Pend = P.slice();
      out = loop; P = [P0[0] + 3, P0[1], P0[2]]; ph = 0; pt = 0; rc = rT; loop.push(P.slice()); harc(sl * Math.PI / 2, rho + 4); harc(-sl * Math.PI / 2, rho + 4); chamber(Rs, V, 8, cham, 4); harc(-sl * Math.PI / 2, rho + 4); harc(sl * Math.PI / 2, rho + 4);
      out = main; P = Pend; ph = 0; pt = 0; rc = rT; mv(10, rT, 't'); }
    // the way out: level -> ramp up -> 'm' capsule up to the far notch
    varc(ta); const up = ((ROOF - rT) - P[2]) / Math.sin(ta); if (up > (S.rush ? 4 : .5)) mv(up, rT, "t"); mv((-12.5 - P[2]) / Math.sin(ta), Rf, 'm');
    return { caps, main, loop, cham, gal, sl, ls, Lc: P[0] }; };
    // the side loop goes to the outside of the road's bend there (on the inside the road frame squeezes its arcs)
    let Ly = lay(1); const Lc = Ly.Lc, so = S.s0 + Math.max(45, (S.L - Lc) / 2); if (so + Lc + 45 > S.s1) { S.s1 = so + Lc + 45; S.L = S.s1 - S.s0; }
    if (Ly.sl) { const t1 = fr(so + Ly.ls[0]), t2 = fr(so + Ly.ls[1]), want = t1.tx * t2.tz - t1.tz * t2.tx < 0 ? -1 : 1; if (want !== Ly.sl) Ly = lay(-1); }
    const { caps, main, loop, cham, gal } = Ly;
    let um = 0; for (const c of caps) for (const e of [c.a, c.b]) um = Math.max(um, Math.abs(e[1]) + Math.abs(e[3]));
    const sky = z1 ? so + cham[0].s : 0; S.PT = PT; S.S3 = [sky, so + (S.rush ? 12 : 6), so + Lc - (S.rush ? 12 : 6), um + 33];
    // to the world
    const toW = p => { const w = W(so + p[0], p[1]); return [w[0], p[2], w[1]]; }, segs = caps.map(c => { const a = toW(c.a), b = toW(c.b); return [a[0], a[1], a[2], c.a[3], b[0], b[1], b[2], c.b[3]]; });
    const chW = cham.map(c => { const w = toW([c.s, c.u, c.y]), f = fr(so + c.s); return { x: w[0], y: w[1], z: w[2], nx: f.tx, nz: f.tz, R: c.R, V: c.V, hl: c.hl, m: c.m, s: so + c.s }; });
    const mainW = main.map(p => toW(p).concat(so + p[0])), loopW = loop.map(p => toW(p).concat(so + p[0]));
    let cx = 0, cz = 0, ylo = 1e9, yhi = -1e9; for (const q of segs) { cx += q[0] + q[4]; cz += q[2] + q[6]; } cx /= segs.length * 2; cz /= segs.length * 2;
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of segs) for (const o of [0, 4]) { const rh = q[3] < 0 ? -q[3] : q[o + 3], rv = q[3] < 0 ? -q[7] : q[o + 3]; ylo = Math.min(ylo, q[o + 1] - rv); yhi = Math.max(yhi, q[o + 1] + rv); b[0] = Math.min(b[0], q[o] - rh); b[1] = Math.min(b[1], q[o + 1] - rv); b[2] = Math.min(b[2], q[o + 2] - rh); b[3] = Math.max(b[3], q[o] + rh); b[4] = Math.max(b[4], Math.min(-6, q[o + 1] + rv)); b[5] = Math.max(b[5], q[o + 2] + rh); }
    const cy = (ylo + Math.min(yhi, -8)) / 2; let Rb = 0; for (const q of segs) for (const o of [0, 4]) Rb = Math.max(Rb, Math.hypot(q[o] - cx, q[o + 1] - cy, q[o + 2] - cz) + Math.max(Math.abs(q[3]), Math.abs(q[7])));
    const m0 = mainW[0], m1 = mainW[mainW.length - 1];
    S.cave = { si: S.i, gal: gal.map(g => [so + g[0], so + g[1], g[2]]), x: cx, y: cy, z: cz, R: Rb + 6, segs, b, ents: [[m0[0], m0[2]], [m1[0], m1[2]]], n: CNAME[(S.i / 5 | 0) % CNAME.length], told: 0, ex: m0[0], ez: m0[2], top: PMIN, road: 1, rush: S.rush ? 1 : 0, zone: S.zone, Rt: rt, rT, Rf,
      cham: chW.filter(c => c.m === 2).map(c => ({ x: c.x, y: c.y, z: c.z, nx: c.nx, nz: c.nz, R: c.R })), uturn: chW, fishS: [], route: mainW, loop: loopW, kinds: caps.map(c => c.k), sIn: so, sOut: so + Lc, sky: sky ? toW([cham[0].s, cham[0].u, -13]) : null }; }

  // ---------------------------------------------------------------- set pieces per beat (deterministic per segment; anchored to the cell they stand in)
  const fl = (x, z) => colR(x, z).h;
  function poisson(r, sA, sB, uA, uB, dmin, tries, ok) { const P = []; for (let t = 0; t < tries; t++) { const s = sA + r() * (sB - sA), u = (r() < .5 ? -1 : 1) * (uA + r() * (uB - uA)); if (P.every(p => Math.hypot(p[0] - s, p[1] - u) >= dmin) && (!ok || ok(s, u))) P.push([s, u]); } return P; }
  function pieces(S) { if (S.pc) return S.pc; if (S.rush) return S.pc = rushPieces(S); const r = rng(3, S.i), rt = S.Rt, out = []; const dir = s => { const f = fr(s); return Math.atan2(f.tx, f.tz); };
    const spire = (s, u, top0, rr, lean) => { const w = W(s, u), h = fl(w[0], w[1]); out.push({ k: 5, x: w[0], y: 0, z: w[1], b0: Math.min(-4, h + top0), b1: rr, b2: lean, yaw: 0, s, u, rad: rr + Math.abs(lean) }); };
    const arch = (s, u, Ra, tb) => { const w = W(s, u), h = fl(w[0], w[1]), y = h + Ra * .45; out.push({ k: 4, x: w[0], y, z: w[1], b0: Ra, b1: tb, b2: 0, yaw: dir(s), s, u, rad: Ra + tb, eye: (h + y + Ra - tb) / 2, h }); };
    if (S.biome === 'spires') for (const [s, u] of poisson(r, S.s0 + 70, S.s1 - 15, 9, 60, 2 * rt + 2 * 2.8 + 4 + 7, 260)) spire(s, u, 14 + r() * 16, 1.6 + r() * 1.2, (r() - .5) * 4);
    if (S.biome === 'arches') for (let s = S.s0 + 78; s < S.s1 - 20; s += Math.max(2.6 * rt, 50) + r() * 15) arch(s, (r() - .5) * 8, 11 + r() * 3, 1.5 + r() * .6);
    if (S.biome === 'isles') for (const [s, u] of poisson(r, S.s0 + 75, S.s1 - 15, 14, 55, 2 * rt + 2 * 8 + 7, 200)) { const w = W(s, u), h = fl(w[0], w[1]); out.push({ k: 2, x: w[0], y: Math.min(-14, h + 10 + r() * 10), z: w[1], b0: 5 + r() * 3, b1: 2.5 + r() * 1.5, b2: 5 + r() * 3, yaw: r() * 3, s, u, rad: 9.5 }); }
    if (S.biome === 'canyon') { let k = 0; for (let s = S.s0 + 25; s < S.s1 - 80; s += 3 * rt + 10 + r() * 8, k++) { const m = mvC(S, s);  // pillar slalom down the canyon, an arch across it every third slot
      if (k % 3 === 2) arch(s, m, 12, 1.6); else spire(s, m + (k % 2 ? 1 : -1) * (S.W - 4), 20 + r() * 4, 2.2 + r(), 0); } }
    return S.pc = out; }

  // ---------------------------------------------------------------- content spots per beat
  function hardNear(S, x, y, z) { let d = 99; for (const p of pieces(S)) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue; let e;
      if (p.k === 5) { const by = p.b0 + 64, py = y + 64, t = clp((dx * p.b2 + py * by) / (p.b2 * p.b2 + by * by), 0, 1); e = Math.hypot(dx - p.b2 * t, py - by * t, dz) - p.b1; }
      else if (p.k === 4) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; e = Math.hypot(Math.hypot(lx, y - p.y) - p.b0, lz) - p.b1 - .25; }
      else { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, ly = y - p.y; e = (Math.hypot(lx / p.b0, ly * (ly < 0 ? .55 : 1) / p.b1, lz / p.b2) - 1) * Math.min(p.b0, p.b1, p.b2) - 1.6; }
      d = Math.min(d, e); } return d; }
  // a beat's fish, rings and markers (no hazards); every ring carries its road position s
  function baseOf(S) { if (S.sp0) return S.sp0; if (S.rush) return S.sp0 = rushSpots(S); const r = rng(4, S.i), out = [], rt = S.Rt, b = BEATS.indexOf(S.beat), sa = Math.max(S.s0, 40), dirAt = s => { const f = fr(s); return [f.tx, f.tz]; };
    const fish = (sA, sB, n, uf, yf, ex) => { const pts = []; for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) : 0, s = sA + (sB - sA) * t, w = W(s, uf(t, s)), y = clp(yf(w[0], w[1], t, s), -58, -9); if (S.kind !== 2 && hardNear(S, w[0], y, w[1]) < 3.5) continue; pts.push([w[0], y, w[1]]); } if (pts.length > 2) out.push(Object.assign({ k: 'fish', pts }, ex || {})); };
    const ring = (s, u, y, m, rad) => { const w = W(s, u), d = dirAt(s); out.push({ k: 'ring', x: w[0], y, z: w[1], nx: d[0], nz: d[1], rad, m, s }); };
    const fy = (o, lo = -40, hi = -12) => (x, zz) => clp(fl(x, zz) + o, lo, hi);
    // an open-water ring on the racing line, nudged sideways off any set piece (inside a cave: on the gallery)
    const openRing = (s, m = 1, rad = 5) => { if (S.kind === 2) { const C = S.cave; if (s > C.sIn - 30 && s < C.sIn) s = C.sIn - 30; if (s > C.sOut && s < C.sOut + 30) s = C.sOut + 30;
        if (s >= C.sIn && s <= C.sOut) { const yl = Math.min(...C.route.map(p => p[1])) + 2; for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10]) { const s2 = s + k * 10; if (s2 > C.sIn && s2 < C.sOut && cen(s2).y < yl) { s = s2; break; } }  // on the level gallery, never in a ramp
          const p = cen(s), q = cen(s + 2), l = Math.hypot(q.x - p.x, q.z - p.z) || 1; out.push({ k: 'ring', x: p.x, y: p.y, z: p.z, nx: (q.x - p.x) / l, nz: (q.z - p.z) / l, rad, m, s, cave: 1 }); return; } }
      const P = segS(s); for (const du of [0, 6, -6, 12, -12, 20, -20, 30, -30]) { const u = (P.kind === 1 ? mvC(P, s) : 0) + du, w = W(s, u), y = P.kind === 1 ? FL + 7 : clp(fl(w[0], w[1]) + 10, -36, -12); if (hardNear(P, w[0], y, w[1]) >= 7) { ring(s, u, y, m, rad); return; } } };
    if (b === 0 || b === 3) { // rest: wide open, dense fish fields, a white ring (at s = 150 on the first beat, clear of the starter line); a whale-ring marker after each peak
      const span = Math.max(S.s1 - sa - 30, 40); for (let k = 0; k < 4; k++) { const sA = sa + 10 + k * span / 4, u0 = (r() - .5) * 60, p = r(), o = 6 + r() * 6;
        fish(sA, sA + 36, 14, p < .5 ? (t => u0 + 6 * Math.sin(t * 6.283)) : (t => u0 + 10 * Math.sin(t * 3.14)), p < .5 ? fy(o) : ((x, zz, t) => clp(fl(x, zz) + o + 3 * Math.sin(t * 9.4), -40, -12))); }
      openRing(S.i === 0 ? 150 : Math.max(sa + 20, S.s0 + .45 * S.L));
      if (S.i > 0) { const s = S.s0 + .72 * S.L, w = W(s, 0), d = dirAt(s); out.push({ k: 'whale', x: w[0], y: -16, z: w[1], nx: d[0], nz: d[1], s }); } }
    else if (S.kind === 0 && b === 1) { // build: slalom strings through the gaps (arch eyes in an arch field), a ring mid-beat, the golden shoal at the end
      if (S.biome === 'arches') for (const p of pieces(S)) fish(p.s - 14, p.s + 14, 11, () => p.u, () => p.eye);
      else for (let s = S.s0 + 30; s < S.s1 - 100; s += 70) { const ph = r() * 6.28; fish(s, s + 38, 14, t => 7 * Math.sin(t * 6.283 + ph), fy(S.biome === 'isles' ? 6 : 8)); }
      if ((S.s0 + S.s1) / 2 > 210) openRing((S.s0 + S.s1) / 2);  // (the first build beat already has the s = 150 ring)
      fish(S.s1 - 52, S.s1 - 8, 18, t => 3 * Math.sin(t * 12.57), (x, zz, t) => clp(fl(x, zz) + 9 + 2 * Math.sin(t * 6.283), -36, -12), { gold: 1 }); }
    else if (S.biome === 'canyon') { // pillar slalom: the fish line swings away from each pillar; gold rings in the arches and at the exit
      const pc = pieces(S), yC = FL - 2 + 8; for (let s = S.s0 + 40; s < S.s1 - 60; s += 48) fish(s, s + 45, 16, (t, ss) => { let u = mvC(S, ss); for (const p of pc) if (p.k === 5 && Math.abs(p.s - ss) < 1.6 * rt) u -= Math.sign(p.u - mvC(S, p.s)) * (S.W * .45) * (1 - Math.abs(p.s - ss) / (1.6 * rt)); return u; }, () => yC);
      for (const p of pc) if (p.k === 4) { const d = dirAt(p.s); out.push({ k: 'ring', x: p.x, y: p.eye, z: p.z, nx: d[0], nz: d[1], rad: 3.6, m: 2, s: p.s }); }
      ring(S.s1 - 40, mvC(S, S.s1 - 40), yC + 1, 2, 3.6); }
    else if (S.biome === 'islands') { for (const I of S.isl) fish(I[4] - 30, I[4] + 30, 18, t => -Math.sign(I[5]) * 8 * Math.sin(t * 3.14), fy(9)); openRing(S.s1 - 40, 2, 3.6); }
    else if (S.kind === 2) { const C = S.cave; // cave: a line in towards the notch, strings down the gallery and round the loop, gold in the turnaround chamber, ×4 in the side chamber
      fish(C.sIn - 75, C.sIn - 22, 16, () => 0, () => -16);
      const along = (R, step, n) => { const L = [0]; for (let i = 1; i < R.length; i++) L.push(L[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1], R[i][2] - R[i - 1][2])); const at = d => { let i = 0; while (i < R.length - 2 && L[i + 1] < d) i++; const t = clp((d - L[i]) / Math.max(L[i + 1] - L[i], 1e-6), 0, 1); return [0, 1, 2].map(k => R[i][k] + (R[i + 1][k] - R[i][k]) * t); };
        const tot = L[L.length - 1]; for (let d0 = 8; d0 < tot - 8; d0 += step * n + 20) { const pts = []; for (let k = 0; k < n && d0 + k * step < tot - 4; k++) { const p = at(d0 + k * step); pts.push([p[0], p[1] - 1.5, p[2]]); } if (pts.length > 2) out.push({ k: 'fish', pts, cave: 1 }); } };
      along(C.route, 3.2, 12); if (C.loop.length) along(C.loop, 3.2, 10);
      for (const c of C.uturn) out.push({ k: 'ring', x: c.x, y: c.y, z: c.z, nx: c.nx, nz: c.nz, rad: c.m === 4 ? 3.2 : 3.6, m: c.m, cave: 1, s: c.s }); }
    // no stretch of road without a ring for more than ~20 s at the zone's pace (≤ 350 m); none closer than 140 m to the start
    const G = Math.min(350, 20 * S.pace), rs = out.filter(o => o.k === 'ring').map(o => o.s).sort((a, c) => a - c), pts = [S.i === 0 ? 150 - G : S.s0 - G / 2, ...rs, S.s1 + G / 2];
    for (let j = 0; j + 1 < pts.length; j++) { const a = pts[j], c = pts[j + 1]; if (c - a <= G) continue; const n = Math.ceil((c - a) / G) - 1; for (let q = 1; q <= n; q++) { const s = a + (c - a) * q / (n + 1); if (s >= Math.max(S.s0, 140) && s < S.s1) openRing(s); } }
    for (const it of out) { const p = it.pts ? it.pts[0] : [it.x, it.y, it.z]; it.ax = p[0]; it.az = p[2]; }
    return S.sp0 = out; }
  // hazard sites: none on rest beats; density rises with the zone; zone 1 only gets the helpful current (one per build and peak-A beat).
  // Every site keeps ≥ 25 m (horizontally) from every ring of its own and the neighbouring beats and stays out of the cave chambers.
  function spotsOf(S) { if (S.sp) return S.sp; if (S.rush) return S.sp = baseOf(S); const base = baseOf(S), r = rng(7, S.i), z = S.zone, b = BEATS.indexOf(S.beat), hz = [], dirAt = s => { const f = fr(s); return [f.tx, f.tz]; };
    const nb = [S.i > 0 ? segI(S.i - 1) : null, S, segI(S.i + 1)].filter(Boolean), rings = nb.flatMap(P => baseOf(P).filter(o => o.k === 'ring')), chs = nb.flatMap(P => P.cave ? P.cave.uturn : []);
    const ok = it => rings.every(q => Math.hypot(q.x - it.x, q.z - it.z) >= 25) && chs.every(c => Math.hypot(c.x - it.x, c.z - it.z) >= c.R + 6);
    const H = (type, s, u, y, ex) => { const w = W(s, u), d = dirAt(s); return Object.assign({ k: 'haz', type, x: w[0], y: y != null ? y : clp(fl(w[0], w[1]) + 10, -40, -12), z: w[1], dx: d[0], dz: d[1], zone: z, beat: S.beat, biome: S.biome, s }, ex); };
    if (b !== 0 && b !== 3) { let pool = HZ[S.biome].filter(t => HMIN[t] <= z), n = Math.min(5, z);
      if (z === 1) { pool = S.kind === 2 ? [] : ['current']; n = pool.length; }
      if (S.kind === 2 && pool.length) { const R = S.cave.route, nn = R.length; for (let k = 0; k < n; k++) { const t = pool[k % pool.length], i0 = 2 + Math.floor((k + .5) / n * (nn - 4));
          for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const i = i0 + o; if (i < 2 || i > nn - 3) continue; const p = R[i], d = dirAt(p[3]);
            const it = { k: 'haz', type: t, x: p[0], y: t === 'urchin' ? p[1] - S.cave.rT + 1.5 : p[1], z: p[2], dx: d[0], dz: d[1], r: t === 'murk' ? 9 : 6, zone: z, beat: S.beat, biome: S.biome, s: p[3], cave: 1 }; if (ok(it)) { hz.push(it); break; } } } }
      else for (let k = 0; k < n; k++) { const s0 = S.s0 + 60 + (k + .3 + r() * .4) / n * (S.L - 120), t = pool[(k + (r() * 2 | 0)) % pool.length], cy = S.kind === 1, r1 = r(), r2 = r(), sd = k % 2 ? 1 : -1;
        const mk = s => t === 'current' ? H(t, s, cy ? mvC(S, s) : 0, cy ? FL + 6 : null, { len: 110, r: 12 }) : t === 'jelly' ? H(t, s, (r1 < .5 ? -1 : 1) * (10 + r2 * 20), null, { r: 20 })
          : t === 'urchin' || t === 'geyser' ? (() => { const u = (r1 - .5) * 30, w = W(s, u); return H(t, s, u, fl(w[0], w[1]), t === 'geyser' ? { r: 3.5, top: -10 } : { r: 7 }); })()
          : t === 'dusk' ? H(t, s, cy ? mvC(S, s) : 0, cy ? FL + 6 : null, {})  // the Dusk Front wakes on peak beats
          : t === 'rockfall' ? H(t, s, mvC(S, s), FL + 20, { len: 60, r: 7 }) : H(t, s, mvC(S, s) + sd * (S.W + 11), FL + 20, { side: sd, w: S.W * .9, len: 40 });
        for (const ds of [0, 30, -30, 60, -60, 90, -90, 120, -120]) { const s = s0 + ds; if (s < S.s0 + 60 || s > S.s1 - 60) continue; const it = mk(s); if (ok(it)) { hz.push(it); break; } } } }
    for (const it of hz) { it.ax = it.x; it.az = it.z; }
    return S.sp = base.concat(hz); }
  // segments whose road passes within `pad` metres (in z) of a z-range; the road climbs in z, so this bounds it
  function segsZ(za, zb) { needZ(zb + 50); const a = ND[bsr('z', za)].s, b = ND[Math.min(ND.length - 1, bsr('z', zb) + 1)].s, S0 = segS(a), S1 = segS(b), o = []; for (let i = S0.i; i <= S1.i; i++) o.push(segI(i)); return o; }

  // ---------------------------------------------------------------- Riptide (ROAD.reset(seed, { rush: 1 })): one endless canyon, Run → Squeeze → Opening, and a cave
  // beat after every third Opening. Everything is sized for the speed the swimmer has there: v(s) = min(29, 17 + k·s) (the Sailfin, the fastest; ×1.2 turn above
  // 25 m/s), k = RUSH.k (0.004). Tier = floor(s / 600): the floor narrows from 60 m to 2·Rt(v) + 10, the meander tightens, the sets come faster (≥ 1.2 s apart).
  const vEnv = s => Math.min(29, 17 + ((typeof RUSH !== 'undefined' && RUSH && RUSH.k) || .004) * Math.max(0, s)), rtV = v => (6 + 14 * clp((v - 13) / 14, 0, 1)) * (v > 25 ? 1.2 : 1), tierOf = s => Math.max(0, Math.floor(s / 600));
  function mkRush(i) { needS((i ? SG[i - 1].s1 : 0) + 1500); const P = i ? SG[i - 1] : null, R = rng(2, i), s0 = P ? P.s1 : 0;
    let beat = 'run', cyc = 0, post = 0; if (P) { cyc = P.cyc; if (P.beat === 'run') beat = 'squeeze'; else if (P.beat === 'squeeze') beat = 'opening'; else if (P.beat === 'opening' && P.cyc % 3 === 2 && !P.post) beat = 'cave'; else if (P.beat === 'cave') { beat = 'opening'; post = 1; } else cyc++; }  // every cave is followed by its own Opening
    const v0 = vEnv(s0), short = cyc % 3 === 0 && cyc > 0, cave = beat === 'cave', gear = cyc + (beat === 'opening' || cave ? 1 : 0) + post, vs = Math.min(13 + gear, 13 + ((typeof RUSH !== 'undefined' && RUSH && RUSH.k) || .004) * s0, 25);  // beats last T seconds for the slowest swimmer (Shellback, base 13, +1 m/s gear per Opening)  // after a cave beat, Run + Squeeze stay short (≤ 40 s between Openings)
    const T = beat === 'run' ? (short ? 6 + R() : 12 + R() * 6) : beat === 'squeeze' ? (short ? 5 : 6 + R() * 4) : 8 + R() * 2, L = cave ? 100 : T * vs, tier = tierOf(s0), rt = rtV(vEnv(s0 + L));
    const Wf0 = Math.max(2 * rt + 12, 60 - 5 * tier), Wf = beat === "squeeze" ? Math.max(2 * rt + 12, Wf0 * .7) : beat === 'opening' ? 90 : Wf0, bio = cave ? 'cave' : 'canyon';
    const S = { i, s0, s1: s0 + L, t0: i ? s0 : -2000, L, pace: v0, beat, cyc, post, biome: bio, zone: tier + 1, tier, nExp: 0, Rt: rt, kind: cave ? 2 : 1, rush: 1, P2: BIO[bio][0], P3: BIO[bio][1], S3: [0, 0, 0, 0], PT: 0, pc: null, sp: null, W: Wf / 2, A: cave ? 0 : Math.min(.9, .3 + .06 * tier) };
    if (!cave) S.S3 = [0, S.W, S.A, beat === 'opening' ? 6 : 22];
    if (cave) { const v = vEnv(s0); S.dtc = Math.min(3.6, 1.6 * Math.max(1.2, 3 - .18 * tier)); S.lg = Math.max(30, 1.2 * v) + S.dtc * v + 15; }  // cave sets: about half the canyon's density
    SG.push(S); if (cave) caveLay(S); return S; }
  // the canyon as the renderer blends it (half width W, meander A over 60 m at beat ends), and a frame along its centre
  function cParam(s) { const S0 = segS(s); let cw = 0, W = 0, A = 0; for (let i = Math.max(0, S0.i - 1); i <= S0.i + 1; i++) { const S = segI(i); if (S.kind !== 1) continue; const w = sst(S.t0 - 30, S.t0 + 30, s) * (1 - sst(S.s1 - 30, S.s1 + 30, s)); if (w <= 0) continue; cw += w; W += w * S.S3[1]; A += w * S.S3[2]; } return cw > 0 ? { W: W / cw, A: A / cw, cw } : { W: 30, A: 0, cw: 0 }; }
  const mvAt = s => cParam(s).A * (22 * Math.sin(s * .011) + 9 * Math.sin(s * .029 + 1.3));
  function cfr(s) { const c = W(s, mvAt(s)), a = W(s - 1, mvAt(s - 1)), b = W(s + 1, mvAt(s + 1)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return { x: c[0], z: c[1], tx, tz, nx: tz, nz: -tx }; }
  const cpt = (s, u) => { const f = cfr(s); return [f.x + u * f.nx, f.z + u * f.nz]; }, Y0 = () => FL + 8;
  // a set is placed only where it is seen ≥ 2.5 s ahead (line of sight down the canyon over the terrain) and not within 1.5 s after a bend (≤ 18° of heading change)
  function losOK(sa, sb) { const A = cpt(sa, 0), B = cpt(sb, 0), y = Y0() + 2; for (let k = 1; k < 12; k++) { const t = k / 12, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t; if (colR(x, z).h > y - 2) return false; } return true; }
  const losTo = (A, ya, B, yb) => { for (let k = 1; k < 16; k++) { const t = k / 16; if (colR(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t).h > ya + (yb - ya) * t - 1) return false; } return true; };
  const hdg = s => { const f = cfr(s); return Math.atan2(f.tx, f.tz); }, bendOK = (s, v) => { const h0 = hdg(s); for (const k of [.5, 1, 1.5]) { let d = hdg(s - k * v) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > .314) return false; } return true; };
  // cave sets, in the two level galleries either side of the hall (the hall itself, under its skylight, is the breather): rock columns to weave between
  // ('cpillar', left/right) and tooth gates ('teeth', a slot between hanging and rising teeth, up/down). Static prims, so collisions are exact.
  // Offsets are from the gallery axis: u to its side, dy up; one axis per set, a tooth gate is never followed by another and leaves 3.5 s of open gallery.
  function mkCaveSets(S) { const out = S.sets = [], C = S.cave, r = rng(9, S.i); if (!C || !C.gal) return out;
    for (const g of C.gal) { let s = g[0] + Math.max(30, 1.2 * vEnv(g[0])), pv = null;
      while (s < g[1] - 12) { const v = vEnv(s), rt = rtV(v), tier = tierOf(s), gw = Math.max(9, 18 - tier), gh = Math.max(10, 16 - tier), um = Math.max(0, C.rT - gw / 2 - 3.5), ym = Math.max(0, C.rT - gh / 2 - 3);
        const pa = RS[RS.length - 1], p = pv || { s: g[0], u: 0, dy: 0, type: pa && (pa.type === 'lowbar' || pa.type === 'highbar' || pa.type === 'teeth') ? 'teeth' : null }, D = s - p.s, dU = Math.min(D * D / (12 * rt), 2 * um), dY = D / 4, type = p.type === 'teeth' || r() < .5 ? 'cpillar' : 'teeth', axis = type === 'teeth' ? 'v' : 'h';
        const u = axis === 'h' ? clp(p.u + (2 * r() - 1) * dU, -um, um) : p.u, dy = axis === 'v' ? clp(p.dy + (2 * r() - 1) * dY, -ym, ym) : p.dy;
        const set = { s, type, u, dy, y: g[2] + dy, gw, gh, axis, cave: 1, gal: g, seg: S.i, i: RS.length, tier, v, ring: null, ringT: 0, Ra: 0, sd: 1 }; RS.push(set); out.push(set); pv = set;
        s += Math.max(S.dtc, type === 'teeth' ? 3.55 : 0) * v; } }
    return out; }
  // the gallery frame at s: the route point and its horizontal normal, and the line's offset there (smoothstep between the cave's sets, zero at gallery ends)
  function caveBase(C, s) { const R = C.route; let i = 0; while (i < R.length - 2 && R[i + 1][3] < s) i++; const t = clp((s - R[i][3]) / Math.max(R[i + 1][3] - R[i][3], 1e-6), 0, 1), dx = R[i + 1][0] - R[i][0], dz = R[i + 1][2] - R[i][2], l = Math.hypot(dx, dz) || 1;
    return { x: R[i][0] + dx * t, y: R[i][1] + (R[i + 1][1] - R[i][1]) * t, z: R[i][2] + dz * t, tx: dx / l, tz: dz / l, nx: dz / l, nz: -dx / l }; }
  function caveOff(C, s) { const g = C.gal && C.gal.find(q => s >= q[0] && s <= q[1]); if (!g) return { u: 0, dy: 0 }; const W = [{ s: g[0], u: 0, dy: 0 }, ...setsOf(segI(C.si)).filter(q => q.gal === g), { s: g[1], u: 0, dy: 0 }];
    let k = 0; while (k < W.length - 2 && W[k + 1].s <= s) k++; const a = W[k], b = W[k + 1], t = sst(a.s, b.s, s); return { u: a.u + (b.u - a.u) * t, dy: a.dy + (b.dy - a.dy) * t }; }
  function lastWP() { for (let k = RS.length - 1; k >= 0; k--) if (!RS[k].cave) return RS[k]; return { s: -1e9, u: 0, y: Y0(), type: 'start' }; }  // the canyon line (cave sets live in the gallery frame)
  function ensureSets(j) { for (; SETN <= j; SETN++) mkSets(segI(SETN)); }
  function mkSets(S) { if (S.beat === 'cave') return mkCaveSets(S); const out = S.sets = []; if (S.beat !== 'run' && S.beat !== 'squeeze') return out; const r = rng(8, S.i), sq = S.beat === "squeeze", pS = [S.i > 0 ? segI(S.i - 1) : null, S.i > 1 ? segI(S.i - 2) : null].find(x => x && x.cave) || null, sMin = Math.max(6 * vEnv(0), pS && pS.cave ? pS.cave.sOut + 160 : 0);  // none in the first 6 s, nor before the line has settled after a cave
    let force = 0; for (let guard = 0; guard < 200; guard++) { const pv = lastWP(); const pa = RS[RS.length - 1] || pv, isB = q => q.type === 'lowbar' || q.type === 'highbar' || q.type === 'teeth', bar = isB(pv) || isB(pa); let s = Math.max(S.s0 + 15, sMin, force, isB(pa) ? pa.s + 3.55 * vEnv(pa.s) : 0, pv.s + Math.max(isB(pv) ? 3.55 : 0, sq ? Math.max(1.2, 2.2 - .12 * tierOf(pv.s)) : Math.max(1.2, 3 - .18 * tierOf(pv.s))) * vEnv(pv.s));  // 3.5 s of open water after a bar
      let ok = false; for (let k = 0; k < 10 && s < S.s1 - 15; k++, s += 8) { const v = vEnv(s); if (losOK(s - 2.5 * v, s) && bendOK(s, v)) { ok = true; break; } } if (!ok || s >= S.s1 - 15) break;
      const v = vEnv(s), rt = rtV(v), tier = tierOf(s), cp = cParam(s), Wl = cp.W * .85, D = s - Math.max(pv.s, s - 60), dU = Math.min(D * D / (12 * rt), Wl), dY = D / 4, first = !RS.length, gw = first ? 20 : tier === 0 ? 18 : Math.max(9, 18 - tier), um = Math.max(0, Wl - gw / 2 - 3);
      const lat = () => clp(pv.u + (2 * r() - 1) * dU, -um, um), yv = y => clp(y, pv.y - dY, pv.y + dY);
      let pool = sq ? ['gate', 'pillar', 'gate'] : ['gate', 'pillar', 'jelly', 'lowbar']; if (!sq && tier >= 1) pool.push('highbar'); if (!sq && Wl >= 20) pool.push('arch'); if (!sq && tier >= 2) pool.push('urchin'); if (!sq && tier >= 4) pool.push('sandfall');
      if (tier === 0) pool = ['gate', 'pillar'];  // the first 600 m teach left/right only: wide gates and pillar gaps
      if (bar) pool = pool.filter(t => t !== 'lowbar' && t !== 'highbar'); if (pv.type === 'urchin' && s - pv.s < 50) pool = pool.filter(t => t !== 'lowbar'); if (pv.type === 'lowbar' && s - pv.s < 50) pool = pool.filter(t => t !== 'urchin');  // never a low bar over an urchin floor
      if (!first && s - pv.s < 2 * vEnv(pv.s)) { const same = pool.filter(t => (t === 'lowbar' || t === 'highbar' || t === 'urchin' ? 'v' : 'h') === pv.axis); if (same.length) pool = same; }  // different dodge axes ≥ 2 s apart
      const vm = Math.min(15 + S.cyc, 15 + .004 * s, 27), el = (pv.ringT || 0) + (pv.s > -1e8 ? (s - pv.s) / vm : 0); if (el >= 12) { const rc = pool.filter(t => t !== 'jelly' && t !== 'sandfall'); if (rc.length) pool = rc; }  // a bonus ring every ~12-20 s of travel
      let type = first ? 'pillar' : pool[r() * pool.length | 0], u = pv.u, y = pv.y, sd = r() < .5 ? 1 : -1;
      const Ra = clp((Wl - gw / 2 - 6) / 2 - 1.6, 7, 9); let ring = null; if (type === 'arch') { const ua = sd * (Wl - Ra - 1.6 - 1); u = ua - sd * (Ra + 1.6 + gw / 2 + 1); if (Math.abs(u) > um || Math.abs(u - pv.u) > dU || Math.abs(ua - pv.u) > 1.6 * dU || Math.abs(ua) + Ra + 1.6 > Wl + 1) type = 'gate'; else { const yA = FL - 2 + Ra * .45; ring = { u: ua, y: (FL - 2 + yA + Ra - 1.6) / 2, rad: Math.min(3.6, Ra - 1.6 - 1.5) }; } }
      if (type === 'sandfall') { u = -sd * Math.min(um, Wl * .5); if (Math.abs(u - pv.u) > dU || !losTo(cpt(s - 3 * v, pv.u), pv.y, cpt(s, sd * cp.W * .9), FL + 4)) type = 'gate'; }  // a sandfall is seen ≥ 3 s ahead (line of sight over the terrain to its foot)
      if (type === 'gate' || type === 'jelly') u = lat(); else if (type === 'pillar') u = first ? 0 : lat();
      else if (type === 'lowbar') { y = yv(FL - 2 + 15); if (y - 6 < FL + 3) type = 'pillar', u = lat(), y = pv.y; } else if (type === 'highbar') { y = yv(FL - 2 + 7); if (y + 7 > -14) type = 'pillar', u = lat(), y = pv.y; } else if (type === 'urchin') y = yv(Math.max(pv.y, FL + 10));
      // the bonus ring sits on the HARDER line, never the easy one: a second, narrower gap in a gate; outside a pillar; skimming a bar or the urchins
      if (!ring && !first && el >= 8) { const fit = u2 => Math.abs(u2 - pv.u) <= 1.6 * dU;
        if (type === 'gate') { const g2 = Math.max(9.5, gw - 3); for (const sg of [sd, -sd]) { const u2 = u + sg * (gw / 2 + 4 + g2 / 2); if (Math.abs(u2) <= Wl - g2 / 2 - 2 && fit(u2)) { ring = { u: u2, y, rad: 3, g2 }; break; } } }
        else if (type === 'pillar') { for (const sg of [sd, -sd]) { const up = u + sg * (gw / 2 + 2.5), u2 = up + sg * 7.7; if (Math.abs(up) <= cp.W + 4 && Math.abs(u2) <= Wl - 4 && fit(u2)) { ring = { u: u2, y, rad: 3 }; break; } } }
        else if (type === 'lowbar' || type === 'highbar' || type === 'urchin') { const y2 = type === 'lowbar' ? y - 6 + 3.2 : type === 'highbar' ? y + 7 - 3.2 : FL - 2 + 6; for (const sg of [sd, -sd]) { const u2 = u + sg * 6; if (Math.abs(u2) <= Wl - 4 && fit(u2)) { ring = { u: u2, y: y2, rad: 2.4 }; break; } } } }
      const axis = type === 'lowbar' || type === 'highbar' || type === 'urchin' ? 'v' : 'h'; if (!first && axis !== pv.axis && s - pv.s < 2 * vEnv(pv.s)) { force = pv.s + 2 * vEnv(pv.s) + .5; continue; }
      const set = { s, type, u, y, gw, sd, tier, v, i: RS.length, seg: S.i, axis, Ra, ring, ringT: ring ? 0 : el }; RS.push(set); out.push(set); force = 0; }
    return out; }
  const setsOf = S => { ensureSets(S.i); return S.sets; };
  // the racing line: through every set's gap, smoothstep in between (one axis per set), down the cave galleries
  function lineAt(s) { const S0 = segS(s); ensureSets(S0.i + 3); let a = null, b = null; for (const st of RS) { if (st.cave) continue; if (st.s <= s) a = st; else { b = st; break; } } a = a || { s: -1e9, u: 0, y: Y0() }; if (!b) return { u: a.u, y: a.y };
    const t = a.s < -1e8 ? 1 : sst(a.s, b.s, s); return { u: a.u + (b.u - a.u) * t, y: a.y + (b.y - a.y) * t }; }
  // a cave whose approach or exit (150 m either side) covers s
  function caveNear(s) { const S0 = segS(s); for (let i = Math.max(0, S0.i - 1); i <= S0.i + 1; i++) { const S = segI(i); if (S.cave && s > S.cave.sIn - 150 && s < S.cave.sOut + 150) return S.cave; } return null; }
  // into a cave: centre the line and settle at -16 m over 100 m, run straight for the last 50 m, then meet the mouth node (-12.5) with no step; the exit mirrors it
  function rushCen(s) { const C = caveNear(s); if (C) { const R = C.route;
      if (s >= R[0][3] && s <= R[R.length - 1][3]) { const b = caveBase(C, s), o = caveOff(C, s); return { x: b.x + o.u * b.nx, y: b.y + o.dy, z: b.z + o.u * b.nz }; }  // the gallery axis, offset through the cave sets' gaps
      if (s < C.sIn) { const L = lineAt(s), t = sst(C.sIn - 150, C.sIn - 50, s), w = cpt(s, L.u * (1 - t)); return { x: w[0], y: L.y + (-16 - L.y) * t + 3.5 * clp((s - C.sIn + 50) / 50, 0, 1), z: w[1] }; }
      const L = lineAt(s), t = sst(C.sOut + 50, C.sOut + 150, s), w = cpt(s, L.u * t); return { x: w[0], y: -16 + (L.y + 16) * t + 3.5 * clp(1 - (s - C.sOut) / 50, 0, 1), z: w[1] }; }
    const L = lineAt(s), w = cpt(s, L.u); return { x: w[0], y: L.y, z: w[1] }; }
  // static obstacle prims of a beat's sets (gate panels and bars are boxes across the canyon, pillars are spires, arches stand to one side)
  // a cave set's prims: two rock columns either side of the gap (floor to roof), or a tooth gate (a slab hanging from the roof and one rising from the floor)
  function cavePieces(C, st, out) { const b = caveBase(C, st.s), yaw = Math.atan2(b.tx, b.tz), top = st.gal[2] + C.rT + 4, bot = st.gal[2] - C.rT - 4;
    if (st.type === 'cpillar') { for (const sg of [-1, 1]) { const up = st.u + sg * (st.gw / 2 + 2.2); if (Math.abs(up) > C.rT - 1) continue; out.push({ k: 5, x: b.x + up * b.nx, y: 0, z: b.z + up * b.nz, b0: top, b1: 2.2, b2: 0, yaw: 0, s: st.s, u: up, rad: 2.2, set: st.i }); } return; }
    const bx = (ya, yb) => out.push({ k: 3, x: b.x, y: (ya + yb) / 2, z: b.z, b0: C.rT + 3, b1: (yb - ya) / 2, b2: 1.5, yaw, s: st.s, u: 0, rad: C.rT + 3, set: st.i }); bx(st.y + st.gh / 2, top); bx(bot, st.y - st.gh / 2); }
  function rushPieces(S) { const out = [], f2 = s => { const f = cfr(s); return Math.atan2(f.tx, f.tz); };
    for (const st of setsOf(S)) { if (st.cave) { cavePieces(S.cave, st, out); continue; } const s = st.s, W0 = cParam(s).W + 14, yaw = f2(s), box = (ua, ub, ya, yb, th) => { const p = cpt(s, (ua + ub) / 2); out.push({ k: 3, x: p[0], y: (ya + yb) / 2, z: p[1], b0: (ub - ua) / 2, b1: (yb - ya) / 2, b2: th, yaw, s, u: (ua + ub) / 2, rad: (ub - ua) / 2, set: st.i }); };
      if (st.type === 'gate') { const gs = [[st.u - st.gw / 2, st.u + st.gw / 2]]; if (st.ring && st.ring.g2) gs.push([st.ring.u - st.ring.g2 / 2, st.ring.u + st.ring.g2 / 2]); gs.sort((a, b) => a[0] - b[0]); let lo = -W0; for (const g of gs) { if (g[0] > lo + 1) box(lo, g[0], -44, -8, 1.2); lo = g[1]; } if (lo < W0 - 1) box(lo, W0, -44, -8, 1.2); }  // panels around the gap (and the ring's narrower second gap)
      else if (st.type === 'pillar') for (const sg of [-1, 1]) { const up = st.u + sg * (st.gw / 2 + 2.5); if (Math.abs(up) > cParam(s).W + 4) continue; const p = cpt(s, up); out.push({ k: 5, x: p[0], y: 0, z: p[1], b0: -8, b1: 2.5, b2: 0, yaw: 0, s, u: up, rad: 2.5, set: st.i }); }
      else if (st.type === 'lowbar') box(-W0, W0, FL - 8, st.y - 6, 1.5); else if (st.type === 'highbar') box(-W0, W0, st.y + 7, -6, 1.5);
      else if (st.type === 'arch') { const ua = st.ring.u, p = cpt(s, ua), y = FL - 2 + st.Ra * .45; out.push({ k: 4, x: p[0], y, z: p[1], b0: st.Ra, b1: 1.6, b2: 0, yaw, s, u: ua, rad: st.Ra + 1.6, eye: st.ring.y, set: st.i }); } }
    return out; }
  // fish (a cyan string through every safe gap, more on the line and dense in the Openings), arch-eye rings, hazard sites and bar edge strips
  function rushSpots(S) { const out = [], r = rng(4, S.i), dirAt = s => { const f = cfr(s); return [f.tx, f.tz]; };
    const along = (sA, sB, n, ex) => { const pts = []; for (let k = 0; k < n; k++) { const p = rushCen(sA + (sB - sA) * k / Math.max(1, n - 1)); pts.push([p.x, p.y - 1, p.z]); } out.push(Object.assign({ k: 'fish', pts }, ex || {})); };
    const sets = setsOf(S), pcs = rushPieces(S);
    sets.forEach((st, j) => { along(st.s - 16, st.s + 4, 9, { cyan: 1, set: st.i });
      const s = st.s, d = dirAt(s), W0 = cParam(s).W, c = cpt(s, 0), H = (type, x, y, z, ex) => out.push(Object.assign({ k: 'haz', rush: 1, type, x, y, z, dx: d[0], dz: d[1], tier: st.tier, s, set: st.i }, ex));
      if (st.type === 'jelly') { const g = cpt(s, st.u); H('jelly', c[0], st.y, c[1], { r: W0, gap: { x: g[0], y: st.y, z: g[1], r: st.gw / 2 + 1.5 } }); }
      else if (st.type === 'urchin') H('urchin', c[0], FL - 2, c[1], { r: W0 * .8, len: 30 });
      else if (st.type === 'sandfall') { const p = cpt(s, st.sd * (W0 + 11)); H('sandfall', p[0], FL + 20, p[1], { side: st.sd, w: W0 * .9, len: 40 }); }
      else if (st.type === 'lowbar' || st.type === 'highbar') { const ye = st.type === 'lowbar' ? st.y - 6 : st.y + 7, pts = []; for (let u = -W0; u <= W0; u += 3) { const p = cpt(s - 1.6, u); pts.push([p[0], ye, p[1]]); } H('edge', c[0], ye, c[1], { pts, side: st.type === 'lowbar' ? 'top' : 'bottom' }); }
      if (st.ring) { const p = cpt(s, st.ring.u); out.push({ k: 'ring', x: p[0], y: st.ring.y, z: p[1], nx: d[0], nz: d[1], rad: st.ring.rad, m: 2, s, set: st.i, bonus: 1 }); } });
    // Openings and cave halls have no sets: their bonus ring sits off the line (to one side and lower in an Opening; to the side of the gallery in a cave hall)
    if (S.beat === 'opening') { const sm = (S.s0 + S.s1) / 2, rt = rtV(vEnv(sm)), L0 = lineAt(sm), du = Math.min(.55 * S.W, (S.L / 2) ** 2 / (12 * rt), 18) * (r() < .5 ? -1 : 1), p = cpt(sm, L0.u + du), d = dirAt(sm); out.push({ k: 'ring', x: p[0], y: L0.y - 4, z: p[1], nx: d[0], nz: d[1], rad: 3, m: 2, s: sm, set: -1, bonus: 1, du }); }
    for (const st of sets) if (st.cave && st.type === 'teeth') { const b = caveBase(S.cave, st.s - 1.6); for (const [ye, side] of [[st.y + st.gh / 2, 'bottom'], [st.y - st.gh / 2, 'top']]) { const pts = []; for (let u = -S.cave.rT; u <= S.cave.rT; u += 3) pts.push([b.x + u * b.nx, ye, b.z + u * b.nz]); out.push({ k: 'haz', rush: 1, type: 'edge', pts, side, x: b.x, y: ye, z: b.z, dx: b.tx, dz: b.tz, s: st.s, set: st.i, tier: st.tier }); } }  // glowing edges on both teeth
    if (S.cave) { const c = S.cave.uturn[0], pts = []; for (let y = c.y - 4; y <= -16; y += 2.5) pts.push([c.x, y, c.z]); out.push({ k: 'fish', pts, column: 1 }); }  // the hall: a column of fish rising to the skylight, the mid-cave breather
    if (S.cave) { const c = S.cave.uturn[0]; out.push({ k: 'ring', x: c.x + c.nz * 9, y: c.y, z: c.z - c.nx * 9, nx: c.nx, nz: c.nz, rad: 3, m: 2, s: c.s, set: -1, bonus: 1, cave: 1 }); }
    if (S.beat === 'opening') for (let k = 0; k < 5; k++) { const sA = S.s0 + 20 + k * (S.L - 50) / 5, u0 = (r() - .5) * 50, o = 4 + r() * 6, pts = []; for (let q = 0; q < 14; q++) { const s = sA + q * 2.8, p = cpt(s, u0 + 6 * Math.sin(q * .45)); pts.push([p[0], clp(fl(p[0], p[1]) + o, -40, -12), p[1]]); } out.push({ k: 'fish', pts }); }
    // (no free fish along runs or caves: rebuilding the shoal means taking the line)
    for (const it of out) { const p = it.pts ? it.pts[0] : [it.x, it.y, it.z]; it.ax = p[0]; it.az = p[2]; }
    return out; }
  // the line through set i that a swimmer can fly at its local speed with no hover: from the previous set (or 60 m before) to the next (or 30 m after)
  // ringLine: the harder line through set i's bonus ring instead (from the easy line 80 m before, back onto it 80 m after; null if the set has no ring)
  function clearLine(i, ringLine) { while (RS.length <= i + 1) ensureSets(SETN + 1); const st = RS[i], sa = i ? RS[i - 1].s : st.s - 60, sb = RS[i + 1] ? RS[i + 1].s : st.s + 30, out = [];
    if (ringLine) { if (!st.ring) return null; const a = Math.max(sa, st.s - 80), b = Math.min(sb, st.s + 80), La = lineAt(a), Lb = lineAt(b); for (let s = a; s <= b + 1e-6; s += 2) { const t = s <= st.s ? sst(a, st.s, s) : 1 - sst(st.s, b, s), E = s <= st.s ? La : Lb, u = E.u + (st.ring.u - E.u) * t, y = E.y + (st.ring.y - E.y) * t, w = cpt(s, u); out.push([w[0], y, w[1]]); } return out; }
    for (let s = sa; s <= sb; s += 2) { const p = rushCen(s); out.push([p.x, p.y, p.z]); } return out; }
  // ---------------------------------------------------------------- the renderer's table: polyline nodes within 1350 m of the cell centre and the beats they touch
  function table(cx, cz) { needZ(cz + 1500); const T = new Float32Array(4 + NN * 4 + NS * 16), R2 = 1350; let a = -1, b = -1;
    for (let i = bsr('z', cz - R2); i < ND.length && ND[i].z <= cz + R2; i++) if (Math.hypot(ND[i].x - cx, ND[i].z - cz) <= R2) { if (a < 0) a = i; b = i; }
    if (a < 0) { const q = near(cx, cz); a = q.i; b = q.i + 1; } else { a = Math.max(0, a - 1); b = Math.min(ND.length - 1, b + 1); }
    while (b - a + 1 > NN) { if (Math.hypot(ND[a].x - cx, ND[a].z - cz) > Math.hypot(ND[b].x - cx, ND[b].z - cz)) a++; else b--; }
    const sC = near(cx, cz).s; let i0 = segS(ND[a].s - 60).i, i1 = segS(ND[b].s + 60).i; while (i1 - i0 + 1 > NS) { if (sC - segI(i0).s1 > segI(i1).s0 - sC) i0++; else i1--; }
    T.set([b - a + 1, i1 - i0 + 1, SPK, sysMask()], 0); for (let i = a; i <= b; i++) T.set([ND[i].x, ND[i].z, ND[i].s, na(i)], 4 + (i - a) * 4);
    for (let i = i0; i <= i1; i++) { const S = segI(i), o = 4 + NN * 4 + (i - i0) * 16; T.set([S.t0, S.s1, S.kind, S.PT], o); T.set(S.P2, o + 4); T.set(S.P3, o + 8); T.set(S.S3, o + 12); }
    return T; }

  // ---------------------------------------------------------------- build: the road's content for the 3×3 cells around (px, pz)
  // ls.js calls build() after clearing the cell content and before its generic fill, and post() after the fill. Every road piece belongs to the cell it
  // stands in, so a cell's pieces are the same whenever it is in the window (terrain chunks bake them in). Caves go in whole when they touch the window.
  function build(px, pz) { syncD(); const ci = Math.floor(px / CW), cj = Math.floor(pz / CW), x0 = (ci - 1) * CW, x1 = (ci + 2) * CW, z0 = (cj - 1) * CW, z1 = (cj + 2) * CW, inW = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
    CX = (ci + .5) * CW; CZ = (cj + .5) * CW; needZ(z1 + 900); const SS = segsZ(z0 - 700, z1 + 700);
    for (const S of SS) { for (const p of pieces(S)) if (inW(p.x, p.z)) { const q = prim(p.k, p.x, p.y, p.z, p.b0, p.b1, p.b2, p.yaw); if (q) q.road = 1; if (typeof SPOTS !== 'undefined') SPOTS.push({ x: p.x, z: p.z, r: p.rad + 4 }); }
      if (S.isl && typeof ISL !== 'undefined') for (const I of S.isl) if (inW(I[0], I[1])) ISL.push(I.slice(0, 4)); }
    const cv = SS.filter(S => S.cave && S.cave.b[3] >= x0 && S.cave.b[0] < x1 && S.cave.b[5] >= z0 && S.cave.b[2] < z1).map(S => S.cave).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)).slice(0, 2);
    for (const C of cv) { C.told = typeof TOLD !== 'undefined' && TOLD.has(Math.round(C.ex) + ',' + Math.round(C.ez)) ? 1 : 0; if (typeof SPOTS !== 'undefined') SPOTS.push({ x: C.x, z: C.z, r: C.R }); }
    for (let k = CSYS.length - 1; k >= 0; k--) if (CSYS[k].road) CSYS.splice(k, 1); CSYS.unshift(...cv);
    if (typeof SPOTS !== 'undefined') for (let i = bsr('z', z0 - 200); i < ND.length && ND[i].z < z1 + 200; i++) SPOTS.push({ x: ND[i].x, z: ND[i].z, r: 70 });  // the generic fill keeps off the corridor
    post(px, pz); }
  // prune whatever generic fill still landed on the corridor, put the road's prims after the landmarks (LMA..LMB is the landmark range), keep ≤ 256 prims, ≤ 8 systems, ≤ 96 segments
  function post(px, pz) { const nr = (x, z, r) => near(x, z).d < 140 + r, sz = p => p.k === 7 ? p.b0 * 1.5 : p.k === 5 ? p.b1 + 3 : p.k === 4 || p.k === 1 ? p.b0 + p.b1 : p.k === 6 ? p.b1 * 1.35 : Math.max(p.b0, p.b2 || 0);
    const la = typeof LMA !== 'undefined' ? LMA : 0, lb = typeof LMB !== 'undefined' ? LMB : 0, pre = [], lm = [], rest = [], rd = [];
    PRM.forEach((p, k) => { if (p.road) rd.push(p); else if (k < la) pre.push(p); else if (k < lb) lm.push(p); else if (!nr(p.x, p.z, sz(p))) rest.push(p); });
    const room = Math.max(0, 256 - pre.length - lm.length - rd.length); if (rest.length > room) { rest.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)); rest.length = room; }
    PRM.length = 0; PRM.push(...pre, ...lm, ...rest, ...rd); if (typeof LMA !== 'undefined') { LMA = pre.length; LMB = pre.length + lm.length; }
    if (typeof MESAS !== 'undefined') for (let k = MESAS.length - 1; k >= 0; k--) if (nr(MESAS[k].x, MESAS[k].z, MESAS[k].r * 1.5)) MESAS.splice(k, 1);
    if (typeof ISL !== 'undefined') { const mineI = new Set(); for (const S of SG) if (S.isl) for (const I of S.isl) mineI.add(I[0] + ',' + I[1]); for (let k = ISL.length - 1; k >= 0; k--) if (!mineI.has(ISL[k][0] + ',' + ISL[k][1]) && nr(ISL[k][0], ISL[k][1], ISL[k][2] * 1.6)) ISL.splice(k, 1);
      ISL.sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz)); }
    for (let k = CSYS.length - 1; k >= 0; k--) if (!CSYS[k].road && nr(CSYS[k].x, CSYS[k].z, CSYS[k].R)) CSYS.splice(k, 1);
    if (typeof GROT !== 'undefined' && typeof CAVES !== 'undefined') for (let k = GROT.length - 1; k >= 0; k--) { const g = GROT[k], gx = g.x != null ? g.x : g.mx, gz = g.z != null ? g.z : g.mz; if (gx != null && nr(gx, gz, 40)) { GROT.splice(k, 1); CAVES.splice(k, 1); } }
    CSYS.sort((a, b) => (b.road ? 1 : 0) - (a.road ? 1 : 0)); while (CSYS.length > 8) CSYS.pop(); { let n = 0; for (let k = 0; k < CSYS.length; k++) { n += CSYS[k].segs.length; if (n > 96) { CSYS.length = k; break; } } } }

  // cave spikes (stalactites/stalagmites, the renderer's caveD): in runs every spike is at most spk × the radius long; in zone 1-2 road caves at most
  // 0.22 × (tips stay ≥ 0.63 × the radius from the gallery's axis) and none at all on ramps (capsules steeper than 0.2). spikeCap(C, q) gives the cap for
  // the nearest segment q of system C (0 = no spikes); ls.js spikeDist applies it so collisions match the renderer. The renderer gets the zone 1-2
  // systems as a bit mask in the road table header (bit k = CSYS[k]).
  const gentle = C => !!(C && C.road && (C.zone <= 2 || C.rush)), isRamp = q => q[3] >= 0 && Math.abs(q[5] - q[1]) > .2 * Math.hypot(q[4] - q[0], q[6] - q[2]);
  const spikeCap = (C, q) => C && C.rush ? 0 : gentle(C) ? (isRamp(q) ? 0 : .22) : SPK;  // Riptide caves: no procedural spikes at all (their obstacles are static prims)
  const sysMask = () => { let m = 0; if (typeof CSYS !== 'undefined') for (let k = 0; k < Math.min(8, CSYS.length); k++) { if (gentle(CSYS[k])) m |= 1 << k; if (CSYS[k] && CSYS[k].rush) m |= 1 << (k + 8); } return m; };  // bits 0-7 gentle, 8-15 no spikes
  // spike tips within r of (x,y,z), for faint glints: [{x, y, z, up}] (up 1 = a stalactite's tip, 0 = a stalagmite's). Cheap for r ≤ ~20 m (a few hundred cells).
  function spikeTips(x, y, z, r) { const out = [], Cs = typeof CSYS !== 'undefined' ? CSYS : []; if (!Cs.length) return out; const h3 = (a, b, c) => hu((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0) * 2.3283064e-10;
    for (let ix = Math.floor((x - r) / 2.6); ix <= Math.floor((x + r) / 2.6); ix++) for (let iz = Math.floor((z - r) / 2.6); iz <= Math.floor((z + r) / 2.6); iz++) {
      const ccx = (ix + .5 + (h3(ix, iz, 5) - .5) * 1.1) * 2.6, ccz = (iz + .5 + (h3(ix, iz, 9) - .5) * 1.1) * 2.6; if (Math.hypot(ccx - x, ccz - z) > r) continue;
      let dc = 1e3, by = 0, br = 1, nC = null, nq = null; for (const C of Cs) { if (Math.hypot(ccx - C.x, y - C.y, ccz - C.z) > C.R + 42) continue; for (const q of C.segs) { const ex = q[4] - q[0], ey = q[5] - q[1], ez = q[6] - q[2], t = clp(((ccx - q[0]) * ex + (y - q[1]) * ey + (ccz - q[2]) * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4), 0, 1), cx = q[0] + ex * t, cy = q[1] + ey * t, cz = q[2] + ez * t;
          let e, rr; if (q[3] < 0) { const R = -q[3]; rr = -q[7]; e = (Math.hypot(ccx - cx, (y - cy) * R / rr, ccz - cz) - R) * (rr / R); } else { rr = q[3] + (q[7] - q[3]) * t; e = Math.hypot(ccx - cx, y - cy, ccz - cz) - rr; } if (e < dc) { dc = e; by = cy; br = rr; nC = C; nq = q; } } }
      const av = 1.7 * br - 9, k = spikeCap(nC, nq); if (dc > 2 || av < 3 || k === 0) continue; const hs = h3(ix, iz, 77), L = Math.min(br * (.3 + .55 * hs), av * .62, k * br), top = by + br * .85, bot = by - br * .85, sh = colR(ccx, ccz).h;
      if (hs > .4 && top + 1.6 < sh) out.push({ x: ccx, y: top - L, z: ccz, up: 1 }); if (hs < .65 && bot - 1.6 < sh) out.push({ x: ccx, y: bot + Math.min(L * .55, av * .38), z: ccz, up: 0 }); }
    return out; }
  function cen(s) { if (RM) return rushCen(s); const S = segS(s); // the racing line: through the cave galleries, down the canyon's centre, else over the road at swim height
    if (S.kind === 2) { const C = S.cave, R = C.route; if (s >= R[0][3] && s <= R[R.length - 1][3]) { let i = 0; while (i < R.length - 2 && R[i + 1][3] < s) i++; const t = clp((s - R[i][3]) / Math.max(R[i + 1][3] - R[i][3], 1e-6), 0, 1); return { x: R[i][0] + (R[i + 1][0] - R[i][0]) * t, y: R[i][1] + (R[i + 1][1] - R[i][1]) * t, z: R[i][2] + (R[i + 1][2] - R[i][2]) * t }; }
      if (s > C.sIn - 90 && s < C.sIn) { const w = W(s, 0); return { x: w[0], y: -16, z: w[1] }; } }
    if (S.kind === 1 && s > S.s0 + 20 && s < S.s1 - 20) { const w = W(s, mvC(S, s)); return { x: w[0], y: FL + 6, z: w[1] }; }
    const w = W(s, 0); return { x: w[0], y: clp(fl(w[0], w[1]) + 9, -40, -12), z: w[1] }; }

  return {
    reset(seed, opts) { RM = opts && opts.rush ? 1 : 0; RS = []; SETN = 0; SEED = (seed >>> 0) || 1; CPS = []; SG = []; ND = []; for (let k = -10; k <= 0; k++) ND.push({ x: 0, z: k * SPC, s: k * SPC }); GJ = 1; GT = 0; GP = [0, 0]; GQ = null; GD = 0; CX = CZ = 0; FL = -36; SD = 47.5; syncD(); },
    build, post,
    seg(x, z) { const q = near(x, z), S = segS(q.s); if (RM) return { beat: S.beat, biome: S.biome, tier: tierOf(q.s), zone: tierOf(q.s) + 1, s: q.s, d: q.d, dir: q.dir, i: S.i, u: q.u, Rt: rtV(vEnv(q.s)), v: vEnv(q.s) }; return { beat: S.beat, biome: S.biome, zone: S.zone, nExp: S.nExp, s: q.s, d: q.d, dir: q.dir, i: S.i, u: q.u, Rt: S.Rt }; },
    spots(ci, cj) { syncD(); const x0 = ci * CW, z0 = cj * CW, o = []; for (const S of segsZ(z0 - 700, z0 + CW + 700)) for (const it of spotsOf(S)) if (it.ax >= x0 && it.ax < x0 + CW && it.az >= z0 && it.az < z0 + CW) o.push(it); return o; },
    ahead(x, z, dist) { return cen(near(x, z).s + dist); },
    gmap(g) { g.road = table(CX, CZ); },
    clearLine, get rush() { return !!RM; }, rushSets: () => RS, ensureSets: i => ensureSets(i), vEnv, rtV, tierOf, cParam, mvAt, cfr, lineAt, setsOf, spikeCap, spikeTips, rtExp, nExp, tunR, plateauMin, topMin, height: (x, z) => colR(x, z).h, col: colR, near, segI, segS, pieces, spotsOf, baseOf, table, W, cen,
    spk: SPK, PMIN, ROOF, PT, get nodes() { return ND; }, get segs() { return SG; },
  };
})();
