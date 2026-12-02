// Hazards (Worker 3): Tide Run hazards (plan 4b, contract HAZ, overseer design review). NOT combat: nothing is ever attacked; every hazard is avoided,
// outrun or ridden. Each type has a GLOWING tell visible >= 50 m and >= 2 s ahead (sprites through fill(), a soft distance-scaled tone, a first-time hint),
// costs FISH only (cuts or scatter; murk is the one light effect, through lightMul), and a gift counter in MOD. Zone gating: zone 1 currents + sparse
// jellies; zone 2 adds urchins, geysers, murk; zone 3 adds sandfalls and the Dusk Front. Nothing within 60 m of a rest-beat road point.
// Every type is one entry of TY (mk/step/fill/near); HAZ.enabled switches a type off at build time. The Shadow Wrasse is a disabled fallback (enabled.wrasse).
var HAZ = (() => {
  const L = [], UR = [], ST = [], PV = [0, 0, 0], VIS = 150, MAXI = 40, MAXST = 6, SEEN0 = {}, T2 = Math.PI * 2, TY = {},
    TN = { ink: 'murk', rockfall: 'sandfall', front: 'dusk' }, ZMIN = { current: 1, jelly: 1, urchin: 2, geyser: 2, murk: 2, sandfall: 3, dusk: 3, wrasse: 3 },
    cl = (v, a, b) => v < a ? a : v > b ? b : v, wr = a => ((a + Math.PI) % T2 + T2) % T2 - Math.PI;
  let O = null, hs = 1, nid = 0, lm = 1, LT = 0, SB = 0, nbu = 0, nbT = 0, own = null, PUT = null, PN = 0, PM = 0;
  // seeded per site, so a hazard looks the same every time its cell streams back in (and the game's own rnd() sequence is never touched)
  const hseed = (x, z, k) => { let h = (Math.round(x * 4) * 73856093) ^ (Math.round(z * 4) * 19349663) ^ (k * 83492791); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); hs = (h ^ (h >>> 16)) | 0 || 1; },
    hr = () => { hs = (hs + 0x6D2B79F5) | 0; let t = Math.imul(hs ^ (hs >>> 15), 1 | hs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, hrr = (a, b) => a + (b - a) * hr();
  const segAt = (x, z) => { try { return typeof ROAD !== 'undefined' && ROAD && ROAD.seg ? ROAD.seg(x, z) : null; } catch (e) { return null; } },
    isRest = (x, z) => { const s = segAt(x, z); return !!(s && s.beat && String(s.beat).slice(0, 4) === 'rest'); },
    restNear = (x, z, r) => { if (isRest(x, z)) return true; for (let k = 0; k < 8; k++) { const a = k / 8 * T2; if (isRest(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true; } return false; },
    vExp = n => (typeof swim === 'function' ? swim().base : 15) + .25 * Math.min(n, 40), rtOf = v => (6 + 14 * cl((v - 13) / 14, 0, 1)) * (v > 25 ? 1.2 : 1),
    gnd = (x, z, cave) => cave ? gy(x, z) : topY(x, z), mod = (k, d) => typeof MOD !== 'undefined' && MOD && MOD[k] != null ? MOD[k] : d,
    seen = () => { const R = typeof META !== 'undefined' && META && META.run; return R ? R.hzSeen || (R.hzSeen = {}) : SEEN0; },
    first = (t, msg) => { const S = seen(); if (S[t]) return true; if (hint(msg, 5.5) === false) return false; S[t] = 1; if (S !== SEEN0 && typeof metaSave === 'function') metaSave(); return true; },  // seen only once the hint was really shown (hint() may be rate-limited)
    cue = (d, f0, f1, dur, v, ty) => { if (d < VIS) tone(f0, f1, dur, v * cl(1.15 - d / VIS, .2, 1), ty); },  // soft positional cue: quieter far away
    log = (ev, h, x) => { if (O.dbg) O.dbg.push({ ev, ty: h ? h.t : '', id: h ? h.id : -1, t: G.t, d: h ? h.d : 0, x }); },
    ev = h => { log('ok', h); if (typeof RUNMETA !== 'undefined' && RUNMETA && RUNMETA.onEvent) RUNMETA.onEvent('haz', h.ot); },
    put = (x, y, z, s, dx, dy, dz, k) => { if (PN < PM) { PUT(x, y, z, s, dx, dy, dz, k); PN++; } };
  // an encounter: entering a hazard's zone snapshots the cut count; leaving it unharmed (and having really passed it: h.ok) reports RUNMETA 'haz'
  function enc(h, inside) { if (inside) { if (!h.in) { h.in = 1; h.c0 = G.cuts; h.lost = 0; h.ok = 0; h.rt = 0; } } else if (h.in) { h.in = 0; if (G.cuts === h.c0 && !h.lost && h.ok) ev(h); } }
  // scatter the last k tail fish as loose, re-catchable fish (keys among them swim home, as in cut())
  function scatter(k, vy, bx, bz) { k = Math.min(k, G.n); if (k <= 0) return 0; const i0 = G.n - k; loseKeys(i0); for (let i = i0; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], (bx || 0) + (Math.random() - .5) * 3, vy + Math.random() * 2, (bz || 0) + (Math.random() - .5) * 3, 0); TT[i] = 0; } G.n = i0; return k; }

  // ------------------------------------------------------------------ jelly bloom: drifting jelly walls across the road; thread the gaps
  // A wall = columns of stacked jellies across the road, spaced 2·Rt + 4 (Sailfin envelope at the zone's design tail), sliding sideways and back.
  // The jellies are ordinary JEL entries (harmful in runs through hardDist's jelly term), tagged hz so free jellies are never touched.
  const jins = (h, j) => { if (JEL[j.ji] === j) return; const i = JEL.indexOf(j); if (i >= 0) { j.ji = i; return; }
      if (JEL.length < MAXJ) { j.ji = JEL.length; JEL.push(j); return; } let b = -1, bd = 220 * 220;  // full: take the slot of the farthest free jelly over 220 m away
      for (let k = 0; k < JEL.length; k++) { const q = JEL[k]; if (q.hz) continue; const d = (q.x - G.x) * (q.x - G.x) + (q.z - G.z) * (q.z - G.z); if (d > bd) { bd = d; b = k; } } if (b >= 0) { JEL[b] = j; j.ji = b; } else j.ji = -1; },
    jrem = j => { const i = JEL[j.ji] === j ? j.ji : JEL.indexOf(j); if (i < 0) return; const q = JEL.pop(); if (i < JEL.length) { JEL[i] = q; if (q.hz) q.ji = i; } };
  TY.jelly = {
    mk(h, s) { const vS = 17 + .25 * Math.min(h.nE, 40), Rt = rtOf(vS), z1 = h.zone <= 1, S = s.gap ? s.gap + 3 : 2 * Rt + (z1 ? 10 : 4), nc = z1 ? 3 : h.zone >= 4 ? 5 : 4, nr = h.zone >= 3 ? 3 : 2;
      h.S = S; h.nc = nc; h.A = S * .5; h.om = T2 / hrr(16, 22); h.p0 = hr() * T2; h.ux = h.dz; h.uz = -h.dx; const ext = (nc - 1) / 2 * S + h.A + 2; h.ext = ext; h.R = ext + 4;
      let gm = -1e9; for (let k = 0; k <= 8; k++) { const u = (k / 8 - .5) * 2 * ext; gm = Math.max(gm, gnd(h.x + h.ux * u, h.z + h.uz * u, h.cave)); }
      const yc = Math.max(gm + 10, Math.min(s.y != null ? s.y : gm + 12, -16)); h.J = [];
      for (let c = 0; c < nc; c++) for (let r = 0; r < nr; r++) h.J.push({ cx: h.x, cy: yc + (r - (nr - 1) / 2) * 5.5, cz: h.z, fy: 1, R: .5, ph: hr() * T2, w: hrr(.3, .6), h: 0, x: h.x, y: yc, z: h.z, r: 1.5, hz: 1, col: c, ji: -1 });
      h.sg = 0; h.rt2 = 0; this.pos(h, G.t); },
    pos(h, t) { const off = h.A * Math.sin(h.om * t + h.p0); for (let i = 0; i < h.J.length; i++) { const j = h.J[i], u = (j.col - (h.nc - 1) / 2) * h.S + off; j.cx = h.x + h.ux * u; j.cz = h.z + h.uz * u; } },
    step(h, t, dt) { this.pos(h, t); h.rt2 -= dt; if (h.rt2 <= 0) { h.rt2 = .5; for (let i = 0; i < h.J.length; i++) jins(h, h.J[i]); }  // freeJellies() may have rebuilt JEL
      const px = G.x - h.x, pz = G.z - h.z, a = px * h.dx + pz * h.dz, u = px * h.ux + pz * h.uz, inz = Math.abs(a) < 30 && Math.abs(u) < h.ext + 10, sg = a < 0 ? -1 : 1;
      if (inz && h.in && h.sg && sg !== h.sg) h.ok = 1; h.sg = sg; enc(h, inz); },
    fill(h, t) { for (let c = 0; c < h.nc; c++) { const j = h.J[c * (h.J.length / h.nc) + (h.J.length / h.nc) - 1]; put(j.x, j.y + 2.2, j.z, 1 + .25 * Math.sin(t * 3 + c), 0, 1, 0, 13); } },  // a violet beacon on each column
    kill(h) { for (let i = 0; i < h.J.length; i++) jrem(h.J[i]); },
    hint: 'Jelly bloom: drifting jellies sting your tail. Thread the wide gaps between them.', cue: [520, 700, .6, .05, 'sine'] };

  // ------------------------------------------------------------------ rip current: a capsule band of moving water. WITH it: free speed. ACROSS it: you drift
  const cw = (h, x, y, z) => { const px = x - h.x, pz = z - h.z, u = px * h.ax + pz * h.az; if (u > h.hl || u < -h.hl) return 0; const vx = px - h.ax * u, vz = pz - h.az * u, dy = (y - h.y) / .7, r = Math.sqrt(vx * vx + vz * vz + dy * dy) / h.rad;
    if (r >= 1) return 0; return Math.min(1, (h.hl - Math.abs(u)) / 15) * (r < .55 ? 1 : (1 - r) / .45); };
  TY.current = {
    mk(h, s) { const along = s.across ? 0 : s.along ? 1 : hr() < .5, th = s.ang != null ? s.ang : along ? hrr(-.3, .3) : (hr() < .5 ? -1 : 1) * hrr(1.2, 1.9), c = Math.cos(th), sn = Math.sin(th);
      h.ax = h.dx * c - h.dz * sn; h.az = h.dx * sn + h.dz * c; h.fs = along ? 1 : hr() < .5 ? 1 : -1; h.hl = (s.len || hrr(140, 200)) / 2; h.rad = s.r || s.rad || hrr(9, 13); h.U = s.u || 7 + Math.min(h.zone, 5);
      const g = gnd(h.x, h.z, h.cave); h.y = Math.max(g + h.rad * .7 + 2, Math.min(s.y != null ? s.y : g + 11, -11)); h.R = h.hl + h.rad;
      h.sd = new Float32Array(28 * 3); for (let k = 0; k < 28 * 3; k++) h.sd[k] = hr(); },
    step(h, t, dt) { if (h.d > 2) { enc(h, false); return; } const w = cw(h, G.x, G.y, G.z); if (w <= 0) { enc(h, false); return; } enc(h, true);
      const fx = h.ax * h.fs, fz = h.az * h.fs, al = Math.sin(G.yaw) * fx + Math.cos(G.yaw) * fz, k = h.U * w * (al > .5 ? mod('currentRide', 1) : 1);  // current rider multiplies the along-flow boost only
      PV[0] += fx * k; PV[2] += fz * k; if (al > .5 && w > .3) { h.rt += dt; if (h.rt > 1.5) h.ok = 1; } },
    fill(h, t) { const fx = h.ax * h.fs, fz = h.az * h.fs, px = -h.az, pz = h.ax, L2 = 2 * h.hl, n = h.d < 60 ? 28 : 16;
      for (let k = 0; k < n; k++) { const o = k * 3, u = ((((h.sd[o] + h.fs * t * h.U / L2) % 1) + 1) % 1 - .5) * L2, a = h.sd[o + 1] * T2, r = Math.sqrt(h.sd[o + 2]) * h.rad * .85;
        put(h.x + h.ax * u + px * Math.cos(a) * r, h.y + Math.sin(a) * r * .7, h.z + h.az * u + pz * Math.cos(a) * r, 2.2, fx * h.U, 0, fz * h.U, 14); } },
    near: () => false,  // currents are a lane to ride, not something the idle assist avoids
    hint: 'A rip current: swim WITH the glowing streaks for free speed. Crossing it drags you sideways.', cue: [300, 380, .9, .04, 'sine'] };

  // ------------------------------------------------------------------ murk: glowing-rimmed clouds; inside, light drains ×2 but the fish there glow brighter
  const mw = (h, x, y, z, e) => { let w = 0; const S = h.S; for (let i = 0; i < S.length; i += 4) { const r = S[i + 3], dx = x - S[i]; if (dx > r || dx < -r) continue; const dz = z - S[i + 2]; if (dz > r || dz < -r) continue;
    const d = Math.sqrt(dx * dx + (y - S[i + 1]) * (y - S[i + 1]) + dz * dz); if (d < r) w = Math.max(w, Math.min(1, (r - d) / (r * e))); } return w; };
  TY.murk = {
    mk(h, s) { const n = h.zone >= 3 ? 5 : 4, sc = s.r ? s.r / 10 : 1; h.S = new Float32Array(n * 4); let rm = 0;
      for (let i = 0; i < n; i++) { const a = hr() * T2, rd = i ? hrr(6, 14) : 0, x = h.x + Math.cos(a) * rd, z = h.z + Math.sin(a) * rd, r = hrr(7, 11) * sc, g = gnd(x, z, h.cave);
        h.S.set([x, Math.max(g + r * .5 + 2, Math.min((s.y != null ? s.y : g + 10) + hrr(-3, 3), -11)), z, r], i * 4); rm = Math.max(rm, rd + r); } h.R = rm; },
    step(h, t, dt) { if (h.d > 0) { enc(h, h.d < 10); if (h.in) h.ok = 1; return; } const w = mw(h, G.x, G.y, G.z, .4); if (w > MW) MW = w; enc(h, true); h.ok = 1; },
    fill(h, t) { const S = h.S; for (let i = 0; i < S.length; i += 4) put(S[i], S[i + 1], S[i + 2], S[i + 3], 0, 1, 0, 11);  // kind 11: violet glowing rim, size = sphere radius
      for (let i = 0; i < S.length; i += 4) for (let k = 0; k < 3; k++) { const a = t * .25 + k * 2.1 + i, b = Math.sin(t * .17 + k * 1.3 + i) * 1.2, r = S[i + 3]; put(S[i] + Math.cos(a) * Math.cos(b) * r, S[i + 1] + Math.sin(b) * r, S[i + 2] + Math.sin(a) * Math.cos(b) * r, .6, 0, 0, 0, 13); } },
    hint: 'Murk: inside it your light drains twice as fast, but the fish there glow brighter. Dip in, or swim round.', cue: [240, 200, 1.1, .045, 'sine'] };
  let MW = 0;

  // ------------------------------------------------------------------ urchin beds: violet-glinting spine fields on the seabed (or a cave floor); skim over
  // dist() is their hard surface (like spikeDist), so head hits and tail touches cut through ls.js, and close passes graze (+1 fish).
  TY.urchin = {
    mk(h, s) { const a = s.a || hrr(14, 22), b = s.b || hrr(8, 13), S = new Float32Array(96 * 5); let n = 0, yt = -1e9;
      for (let lu = -a; lu <= a && n < 96; lu += 2.6) for (let la = -b; la <= b && n < 96; la += 2.6) { const u = lu + hrr(-.9, .9), v = la + hrr(-.9, .9); if ((u / a) * (u / a) + (v / b) * (v / b) > 1 || hr() > .8) continue;
        const x = h.x + h.dz * u + h.dx * v, z = h.z - h.dx * u + h.dz * v, yb = gnd(x, z, h.cave) - .3, L2 = hrr(1.6, 3.2); S.set([x, z, yb, L2, hrr(.35, .6)], n * 5); n++; yt = Math.max(yt, yb + L2); }
      h.S = S; h.ns = n; h.a = a; h.b = b; h.yt = yt; h.ex = Math.max(a, b) + 4; h.R = Math.max(a, b); h.y = yt; },
    step(h, t, dt) { if (h.d > 8) { enc(h, false); return; } const px = G.x - h.x, pz = G.z - h.z, u = px * h.dz - pz * h.dx, v = px * h.dx + pz * h.dz, e = (u / h.a) * (u / h.a) + (v / h.b) * (v / h.b);
      enc(h, e < 1.6 && G.y < h.yt + 15); if (h.in && e < 1) h.ok = 1; },
    fill(h, t) { const n = h.ns, m = Math.min(n, h.d < 60 ? 16 : 8), f = Math.floor(t * 2.5); for (let k = 0; k < m; k++) { const i = ((k * 7 + f * 3) % n) * 5; put(h.S[i], h.S[i + 2] + h.S[i + 3] + .2, h.S[i + 1], .45 + .25 * Math.sin(t * 6 + k), 0, 1, 0, 13); } },
    hint: 'Urchin beds glint violet on the seabed. Skim over them: a close graze still earns a fish.', cue: [880, 1320, .25, .035, 'triangle'] };
  function dist(x, y, z) { let d = 99; if (mod('urchinProof', 0)) return d;
    for (let k = 0; k < UR.length; k++) { const h = UR[k]; if (x - h.x > h.ex || h.x - x > h.ex || z - h.z > h.ex || h.z - z > h.ex || y > h.yt + 4) continue; const S = h.S;
      for (let i = 0, n = h.ns * 5; i < n; i += 5) { const dx = x - S[i]; if (dx > 4 || dx < -4) continue; const dz = z - S[i + 1]; if (dz > 4 || dz < -4) continue;
        const yb = S[i + 2], Ls = S[i + 3], tt = cl((y - yb) / Ls, 0, 1), e = Math.max(Math.sqrt(dx * dx + dz * dz) - S[i + 4] * (1 - tt) - .05, yb - .5 - y, y - yb - Ls) * .6; if (e < d) { d = e; O.id = h.id; } } }
    return d; }

  // ------------------------------------------------------------------ vent geysers: bubble columns that surge every 4-6 s after a 2 s amber build-up.
  // A surge LIFTS you smoothly (~1 s) and 30% of the tail floats up the column as loose fish you can catch again at the top; geyser surfer: no scatter + a boost.
  TY.geyser = {
    mk(h, s) { h.r = s.r || hrr(3.5, 5); h.y0 = gnd(h.x, h.z, h.cave); h.top = Math.max(h.y0 + 10, s.top || Math.min(-8, h.y0 + 34)); h.y = h.y0; h.P = hrr(4, 6); h.off = hr() * h.P; h.R = h.r + 2; h.pk = -1; h.bk = -1; },
    ph(h, t) { const c = (t + h.off) / h.P, ci = Math.floor(c), tc = (c - ci) * h.P; return tc < 1 ? 2 + tc : tc >= h.P - 2 ? (tc - (h.P - 2)) / 2 : -1; },  // 0..1 build-up, 2..3 surge, -1 calm
    step(h, t, dt) { if (h.d > VIS) return; const p = this.ph(h, t), ci = Math.floor((t + h.off) / h.P), hd = Math.hypot(G.x - h.x, G.z - h.z), inC = hd < h.r + .8 && G.y > h.y0 - 1 && G.y < h.top + 3;
      if (p >= 0 && p < 1 && h.bk !== ci) { h.bk = ci; cue(h.d, 70, 110, 1.9, .07, 'sawtooth'); }  // the rumble of the build-up
      if (p >= 2 && inC && h.pk !== ci) { h.pk = ci; LT = 1; log('hit', h, p);
        if (mod('geyserSurf', 0)) { SB = 1; pop('GEYSER SURF', '#9ff', 1); tone(500, 1100, .5, .12, 'sine'); }
        else { const k = scatter(Math.ceil(G.n * .3), 7); if (k) { h.lost = 1; pop('⇡ GEYSER  ' + k + ' fish float up: catch them!', '#bdf', 1); } tone(140, 420, .8, .12, 'triangle'); } }
      if (hd < 30 && p !== -1) for (let i = 0; i < nL; i++) { const o = i * 8; if (LF[o + 7] !== 0 || Math.hypot(LF[o] - h.x, LF[o + 2] - h.z) > h.r + 1.5 || LF[o + 1] > h.top + 2) continue; LF[o + 4] += 16 * dt; LF[o + 6] -= dt * .5; }  // loose fish drift up the column and live longer there
      enc(h, hd < h.r + 12 && G.y < h.top + 6); if (h.in && hd < h.r + 1) h.ok = 1; },
    fill(h, t) { const p = this.ph(h, t), H = h.top - h.y0, sv = p >= 2 ? 16 : 4, n = p >= 2 ? 18 : h.d < 60 ? 12 : 8;
      for (let k = 0; k < n; k++) { const f = ((k * .618 + t * sv / H) % 1), a = k * 2.4 + t * .7, r = h.r * (.25 + .6 * ((k * .37) % 1)); put(h.x + Math.cos(a) * r, h.y0 + f * H, h.z + Math.sin(a) * r, .35 + .25 * ((k * .53) % 1), 0, sv, 0, 10); }
      if (p >= 0 && p < 1) { put(h.x, h.y0 + 1, h.z, 2 + 3 * p, 0, 1, 0, 12); for (let k = 0; k < 6; k++) { const a = k / 6 * T2 + t; put(h.x + Math.cos(a) * h.r, h.y0 + .8, h.z + Math.sin(a) * h.r, .8 + p, 0, 1, 0, 12); } } },
    hint: 'Vent geyser: when its base glows amber it is about to surge. It lifts you, and loose fish float up with you.', cue: [90, 130, 1, .05, 'sine'] };

  // ------------------------------------------------------------------ core
  function mk(s, ty, key) { const sg = segAt(s.x, s.z), zone = s.zone || (sg && sg.zone) || (typeof RUN !== 'undefined' && RUN && RUN.zone) || 1;
    if (zone < (ZMIN[ty] || 1)) return null; let dx = s.dx != null ? s.dx : s.nx != null ? s.nx : sg && sg.dir ? sg.dir[0] : 0, dz = s.dz != null ? s.dz : s.nz != null ? s.nz : sg && sg.dir ? sg.dir[1] : 1; const dl = Math.hypot(dx, dz) || 1;
    const h = { t: ty, ot: s.type, key, id: nid = (nid + 1) % 900, x: s.x, y: s.y != null ? s.y : -20, z: s.z, zone, nE: s.nExp || (sg && sg.nExp) || 4 + 8 * zone, dx: dx / dl, dz: dz / dl, R: 10, d: 1e9, in: 0, ok: 0, c0: 0, lost: 0, rt: 0, seenT: -1, seenD: 0, told: 0 };
    h.cave = s.cave || (s.y != null && s.y < topY(s.x, s.z) - 4); hseed(s.x, s.z, ty.length * 31 + ty.charCodeAt(0)); TY[ty].mk(h, s);
    if (restNear(h.x, h.z, Math.min(h.R, 40) + 60)) { if (TY[ty].kill) TY[ty].kill(h); return null; } return h; }
  function kill(h) { if (TY[h.t].kill) TY[h.t].kill(h); }
  function build(sites) { for (let i = 0; i < L.length; i++) L[i].mk = TY[L[i].t].busy && TY[L[i].t].busy(L[i]) ? 1 : 0;  // a wrasse mid-encounter survives a rebuild
    if (sites) for (const s of sites) { if (!s || !s.type) continue; const ty = s.type === 'nipper' ? (O.enabled.dusk ? 'dusk' : 'wrasse') : TN[s.type] || s.type; if (!TY[ty] || (O.enabled[ty] != null && !O.enabled[ty])) continue; const key = ty + ':' + Math.round(s.x) + ':' + Math.round(s.z);
      let h = null; for (let i = 0; i < L.length; i++) if (L[i].key === key) { h = L[i]; break; } if (h) { h.mk = 1; continue; } if (L.length >= MAXI) continue; h = mk(s, ty, key); if (h) { h.mk = 1; L.push(h); } }
    for (let i = L.length - 1; i >= 0; i--) if (!L[i].mk) { kill(L[i]); L.splice(i, 1); }
    UR.length = 0; for (let i = 0; i < L.length; i++) { const h = L[i]; if (h.t === 'urchin') UR.push(h); if (h.J) for (const j of h.J) jins(h, j); if (TY[h.t].rebuilt) TY[h.t].rebuilt(h); } }
  function reset() { for (let i = 0; i < L.length; i++) kill(L[i]); FR = null; DK = 0; BAND.on = 0; L.length = 0; UR.length = 0; ST.length = 0; PV[0] = PV[1] = PV[2] = 0; lm = 1; LT = 0; SB = 0; nbu = 0; nbT = 0; MW = 0;
    if (own) { const m = MNT[4]; m.on = 0; m.wr = 0; own = null; } }
  function step(dt) { const t = G.t; PV[0] = PV[1] = PV[2] = 0; MW = 0;
    if (nbu > 0 && (nbT -= dt) <= 0) { nbu--; nbT = 25; }  // nipBlock charges recharge one per 25 s, like the Shellback's shell
    for (let i = 0; i < L.length; i++) { const h = L[i], T = TY[h.t]; if (!T.track) h.d = Math.hypot(G.x - h.x, G.z - h.z) - h.R;
      if (h.d < 100 && T.hint) { if (!h.told) { h.told = 1; cue(h.d, ...T.cue); } if (!h.hn && (h.ht = (h.ht || 0) - dt) <= 0) { h.ht = .5; h.hn = first(h.t, T.hint); } }  // first sight: a soft tone each time; the hint once per player, retried while near
      T.step(h, t, dt); }
    if (LT > 0) { PV[1] += 13 * Math.sin(Math.PI * cl(1 - LT, 0, 1)); LT -= dt; }  // geyser lift: a smooth rise of ~8 m over 1 s
    if (SB > .01) { PV[0] += Math.sin(G.yaw) * 12 * SB; PV[2] += Math.cos(G.yaw) * 12 * SB; SB *= Math.exp(-dt * 1.2); }
    lm = 1 + Math.max(MW * (mod('inkSight', 0) ? 0 : 1), DK * (mod('nipBlock', 0) ? 0 : 1)) * cl((((typeof RUN !== 'undefined' && RUN) ? RUN.light : 99) - 3) / 5, 0, 1);  // ×2 deep in murk; never the thing that ends a run (fades out under 8 s)
    if (O.stolen) O.stolen(dt); }
  function fill(p, max) { PUT = p; PN = 0; PM = Math.min(max | 0, 320); const t = G.t;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < L.length && PN < PM; i++) { const h = L[i]; if (pass ? h.d < 60 || h.d > VIS : h.d >= 60) continue; const n0 = PN; TY[h.t].fill(h, t);
      if (PN > n0 && h.seenT < 0) { h.seenT = t; h.seenD = h.d; log('tell', h); } }
    for (let i = 0; i < ST.length && PN < PM; i++) { const s = ST[i]; put(s.x, s.y, s.z, .38, s.vx, s.vy, s.vz, 3); }  // stolen fish: drawn as loose fish (kind 3)
    return PN; }
  function near(x, z, r) { for (let i = 0; i < L.length; i++) { const h = L[i], T = TY[h.t]; if (T.near) { if (T.near(h, x, z, r)) return true; continue; } if (Math.hypot(h.x - x, h.z - z) < r + h.R) return true; } return false; }
  function murkBoost(x, y, z) { let w = 0; for (let i = 0; i < L.length; i++) { const h = L[i]; if (h.t !== 'murk' || Math.abs(h.x - x) > h.R || Math.abs(h.z - z) > h.R) continue; w = Math.max(w, mw(h, x, y, z, .5)); } return w; }
  O = { reset, build, step, push: () => PV, dist, lightMul: () => lm, fill, near, murkBoost, enabled: { dusk: 1, sandfall: 1, wrasse: 0, shelf: 0 }, id: 0, dbg: null, L, ST, TY, stolen: null };

  // ================================================================== settled replacements (overseer): Shadow Wrasse (disabled fallback), sandfalls, Dusk Front.
  // Each block is self-contained; HAZ.enabled.<type> = 0 (or deleting its block) turns it off cleanly. Coral shelf slides were dropped (prims are baked).

  // ------------------------------------------------------------------ Shadow Wrasse (zone 3+): a curious, glinting fish-thief, not an enemy and never attackable.
  // It drifts alongside the tail and, after a 2 s amber glint (the tell), sneaks the LAST fish: at most 3 per encounter. A stolen fish swims slowly
  // away and can be caught back for 10 s. It leaves after 20 s, on a cash-in, when you pass through an arch or a cave, outswim it, or enter a rest beat.
  // Geometry: the MNT[4] manta slot with m.wr = 1 (dim-silver wrasse skin; suggested scale m.sc). nipBlock: a charge repels one sneak (25 s recharge).
  const archPass = () => { for (let i = 0; i < PRM.length; i++) { const p = PRM[i]; if (p.k !== 4 || Math.abs(p.x - G.x) > 30 || Math.abs(p.z - G.z) > 30) continue; const lx0 = G.x - p.x, lz0 = G.z - p.z, lx = lx0 * p.c - lz0 * p.s, lz = lx0 * p.s + lz0 * p.c;
    if (Math.abs(lz) < p.b1 + 2 && Math.hypot(lx, G.y - p.y) < p.b0 - p.b1) return true; } return false; };
  TY.wrasse = {
    track: 1, busy: h => h.st >= 1 && h.st <= 3,
    mk(h, s) { const g = gnd(h.x, h.z, h.cave); h.y = Math.max(g + 5, Math.min(s.y != null ? s.y : g + 10, -10)); h.px = h.x; h.py = h.y; h.pz = h.z; h.hd = 0; h.bk = 0; h.a = hr() * T2; h.st = 0; h.R = 8; h.got = 0; h.age = 0; h.cd = 0; h.sk = 0; h.lt = 0; h.side = 1; },
    kill(h) { if (own === h) { const m = MNT[4]; m.on = 0; m.wr = 0; own = null; } },
    mv(h, tx, ty, tz, sp, dt, b) { const dh = wr(Math.atan2(tx - h.px, tz - h.pz) - h.hd), dd = Math.hypot(tx - h.px, tz - h.pz), v = Math.min(sp, Math.max(2, (b || 0) * Math.max(0, Math.cos(dh)) + dd * 1.5)); h.hd += cl(dh, -2.2 * dt, 2.2 * dt);  // b: the speed it keeps pace with
     
      h.bk += (cl(-dh * 1.5, -.5, .5) - h.bk) * Math.min(1, dt * 3); h.px += Math.sin(h.hd) * v * dt; h.pz += Math.cos(h.hd) * v * dt; h.py += cl(ty - h.py, -6 * dt, 6 * dt);
      h.py = Math.min(-6, Math.max(h.py, topY(h.px, h.pz) + 2.5)); const ex = h.px - G.x, ey = h.py - G.y, ez = h.pz - G.z, e = Math.hypot(ex, ey, ez); if (e < 3.5 && e > 1e-3) { const k = (3.5 - e) / e; h.px += ex * k; h.py += ey * k; h.pz += ez * k; } },  // never touches the swimmer
    step(h, t, dt) { const vr = Math.min(10, .92 * vExp(h.nE)), d = Math.hypot(G.x - h.px, G.z - h.pz); h.d = d - 2; const m = MNT[4];
      if (h.st === 4) return;
      if (h.st === 0) { if (d > 250) { if (own === h) this.kill(h); return; } if (!own && d < 200) own = h; h.a += dt * .45; this.mv(h, h.x + Math.cos(h.a) * 7, h.y + Math.sin(h.a * .7), h.z + Math.sin(h.a) * 7, 4, dt);
        if (own === h && d < 70 && G.n >= 2 && !isRest(G.x, G.z)) { h.st = 1; h.age = 0; h.c0 = G.cash; h.cd = 1.5; h.side = ((h.px - G.x) * Math.cos(G.yaw) - (h.pz - G.z) * Math.sin(G.yaw)) < 0 ? -1 : 1; h.cz0 = G.cuts;
          h.hn = first('wrasse', 'A Shadow Wrasse is eyeing your tail. It sneaks the last fish: catch them back, outswim it, cash in, or slip through an arch or cave.'); cue(d, 660, 990, .5, .06, 'sine'); pop('SHADOW WRASSE', '#cfd8e8', 1); log('wake', h); } }
      else if (h.st === 3) { h.lt += dt; const ax = h.px - G.x, az = h.pz - G.z, l = Math.hypot(ax, az) || 1; this.mv(h, h.px + ax / l * 50, h.py + 2, h.pz + az / l * 50, vr * 1.1, dt); if (h.lt > 6 || d > 170) { h.st = 4; this.kill(h); } }
      else { h.age += dt; h.cd -= dt; const n = G.n, lo = (n - 1) * 3, fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
        const why = h.age > 20 ? 'time' : G.cash !== h.c0 ? 'cash' : topY(G.x, G.z) > G.y + 3 ? 'cave' : archPass() ? 'arch' : d > 110 ? 'outrun' : h.got >= 3 ? 'full' : isRest(G.x, G.z) ? 'rest' : '';
        if (why) { h.st = 3; h.lt = 0; log('leave', h, why); if (!h.got) ev(h); pop(h.got ? 'The wrasse swims off' : 'The wrasse gives up', '#cfd8e8'); }
        else if (h.st === 1) { const tx = n ? TF[lo] + fz * 4 * h.side : G.x - fx * 8 + fz * 5 * h.side, ty = (n ? TF[lo + 1] : G.y) + 1, tz = n ? TF[lo + 2] - fx * 4 * h.side : G.z - fz * 8 - fx * 5 * h.side; this.mv(h, tx, ty, tz, vr, dt, G.v);
          if (n && h.cd <= 0 && Math.hypot(tx - h.px, ty - h.py, tz - h.pz) < 10) { h.st = 2; h.sk = 0; cue(d, 900, 600, .35, .05, 'triangle'); log('sneak', h); } }
        else { h.sk += dt; if (!n) { h.st = 1; return; } this.mv(h, TF[lo], TF[lo + 1], TF[lo + 2], vr, dt, G.v);
          if (h.sk >= 2 && Math.hypot(TF[lo] - h.px, TF[lo + 1] - h.py, TF[lo + 2] - h.pz) < 2.4) { h.st = 1; h.cd = 3;
            if (mod('nipBlock', 0) - nbu > 0) { if (!nbu) nbT = 25; nbu++; pop('REPELLED', '#8ff', 1); tone(520, 260, .4, .12, 'triangle'); log('block', h); }
            else { const x = TF[lo], y = TF[lo + 1], z = TF[lo + 2]; loseKeys(n - 1); TT[n - 1] = 0; G.n = n - 1; h.got++; h.lost = 1; if (ST.length >= MAXST) ST.shift();
              ST.push({ x, y, z, vx: Math.sin(h.hd) * 2.5, vy: .4, vz: Math.cos(h.hd) * 2.5, age: 0 }); pop('A WRASSE SNEAKED A FISH: catch it back!', '#cfd8e8', 1); tone(1200, 700, .25, .07, 'triangle'); log('hit', h, h.sk); } }
          else if (h.sk > 6) { h.st = 1; h.cd = 2; } } }
      if (own === h && h.st < 4) { m.on = 1; m.wr = 1; m.sc = .55; m.x = h.px; m.y = h.py; m.z = h.pz; m.h = h.hd; m.bk = h.bk; m.o = m.o || [0, 0, 0]; m.lag = 1; } },
    fill(h, t) { if (own !== h || h.st === 4) return; if (h.st === 2) put(h.px, h.py + .5, h.pz, 1.2 + .5 * Math.sin(t * 10), 0, 1, 0, 12); else put(h.px, h.py + .6, h.pz, .7 + .2 * Math.sin(t * 4), 0, 1, 0, 13); },
    near: (h, x, z, r) => own === h && (h.st === 1 || h.st === 2) && Math.hypot(h.px - x, h.pz - z) < r + 4 };
  O.stolen = dt => { for (let i = ST.length - 1; i >= 0; i--) { const s = ST[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy *= Math.exp(-dt);
    if (s.age > 10) { ST[i] = ST[ST.length - 1]; ST.pop(); continue; }  // it swims home
    if (Math.hypot(s.x - G.x, s.y - G.y, s.z - G.z) < 3 * mod('catchR', 1) && G.n < MAXT) { const k = G.n * 3; TF[k] = s.x; TF[k + 1] = s.y; TF[k + 2] = s.z; TT[G.n] = 0; TJ[G.n] = G.t; G.n++; SFX.join(G.n); ST[i] = ST[ST.length - 1]; ST.pop(); log('back', null); } } };

  // ------------------------------------------------------------------ sandfalls (zone 3+ canyon beats): sand curtains pour from the rim, alternating sides.
  // Each pour covers 45% of the canyon floor from its wall (never the middle); the rim glows amber 2 s before; pours last 2.4 s with 1.6 s off between.
  // Inside a pour the push down eases in over 0.3 s and never takes you below topY + 3; 30% of the tail drifts out toward the open side as loose,
  // re-catchable fish (none with MOD.sandProof). Site: { type: 'sandfall', x, z (road centre), side: ±1 (first pour), width: floor width, len }.
  let LU = 0, LV = 0;
  TY.sandfall = {
    mk(h, s) { h.side = s.side < 0 ? -1 : 1; h.W = s.width || s.w || 36; h.hl = (s.len || 16) / 2; h.cov = .45; h.fl = gnd(h.x, h.z, h.cave); h.rim = Math.max(h.fl + 10, Math.min(-9, h.fl + 24)); h.y = h.fl;
      h.P = 6; h.off = hr() * 12; h.R = Math.max(h.hl, h.W / 2) + 4; h.pk = -1; h.gk = -1; h.e = 0; h.pv = 0; h.sg = 0; h.ci = 0; h.cs = h.side; h.gt = -9; },
    ph(h, t) { const c = (t + h.off) / h.P, ci = Math.floor(c), tc = (c - ci) * h.P; h.ci = ci; h.cs = h.side * (ci & 1 ? -1 : 1); return tc < 2 ? tc / 2 : tc < 4.4 ? 2 + (tc - 2) / 2.4 : -1; },  // 0..1 rim glow, 2..3 pour, -1 off (1.6 s)
    loc(h, x, z) { const px = x - h.x, pz = z - h.z; LU = px * h.dx + pz * h.dz; LV = px * h.dz - pz * h.dx; },  // u along the road, v across (+ = side +1)
    step(h, t, dt) { if (h.d > VIS) return; const p = this.ph(h, t); if (p >= 0 && p < 1 && h.gk !== h.ci) { h.gk = h.ci; h.gt = t - p * 2; cue(h.d, 80, 60, 1.6, .06, 'sawtooth'); }
      this.loc(h, G.x, G.z); const u = LU, v = LV * h.cs, inC = p >= 2 && Math.abs(u) < h.hl && v > h.W / 2 - h.cov * h.W && v < h.W / 2 + 6 && G.y > h.fl - 2;
      h.e = cl(h.e + (inC ? dt : -dt) / .3, 0, 1); { const tg = h.e > 0 ? -Math.min(10 * h.e, Math.max(0, (G.y - topY(G.x, G.z) - 3) * 6)) : 0; h.pv = tg < h.pv ? Math.max(tg, h.pv - 10 * dt / .3) : tg; PV[1] += h.pv; }  // eased in over 0.3 s; never below topY + 3
      if (inC && h.pk !== h.ci) { h.pk = h.ci; log('hit', h, t - h.gt);
        if (!mod('sandProof', 0)) { const k = scatter(Math.ceil(G.n * .3), -1, -h.cs * h.dz * 5, h.cs * h.dx * 5); if (k) { h.lost = 1; pop('SANDFALL  ' + k + ' fish scattered: catch them!', '#ffd9a0', 1); } tone(220, 90, .6, .1, 'triangle'); } }
      const inz = Math.abs(u) < h.hl + 15 && Math.abs(LV) < h.W / 2 + 8, sg = u < 0 ? -1 : 1; if (inz && h.in && h.sg && sg !== h.sg) h.ok = 1; h.sg = sg; enc(h, inz); },
    fill(h, t) { const p = this.ph(h, t), s2 = h.cs, W2 = h.W / 2;
      for (let q = 0; q < 4; q++) { const v = (q & 1 ? 1 : -1) * (W2 + 1), u = ((q >> 1) - .5) * h.hl; put(h.x + h.dx * u + h.dz * v, h.rim, h.z + h.dz * u - h.dx * v, .6, 0, 1, 0, 13); }  // rim markers, always lit
      if (p >= 0 && p < 1) for (let k = 0; k < 6; k++) { const v = s2 * (W2 + 1), u = (k / 5 - .5) * 2 * h.hl; put(h.x + h.dx * u + h.dz * v, h.rim, h.z + h.dz * u - h.dx * v, 1 + 1.5 * p + .3 * Math.sin(t * 9 + k), 0, 1, 0, 12); }
      if (p >= 2) { const H = h.rim - h.fl; for (let k = 0; k < 18; k++) { const v = s2 * (W2 - h.cov * h.W * ((k * .618) % 1)), u = (((k * .377) % 1) - .5) * 2 * h.hl, f = (k * .53 + t * 14 / H) % 1;
        put(h.x + h.dx * u + h.dz * v, h.rim - f * H, h.z + h.dz * u - h.dx * v, 2, 0, -14, 0, 14); } } },
    near(h, x, z, r) { return Math.hypot(h.x - x, h.z - z) < r + h.R && this.ph(h, G.t) !== -1; },
    hint: 'Sandfall: when the canyon rim glows amber, sand is about to pour down that side. Keep to the open side.', cue: [80, 60, 1.2, .05, 'sawtooth'] };

  // ------------------------------------------------------------------ Dusk Front (zone 3+ peak beats): a slow wall of silt and dark water rolling up the road
  // behind you at 0.75 × base speed. No creature, no hard geometry. Spawns 40 m behind along the road (beyond the chase camera, ~12 m back), so hovering or a U-turn lets it close in;
  // inside, light drains ×2 (×1 with MOD.nipBlock, the Dusk Lantern) and fish are hidden. Counter: keep swimming along the road. It freezes outside 'play'
  // and dissolves at the next rest beat: if it never caught you, "You outran the dusk" and +3 s light. Felt through HAZ.duskK() (rumble + screen-edge tint,
  // 0 at a 60 m gap, 1 at 10 m) and HAZ.duskBand() (the dark band behind you, for the minimap). Site: { type: 'dusk', x, z } on a peak beat.
  let FR = null, DK = 0; const DUSKH = 'A Dusk Front rolls up the road behind you. Inside it, light drains twice as fast and fish hide: keep swimming along the road to stay ahead.'; const BAND = { on: 0, s0: 0, s1: 0, x0: 0, z0: 0, x1: 0, z1: 0, k: 0 };
  const roadS = (h, x, z) => { const sg = segAt(x, z); if (sg && sg.s != null) { if (sg.dir) { h.fdx = sg.dir[0]; h.fdz = sg.dir[1]; } return sg.s; } return h.s0 + (x - h.x) * h.dx + (z - h.z) * h.dz; };
  TY.dusk = {
    track: 1, busy: h => h.st === 1 || h.st === 2,
    mk(h, s) { const sg = segAt(h.x, h.z); h.s0 = sg && sg.s != null ? sg.s : 0; h.st = 0; h.R = 40; h.fdx = h.dx; h.fdz = h.dz; h.sf = 0; h.vf = 0; h.caught = 0; h.age = 0; h.rk = 0; h.fa = 1; h.k = 0; h.fx = h.x; h.fz = h.z; },
    kill(h) { if (FR === h) { FR = null; DK = 0; BAND.on = 0; } },
    step(h, t, dt) { if (h.st === 3) return; const ss = roadS(h, G.x, G.z);
      if (h.st === 0) { h.d = Math.abs(ss - h.s0); const sg = segAt(G.x, G.z); if (FR || ss < h.s0 || ss > h.s0 + 80 || (sg && sg.beat && String(sg.beat).slice(0, 4) !== 'peak')) return;
        const b = typeof swim === 'function' ? swim().base : 15; h.vf = .75 * b; h.gap0 = 40; h.sf = ss - h.gap0; h.st = 1; h.age = 0; FR = h; h.d = h.gap0; h.fx = G.x - h.fdx * h.gap0; h.fz = G.z - h.fdz * h.gap0;
        h.hn = first('dusk', DUSKH);
        pop('DUSK FRONT BEHIND YOU', '#b9a6ff', 1); tone(55, 45, 2.2, .14, 'sawtooth'); log('wake', h, h.gap0); return; }
      if (G.st !== 'play') return;  // frozen under the gift card or pause
      if (h.st === 1) { h.age += dt; if (!h.hn && (h.ht = (h.ht || 0) - dt) <= 0) { h.ht = .5; h.hn = first('dusk', DUSKH); }
        if (topY(G.x, G.z) <= G.y + 3) h.sf += h.vf * dt;  // frozen while you are in a cave: chambers are built for U-turns
        const gap = ss - h.sf; h.d = Math.max(0, gap); const w = cl((4 - gap) / 8, 0, 1); if (w > .5 && !h.caught) { h.caught = 1; log('hit', h, h.age); }
        DK = w; h.fa = 1; h.k = cl((60 - gap) / 50, 0, 1); if ((h.rk -= dt) <= 0) { h.rk = 3; if (h.k > 0) tone(50, 42, 2.6, .03 + .12 * h.k, 'sawtooth'); }  // rumble: louder as it closes
        h.fx = G.x - h.fdx * gap; h.fz = G.z - h.fdz * gap;
        if (isRest(G.x, G.z) || (!segAt(G.x, G.z) && h.age > 60) || gap > 400) { h.st = 2; h.age = 0; log('leave', h, h.caught);
          if (!h.caught) { pop('You outran the dusk', '#ffe9a0', 1); if (typeof RUN !== 'undefined' && RUN) RUN.light = Math.min(RUN.lightMax || 120, RUN.light + 3); ev(h); } } }
      else { h.age += dt; h.fa = Math.max(0, 1 - h.age / 3); DK *= h.fa; h.k *= h.fa; if (h.fa <= 0) { h.st = 3; this.kill(h); return; } }  // dissolving
      BAND.on = 1; BAND.s1 = h.sf; BAND.s0 = h.sf - 150; BAND.x1 = h.fx; BAND.z1 = h.fz; BAND.x0 = h.fx - h.fdx * 150; BAND.z0 = h.fz - h.fdz * 150; BAND.k = h.fa; },
    fill(h, t) { if (h.st !== 1 && h.st !== 2) return; const ax = h.fdz, az = -h.fdx, a = h.fa;
      for (let k = 0; k < 7; k++) { const v = (k - 3) * 20; put(h.fx + ax * v, G.y + Math.sin(t * .6 + k) * 4, h.fz + az * v, 14 * a, 0, 1, 0, 11); }  // the front: a violet-rimmed silt wall
      const gap = Math.max(0, h.d); for (let k = 0; k < 14; k++) { const f = (k * .618 + t * .45) % 1, al = -gap + f * (gap + 40), v = ((k * .377) % 1 - .5) * 24;  // streaks racing past you
        put(G.x + h.fdx * al + ax * v, G.y + ((k * .71) % 1 - .5) * 10, G.z + h.fdz * al + az * v, 2.5 * a, h.fdx * (G.v + 10), 0, h.fdz * (G.v + 10), 14); } },
    near: () => false };
  O.duskK = () => FR ? FR.k || 0 : 0;
  O.duskBand = () => BAND.on && FR ? BAND : null;  // { s0, s1 (road s), x0,z0 (150 m behind) -> x1,z1 (the front), k fade }
  O.hidesFish = (x, y, z) => !!FR && FR.st === 1 && (x - FR.fx) * FR.fdx + (z - FR.fz) * FR.fdz < -2;
  return O;
})();
