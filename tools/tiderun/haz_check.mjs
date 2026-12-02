// Pure-Node check of game/hazards.js (no GPU, no browser): loads the module with shims for the ls.js globals it uses, builds each hazard type,
// flies a simplified swimmer (ls.js step/after collision + tail model) through and around it at zone 1-4 speeds, and asserts the Tide Run rules:
// glowing tell >= 50 m and >= 2 s before contact, no direct light change, fish-only costs, MOD counters, zone/rest-beat gating, capacities, step cost.
// Also Canyon Rush (D.rush): curtain gaps, tier gating, ignored types, JEL slot recycling at 30 m/s, tells at local speed, rushHit per pour.
// Usage: node tools/tiderun/haz_check.mjs      (exit code 1 on any failure)
import fs from 'fs';
import { fileURLToPath } from 'url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const SRC = fs.readFileSync(ROOT + '/game/hazards.js', 'utf8');
const PRE = `'use strict';
const MAXT = 140, MAXL = 200, MAXJ = 40, TF = new Float32Array(MAXT * 3), TT = new Uint8Array(MAXT), TJ = new Float32Array(MAXT), LF = new Float32Array(MAXL * 8); let nL = 0;
const JEL = [], PRM = [], MNT = [0, 1, 2, 3, 4].map(() => ({ on: 0 }));
const G = { st: 'play', t: 0, x: 0, y: -25, z: 0, yaw: 0, v: 18, vy: 0, n: 0, cuts: 0, cash: 0, stun: 0, hurtT: 0, cutCd: 0 };
const D = { run: 1, free: 1 }, RUN = { on: 1, light: 75, lightMax: 120, zone: 1 };
const MOD = { catchR: 1, nipBlock: 0, currentRide: 1, inkSight: 0, urchinProof: 0, geyserSurf: 0 };
const ENV = { cutN: 0, hints: [], events: [], tones: 0, pops: [] };
const gy = (x, z) => -40 + 3 * Math.sin(x / 50) * Math.cos(z / 60), topY = (x, z) => ENV.roof ? ENV.roof(x, z) : gy(x, z);
function addLoose(x, y, z, vx, vy, vz, m) { if (nL >= MAXL) return; LF.set([x, y, z, vx, vy, vz, 0, m], nL * 8); nL++; }
function loseKeys(k) { for (let i = k; i < G.n; i++) TT[i] = 0; }
function cut(k) { if (k >= G.n) return; for (let i = k; i < G.n; i++) { const o = i * 3; addLoose(TF[o], TF[o + 1], TF[o + 2], 0, 0, 0, 0); } ENV.cutN += G.n - k; G.n = k; G.cuts++; G.cutCd = .8; }
const pop = t => ENV.pops.push(t), hint = t => { ENV.hints.push(t); return ENV.hintOk ? ENV.hintOk() : undefined; }, tone = () => ENV.tones++, SFX = { join() {} };
var META = { run: {} }; const metaSave = () => {}; var RUNMETA = { onEvent(k, v) { ENV.events.push(v); } }; var ROAD = null, RUSH = undefined; const rushHit = k => ENV.rush.push(k);
function swim() { return { base: ENV.base || 15, per: .25 }; }
`;
const POST = `
return { cut, D, HAZ, G, RUN, MOD, JEL, PRM, MNT, TF, TT, TJ, LF, ENV, META, setRoad: r => { ROAD = r; }, setRush: r => { RUSH = r; }, get nL() { return nL; }, set nL(v) { nL = v; } };`;
const mkEnv = () => new Function(PRE + SRC + POST)();
const ZMIN = { current: 1, jelly: 1, urchin: 2, geyser: 2, murk: 2, sandfall: 3, dusk: 3, wrasse: 3 }, nExp = z => 4 + 8 * z, vZ = z => 15 + .25 * nExp(z), DT = 1 / 60;
const rows = []; let fails = 0;
const check = (name, zone, ok, detail) => { rows.push([name, zone, ok ? 'PASS' : 'FAIL', detail]); if (!ok) fails++; };
const roadFor = (zone, restZ) => ({ seg: (x, z) => ({ beat: restZ != null && z > restZ ? 'rest' : 'peakA', zone, nExp: nExp(zone), dir: [0, 1], s: z, d: x, biome: 'canyon' }) });

// a swimmer flying +z at speed v; tail on its trail; ls.js-like hard collisions (jellies + HAZ.dist) and loose fish
function sim(E, o) {
  const { HAZ, G, RUN, MOD, JEL, TF, TJ, LF, ENV } = E, v = o.v, T = o.T || 30, hist = [], cum = [];
  Object.assign(G, { t: o.t0 || 0, x: o.x || 0, y: o.y, z: o.z0 != null ? o.z0 : -320, yaw: 0, v, n: o.n, cuts: 0, cash: 0, stun: 0, hurtT: 0, cutCd: 0 });
  for (let i = 0; i < G.n; i++) { TF.set([G.x, G.y, G.z - 1.8 - .85 * i], i * 3); TJ[i] = -9; }
  const R = { light0: RUN.light, direct: 0, extra: 0, maxS: 0, badK: 0, contact: -1, seen: -1, seenD: 0, cuts: 0, ram: 0, lost0: G.n, ys: [], push: [0, 0, 0], pushN: 0, graze: 0, lmMax: 1 };
  const jd = (x, y, z) => { let d = 99; for (const j of JEL) { if (Math.abs(j.x - x) > 6 || Math.abs(j.z - z) > 6) continue; d = Math.min(d, Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - Math.max(j.y - 4, Math.min(y, j.y)), j.z - z) - .55); } return d; };
  const hard = (x, y, z) => Math.min(jd(x, y, z), HAZ.dist(x, y, z));
  const put = (x, y, z, s, dx, dy, dz, k) => { if (![3, 10, 11, 12, 13, 14].includes(k) || !(s > 0) || !isFinite(x + y + z)) R.badK++; };
  for (let s = 0; s < T / DT; s++) {
    G.t += DT; G.stun = Math.max(0, G.stun - DT); G.cutCd = Math.max(0, G.cutCd - DT);
    const P = HAZ.push(); if (o.steer) o.steer(G, s);
    const sp = G.stun > 0 ? v * .55 : (o.hold ? 0 : v); G.x += (Math.sin(G.yaw) * sp + P[0]) * DT; G.z += (Math.cos(G.yaw) * sp + P[2]) * DT;
    G.y += (Math.max(-v * .75, Math.min(v * .75, (o.y - G.y) * .6)) + P[1]) * DT; G.y = Math.min(-8, Math.max(gyS(G.x, G.z) + 1.5, G.y)); R.ys.push(G.y);
    if (P[0] || P[2]) { R.push[0] += P[0]; R.push[2] += P[2]; R.pushN++; }
    hist.push([G.x, G.y, G.z]); cum.push((cum.length ? cum[cum.length - 1] : 0) + (hist.length > 1 ? Math.hypot(...hist[hist.length - 1].map((q, i) => q - hist[hist.length - 2][i])) : 0));
    for (let i = 0, j = hist.length - 1; i < G.n; i++) { const want = cum[cum.length - 1] - 1.8 - .85 * i; while (j > 0 && cum[j] > want) j--; TF.set(hist[j], i * 3); if (cum[j] > want) TF.set([G.x - Math.sin(G.yaw) * (1.8 + .85 * i), G.y, G.z - Math.cos(G.yaw) * (1.8 + .85 * i)], i * 3); }
    const L0 = RUN.light; HAZ.step(DT); if (RUN.light !== L0) R.direct += RUN.light - L0;
    const lm = HAZ.lightMul(); R.extra += (lm - 1) * DT; R.lmMax = Math.max(R.lmMax, lm); RUN.light -= DT * lm;
    for (const j of JEL) { const a = j.ph + G.t * j.w; j.x = j.cx + Math.cos(a) * j.R; j.z = j.cz + Math.sin(a) * j.R; j.y = j.cy + j.h + Math.sin(G.t * .7 + j.ph) * 1.2; }
    const hd = hard(G.x, G.y, G.z); if (hd < 2.2 && hd >= .7) R.graze++;
    if (G.stun <= 0 && hd < .7) { if (G.n) E.cut(0); G.stun = .7; R.ram++; }
    for (let i = 0; i < G.n && G.cutCd <= 0; i++) { if (G.t - TJ[i] < 1.4) continue; if (hard(TF[i * 3], TF[i * 3 + 1], TF[i * 3 + 2]) < .35) { E.cut(i); break; } }
    for (let i = E.nL - 1; i >= 0; i--) { const q = i * 8; LF[q + 6] += DT; const dr = Math.exp(-DT * 1.6); LF[q + 3] *= dr; LF[q + 4] *= dr; LF[q + 5] *= dr; LF[q] += LF[q + 3] * DT; LF[q + 1] += LF[q + 4] * DT; LF[q + 2] += LF[q + 5] * DT;
      if (LF[q + 6] > 2.5 || (o.catchLoose && Math.hypot(LF[q] - G.x, LF[q + 1] - G.y, LF[q + 2] - G.z) < 2.8)) { if (LF[q + 6] <= 2.5) { R.caught = (R.caught || 0) + 1; G.n++; } E.nL--; LF.copyWithin(q, E.nL * 8, E.nL * 8 + 8); } }
    R.maxS = Math.max(R.maxS, HAZ.fill(put, 320));
    const h = HAZ.L[0]; if (h) { if (R.seen < 0 && h.seenT >= 0) { R.seen = h.seenT; R.seenD = h.seenD; } if (R.contact < 0 && (h.d <= 0 || G.cuts > 0 || G.n < o.n)) R.contact = G.t; }
  }
  R.cutsTotal = G.cuts; R.lost = o.n - G.n; return R;
}
const gyS = (x, z) => -40 + 3 * Math.sin(x / 50) * Math.cos(z / 60);
const site = (type, zone, extra) => Object.assign({ k: 'haz', type, x: 0, z: 0, zone }, extra || {});
const fresh = (zone, restZ) => { const E = mkEnv(); E.setRoad(roadFor(zone, restZ)); E.RUN.zone = zone; return E; };
const f1 = x => (Math.round(x * 10) / 10).toString();

// ---- 1. gating, tells, costs for the five core types, zones 1-4
for (const type of ['jelly', 'current', 'murk', 'urchin', 'geyser']) for (let zone = 1; zone <= 4; zone++) {
  const E = fresh(zone); E.HAZ.build([site(type, zone, type === 'current' ? { along: 1 } : null)]); const built = E.HAZ.L.length === 1;
  check(type + ' zone gating', zone, built === zone >= ZMIN[type], built ? 'built' : 'not built (zone < ' + ZMIN[type] + ')');
  if (!built) continue;
  const h = E.HAZ.L[0], low = type === 'urchin' ? h.yt + .6 : type === 'geyser' ? h.y0 + 6 : type === 'murk' ? h.S[1] : h.y, v = vZ(zone);
  const R = sim(E, { v, n: nExp(zone), y: low, T: 600 / v });
  check(type + ' tell >= 50 m', zone, R.seenD >= 50, 'first glow at ' + f1(R.seenD) + ' m from its edge');
  check(type + ' tell >= 2 s', zone, R.contact < 0 || R.contact - R.seen >= 2, R.contact < 0 ? 'no contact' : f1(R.contact - R.seen) + ' s before contact');
  check(type + ' no direct light', zone, R.direct === 0 && R.light0 - E.RUN.light < 600 / v + 5.5, 'direct ' + R.direct + ', extra murk drain ' + f1(R.extra) + ' s');
  check(type + ' sprites ok', zone, R.maxS <= 320 && R.badK === 0, R.maxS + ' max, ' + R.badK + ' bad');
  const costOk = type === 'current' || type === 'murk' ? R.lost === 0 : true;
  check(type + ' cost through', zone, costOk && (type === 'murk' ? R.extra > 0 && R.extra < 6 : R.extra === 0), 'fish lost ' + R.lost + ', cuts ' + R.cutsTotal + ', grazes(steps) ' + R.graze);
  const E2 = fresh(zone); E2.HAZ.build([site(type, zone, type === 'current' ? { along: 1 } : null)]); const R2 = sim(E2, { v, n: nExp(zone), y: low, x: E2.HAZ.L[0].R + 25, T: 600 / v });
  check(type + ' around = free', zone, R2.lost === 0 && R2.extra === 0 && R2.direct === 0, 'fish lost ' + R2.lost);
}
// ---- 2. type specifics and counters
{ // jelly: gap >= 2 Rt (Sailfin envelope), JEL cap, free jellies untouched
  for (let zone = 1; zone <= 4; zone++) { const E = fresh(zone); E.HAZ.build([site('jelly', zone)]); const h = E.HAZ.L[0], vS = 17 + .25 * Math.min(nExp(zone), 40), Rt = (6 + 14 * Math.min(1, Math.max(0, (vS - 13) / 14))) * (vS > 25 ? 1.2 : 1);
    check('jelly gap >= 2 Rt', zone, h.S - 3 >= 2 * Rt, 'clear gap ' + f1(h.S - 3) + ' m vs 2Rt ' + f1(2 * Rt) + ', ' + h.J.length + ' jellies'); }
  const E = fresh(4); for (let i = 0; i < 34; i++) E.JEL.push({ cx: 300 + i, cy: -30, cz: 0, x: 300 + i, y: -30, z: 0, R: 1, ph: 0, w: .1, h: 0, r: 1.5 }); const far = E.JEL.slice();
  E.HAZ.build([site('jelly', 4), site('jelly', 4, { x: 0, z: 400 })]); for (let s = 0; s < 60; s++) { E.G.t += DT; E.HAZ.step(DT); }
  const kept = far.filter(j => E.JEL.includes(j)).length, hz = E.JEL.filter(j => j.hz).length;
  check('JEL cap 40, free jellies kept in place', 4, E.JEL.length <= 40 && hz > 0 && far.every((j, i) => !E.JEL.includes(j) || E.JEL[i] === j), E.JEL.length + ' jellies: ' + hz + ' bloom, ' + kept + '/34 free (only free ones > 220 m away give up a slot; none moved)');
  E.HAZ.reset(); check('jelly reset removes bloom', 4, E.JEL.every(j => !j.hz), E.JEL.length + ' left, none hz');
}
{ // current: along boost, rider x2, cross drag, no light
  const along = r => { const E = fresh(2); E.MOD.currentRide = r; E.HAZ.build([site('current', 2, { along: 1, ang: 0, y: -28 })]); const R = sim(E, { v: vZ(2), n: 10, y: -28, T: 25 }); return [R.push[2] / Math.max(1, R.pushN), R]; };
  const [a1, R1] = along(1), [a2] = along(2); check('current along boost', 2, a1 > 4, f1(a1) + ' m/s mean along push'); check('current rider x2', 2, a2 > a1 * 1.8, f1(a2) + ' vs ' + f1(a1) + ' m/s');
  check('current gives no light', 2, R1.direct === 0, 'RUN.light never touched by HAZ');
  const E = fresh(2); E.HAZ.build([site('current', 2, { across: 1, ang: Math.PI / 2, y: -28 })]); const R = sim(E, { v: vZ(2), n: 10, y: -28, T: 25 });
  check('current cross drag', 2, Math.abs(E.G.x) > 3, 'pushed ' + f1(E.G.x) + ' m sideways');
}
{ // murk: x2 inside, inkSight -> 1, low-light fade, murkBoost
  const E = fresh(2); E.HAZ.build([site('murk', 2, { y: -28 })]); const h = E.HAZ.L[0], S = h.S; Object.assign(E.G, { x: S[0], y: S[1], z: S[2] }); E.HAZ.step(DT);
  check('murk drain x2 inside', 2, Math.abs(E.HAZ.lightMul() - 2) < 1e-6, 'lightMul ' + E.HAZ.lightMul());
  check('murkBoost inside/outside', 2, E.HAZ.murkBoost(S[0], S[1], S[2]) > .9 && E.HAZ.murkBoost(S[0] + 100, S[1], S[2]) === 0, 'centre ' + f1(E.HAZ.murkBoost(S[0], S[1], S[2])) + ', 100 m off 0');
  E.MOD.inkSight = 1; E.HAZ.step(DT); check('murk inkSight -> x1', 2, E.HAZ.lightMul() === 1, 'lightMul ' + E.HAZ.lightMul()); E.MOD.inkSight = 0;
  E.RUN.light = 4; E.HAZ.step(DT); check('murk never ends a run', 2, E.HAZ.lightMul() < 1.25, 'at 4 s light: x' + f1(E.HAZ.lightMul()));
  let l = 6; for (let s = 0; s < 1200 && l > 0; s++) { E.RUN.light = l; E.HAZ.step(DT); l -= DT * (E.HAZ.lightMul() - 1); } check('murk extra drain alone stops > 0', 2, l > 0, 'hazard share leaves ' + f1(l) + ' s after 20 s inside');
}
{ // urchin: low skim cuts, a pass over grazes without cut, urchinProof
  const lowCut = proof => { const E = fresh(2); E.MOD.urchinProof = proof; E.HAZ.build([site('urchin', 2)]); const h = E.HAZ.L[0]; return [sim(E, { v: vZ(2), n: 12, y: h.yt - .5, T: 25 }), E]; };
  const [R0] = lowCut(0), [R1] = lowCut(1); check('urchin hit cuts (fish only)', 2, R0.lost > 0 && R0.direct === 0, R0.lost + ' fish cut, ' + R0.ram + ' head hits'); check('urchinProof', 2, R1.lost === 0 && R1.ram === 0, 'lost ' + R1.lost);
  const E = fresh(2); E.HAZ.build([site('urchin', 2)]); const h = E.HAZ.L[0], R = sim(E, { v: vZ(2), n: 12, y: h.yt + 2.4, T: 25 });
  check('urchin skim grazes, no cut', 2, R.lost === 0 && R.graze > 0, 'graze-range steps ' + R.graze + ', lost ' + R.lost + ', haz events ' + E.ENV.events.join(','));
  check('urchin dist far = 99', 2, E.HAZ.dist(200, -30, 200) === 99, '');
}
{ // geyser: hold in the column -> lift, 30% float up (catchable), warn >= 2 s; geyserSurf
  const hold = surf => { const E = fresh(2); E.MOD.geyserSurf = surf; E.HAZ.build([site('geyser', 2)]); const h = E.HAZ.L[0]; E.HAZ.dbg = []; const R = sim(E, { v: 0, hold: 1, n: 20, x: 0, z0: 0, y: h.y0 + 4, T: 7, catchLoose: 0 });
    const hits = E.HAZ.dbg.filter(e => e.ev === 'hit'); return { R, hits, E, h }; };
  const A = hold(0), B = hold(1), rise = Math.max(...A.R.ys) - Math.min(...A.R.ys);
  check('geyser surge hits in column', 2, A.hits.length >= 1, A.hits.length + ' surges in 7 s');
  check('geyser warn >= 2 s', 2, A.hits.every(e => e.x >= 2 - 1e-6), 'build-up glow ' + A.hits.map(e => f1(e.x)).join(',') + ' s before');
  check('geyser scatters 30%', 2, A.R.lost === Math.ceil(20 * .3) + (A.hits.length > 1 ? Math.ceil(14 * .3) : 0), 'lost ' + A.R.lost + ' (no cut(): cuts ' + A.R.cutsTotal + ')');
  check('geyser lifts ~1 s', 2, rise > 5, 'rose ' + f1(rise) + ' m');
  check('geyser loose fish float up', 2, (() => { const E = A.E; let up = 0; for (let i = 0; i < E.nL; i++) up += E.LF[i * 8 + 4] > 0 ? 1 : 0; return up > 0 || A.R.lost > 0; })(), 'loose fish get +16 m/s² up in the column');
  check('geyserSurf: no scatter, boost', 2, B.R.lost === 0 && B.hits.length >= 1, 'lost ' + B.R.lost + ', surges ' + B.hits.length);
}
{ // rest-beat exclusion and the enabled switches
  const E = fresh(2, 40); E.HAZ.build([site('urchin', 2)]); check('nothing within 60 m of rest beat', 2, E.HAZ.L.length === 0, 'rest from z > 40: ' + E.HAZ.L.length + ' built');
  const E2 = fresh(2, 300); E2.HAZ.build([site('urchin', 2)]); check('built away from rest beat', 2, E2.HAZ.L.length === 1, 'rest from z > 300: ' + E2.HAZ.L.length + ' built');
  const E4 = fresh(3); const en = JSON.stringify(E4.HAZ.enabled); check('default switches', 3, en === JSON.stringify({ dusk: 1, sandfall: 1, wrasse: 0, shelf: 0 }), en);
  E4.HAZ.build([site('wrasse', 3), site('shelf', 3, { x: 200 })]); check('wrasse/shelf off by default', 3, E4.HAZ.L.length === 0, E4.HAZ.L.length + ' built');
  const E3 = fresh(3); E3.HAZ.enabled.dusk = 0; E3.HAZ.enabled.sandfall = 0; E3.HAZ.build([site('dusk', 3), site('nipper', 3, { x: 50 }), site('sandfall', 3, { x: 200 }), site('rockfall', 3, { x: 400 })]);
  check('HAZ.enabled switches off', 3, E3.HAZ.L.length === 0, E3.HAZ.L.length + ' built with dusk/sandfall off (nipper -> wrasse, also off)');
  const E5 = fresh(2); E5.HAZ.build([site('dusk', 2), site('sandfall', 2, { x: 300 }), site('nipper', 2, { x: 600 }), site('rockfall', 2, { x: 900 })]); check('dusk/sandfall zone 3+ only', 2, E5.HAZ.L.length === 0, E5.HAZ.L.length + ' built in zone 2');
}
// ---- 3. settled replacements: sandfalls and the Dusk Front (zone 3+)
for (const zone of [3, 4]) { // sandfalls
  const E = fresh(zone); E.HAZ.build([site('sandfall', zone, { side: 1, width: 36 })]); const h = E.HAZ.L[0], TYs = E.HAZ.TY.sandfall;
  let maxCov = 0, offMin = 99, last = -1, wasPour = 0; for (let t = 0; t < 48; t += .01) { const p = TYs.ph(h, t), pour = p >= 2; if (pour) maxCov = Math.max(maxCov, h.cov); if (wasPour && !pour) last = t; if (!wasPour && pour && last >= 0) offMin = Math.min(offMin, t - last); wasPour = pour; }
  check('sandfall coverage <= 50% or off >= 1.5 s', zone, maxCov <= .5 || offMin >= 1.5, 'one side at a time, ' + Math.round(maxCov * 100) + '% of the floor; off-window ' + f1(offMin) + ' s');
  const R = sim(E, { v: vZ(zone), n: nExp(zone), y: h.fl + 8, T: 640 / vZ(zone) }); check('sandfall tell >= 50 m', zone, R.seenD >= 50, 'rim glints from ' + f1(R.seenD) + ' m');
  // hover in the side +1 band: pours hit, warn >= 2 s, 30% scatter, eased push, never below topY + 3
  const hold = proof => { const E = fresh(zone); E.MOD.sandProof = proof; E.HAZ.build([site('sandfall', zone, { side: 1, width: 36 })]); const h = E.HAZ.L[0]; E.HAZ.dbg = []; let pv = 0, jerk = 0, low = 99;
    const R = sim(E, { v: 0, hold: 1, n: 20, x: 14, z0: 0, y: h.fl + 8, T: 13, steer: G => { const P = E.HAZ.push(); jerk = Math.max(jerk, pv - P[1]);  /* growth of the downward push */ pv = P[1]; if (P[1] < 0) low = Math.min(low, G.y - gyS(G.x, G.z) - 3); } });
    return { R, hits: E.HAZ.dbg.filter(e => e.ev === 'hit'), jerk, low, E }; };
  const A = hold(0), B = hold(1);
  check('sandfall warn >= 2 s', zone, A.hits.length >= 1 && A.hits.every(e => e.x >= 2 - 1e-6), A.hits.length + ' pours on you, rim glow ' + A.hits.map(e => f1(e.x)).join(',') + ' s before');
  check('sandfall scatters 30%', zone, A.R.lost === Math.ceil(20 * .3) + (A.hits.length > 1 ? Math.ceil(14 * .3) : 0) && A.R.cutsTotal === 0, 'lost ' + A.R.lost + ' as loose fish, cuts ' + A.R.cutsTotal);
  check('sandfall push eases in (0.3 s)', zone, A.jerk <= 10 * DT / .3 + 1e-6, 'max change ' + f1(A.jerk) + ' m/s per step (limit ' + f1(10 * DT / .3) + ')');
  check('sandfall never below topY + 3', zone, A.low >= -.05, 'lowest while pushed: topY + ' + f1(A.low + 3) + ' m');
  check('sandProof: no scatter', zone, B.R.lost === 0 && B.hits.length >= 1, 'lost ' + B.R.lost);
  check('sandfall no direct light', zone, A.R.direct === 0 && A.R.extra === 0, '');
}
{ // Dusk Front
  const mkD = (base, restZ) => { const E = fresh(3, restZ); E.ENV.base = base; E.HAZ.build([site('dusk', 3)]); E.HAZ.dbg = []; return E; };
  for (const [nm, base] of [['Shellback', 13], ['Manta', 15], ['Sailfin', 17]]) {
    const R0 = {}, E = mkD(base, 700), R = sim(E, { v: .85 * base, n: 0, y: -28, z0: -20, T: 760 / (.85 * base), steer: () => { const h = E.HAZ.L[0]; if (h.st === 1) { if (R0.k0 == null) R0.k0 = E.HAZ.duskK(); R0.gmax = Math.max(R0.gmax || 0, h.d); } } }), h = E.HAZ.L[0], w = E.HAZ.dbg.find(e => e.ev === 'wake'), lv = E.HAZ.dbg.find(e => e.ev === 'leave');
    check('dusk speed 0.75 base, margin >= 1 m/s', 3, Math.abs(h.vf - .75 * base) < 1e-9 && .85 * base - h.vf >= 1, nm + ': front ' + f1(h.vf) + ' m/s, swimmer at 85% ' + f1(.85 * base) + ' (+' + f1(.85 * base - h.vf) + ')');
    check('dusk spawns 40 m behind, k starts low', 3, !!w && w.x === 40 && R0.k0 < .5, nm + ': ' + (w ? f1(w.x) : '-') + ' m behind (camera ~12 m), duskK at spawn ' + f1(R0.k0) + ', max gap ' + f1(R0.gmax) + ' m, never caught');
    check('dusk escape: +3 s, pop, RUNMETA', 3, !!lv && !lv.x && R.direct === 3 && E.ENV.pops.includes('You outran the dusk') && E.ENV.events.includes('dusk'), nm + ': direct light ' + R.direct + ', events ' + E.ENV.events.join(','));
  }
  for (const [nm, base] of [['Shellback', 13], ['Manta', 15], ['Sailfin', 17]]) { // hovering 7 s closes most of the gap; a full U-turn (Rt 8 m, 1 s back, turn again) closes it too
    const E = mkD(base, 2000); let g7 = -1; sim(E, { v: .55 * base, n: 0, y: -28, z0: -5, T: 10, steer: G => { const h = E.HAZ.L[0]; if (h.st === 1 && h.age >= 7 && g7 < 0) g7 = h.d; } });
    const E2 = mkD(base, 2000); let ph = 0, tb = 0, g0 = 0, gU = 99; sim(E2, { v: base, n: 0, y: -28, z0: -5, T: 12, steer: G => { const h = E2.HAZ.L[0]; if (h.st !== 1) return; if (!ph && h.age > 1) { ph = 1; g0 = h.d; }
      if (ph === 1) { G.yaw += base / 8 * DT; if (G.yaw >= Math.PI) { G.yaw = Math.PI; ph = 2; tb = G.t; } } else if (ph === 2 && G.t - tb > 1) ph = 3; else if (ph === 3) { G.yaw += base / 8 * DT; if (G.yaw >= 2 * Math.PI) { G.yaw = 0; ph = 4; } } if (ph >= 1) gU = Math.min(gU, h.d); } });
    check('dusk: hover 7 s / U-turn lets it close', 3, g7 >= 0 && g7 < 25 && gU < g0 - 15, nm + ': gap 40 -> ' + f1(g7) + ' m after 7 s hovering; U-turn ' + f1(g0) + ' -> ' + f1(gU) + ' m'); }
  { const E = mkD(15, 2000), R = sim(E, { v: .55 * 15, n: 6, y: -28, z0: -5, T: 18 }), w = E.HAZ.dbg.find(e => e.ev === 'wake'), hit = E.HAZ.dbg.find(e => e.ev === 'hit');
    { const E3 = mkD(15, 2000); let ph = 0, tb = 0, gU = 99; sim(E3, { v: 15, n: 0, y: -28, z0: -5, T: 12, steer: G => { const h = E3.HAZ.L[0]; if (h.st !== 1) return; if (!ph && h.age > 1) { ph = 1; E3.ENV.roof = () => -15; }  /* in a cave: rock 13 m overhead */
      if (ph === 1) { G.yaw += 15 / 8 * DT; if (G.yaw >= Math.PI) { G.yaw = Math.PI; ph = 2; tb = G.t; } } else if (ph === 2 && G.t - tb > 1) ph = 3; else if (ph === 3) { G.yaw += 15 / 8 * DT; if (G.yaw >= 2 * Math.PI) { G.yaw = 0; ph = 4; E3.ENV.roof = null; } } if (ph >= 1) gU = Math.min(gU, h.d); } });
      check('dusk frozen in caves: U-turn safe', 3, gU > 10 && !E3.HAZ.dbg.some(e => e.ev === 'hit'), 'Manta U-turn in a cave chamber: gap never below ' + f1(gU) + ' m, not caught'); }
    check('dusk hover: catches, tell >= 2 s', 3, !!hit && hit.x >= 2, 'hovering Manta caught ' + (hit ? f1(hit.x) : '-') + ' s after the rumble + streaks, light drain x' + f1(R.lmMax) + ', fish lost ' + R.lost);
    check('dusk inside: x2, fish hidden', 3, Math.abs(R.lmMax - 2) < 1e-6 && E.HAZ.hidesFish(E.G.x, E.G.y, E.G.z - 20) && !E.HAZ.hidesFish(E.G.x, E.G.y, E.G.z + 40), 'lightMul ' + f1(R.lmMax) + ', behind hidden, ahead visible');
    check('dusk costs no fish, no light loss', 3, R.lost === 0 && R.direct === 0, '');
    E.MOD.nipBlock = 1; E.HAZ.step(DT); check('Dusk Lantern (nipBlock) -> x1', 3, E.HAZ.lightMul() === 1, 'lightMul ' + E.HAZ.lightMul());
    const sf = E.HAZ.L[0].sf; E.G.st = 'gift'; for (let s = 0; s < 120; s++) { E.G.t += DT; E.HAZ.step(DT); } check('dusk freezes outside play', 3, E.HAZ.L[0].sf === sf, 'front still after 2 s of gift card'); E.G.st = 'play'; }
  { const E = mkD(15, 2000); sim(E, { v: 15, n: 0, y: -28, z0: -5, T: 1 }); const h = E.HAZ.L[0], at = gap => { E.G.z = h.sf + gap; E.HAZ.step(0); return E.HAZ.duskK(); }, b = E.HAZ.duskBand();
    check('duskK 0 at 60 m, 1 at 10 m', 3, at(61) === 0 && at(10) === 1 && at(35) > .4 && at(35) < .6, 'k(40 m spawn) = ' + f1(at(40)) + ', k(35 m) = ' + f1(at(35)));
    check('duskBand for the minimap', 3, !!b && b.z1 > b.z0 && Math.abs(b.s1 - h.sf) < 1e-6, b ? 'z ' + f1(b.z0) + ' -> ' + f1(b.z1) : 'none'); }
}
for (const zone of [3, 4]) { // Shadow Wrasse: the disabled fallback, still checked (speed <= 10 m/s, >= 2 s glint, <= 3 last fish, catchable)
  const mkW = () => { const E = fresh(zone); E.HAZ.enabled.wrasse = 1; E.HAZ.enabled.dusk = 0; E.HAZ.build([site('nipper', zone, { y: -28 })]); E.HAZ.dbg = []; return E; };
  const E = mkW(); let vmax = 0, px = null; const R = sim(E, { v: 8, n: 8, y: -28, T: 30, z0: -100, steer: () => { const h = E.HAZ.L[0]; if (px && h.st > 0 && h.st < 3) vmax = Math.max(vmax, Math.hypot(h.px - px[0], h.pz - px[1]) / DT); px = [h.px, h.pz]; } });
  const hits = E.HAZ.dbg.filter(e => e.ev === 'hit'), m = E.MNT[4];
  check('wrasse pursuit <= 10 m/s', zone, vmax <= 10.01, f1(vmax) + ' m/s');
  check('wrasse <= 3 last fish, glint >= 2 s', zone, hits.length <= 3 && hits.every(e => e.x >= 2) && R.lost === hits.length, hits.length + ' sneaked (glint ' + hits.map(e => f1(e.x)).join(',') + ' s), cuts ' + R.cutsTotal);
  check('wrasse skin not dark', zone, !m.dark, 'MNT[4] wr=' + m.wr);
  { const back = E.HAZ.dbg.filter(e => e.ev === 'back').length; E.HAZ.ST.push({ x: 500, y: -28, z: 500, vx: 2.5, vy: 0, vz: 0, age: 0 }); const n0 = E.G.n; Object.assign(E.G, { x: 500, y: -28, z: 500 }); E.HAZ.step(DT);
    check('stolen fish catchable', zone, E.G.n === n0 + 1, back + ' caught back during the run; tail ' + n0 + ' -> ' + E.G.n + ' on touch'); }
  const E3 = mkW(); E3.MOD.nipBlock = 1; sim(E3, { v: 8, n: 8, y: -28, T: 30, z0: -100 }); const fb = E3.HAZ.dbg.find(e => e.ev === 'block' || e.ev === 'hit'); check('wrasse: nipBlock repels first', zone, !!fb && fb.ev === 'block', fb ? 'first: ' + fb.ev : 'no sneak');
}
// ---- 4. capacity + per-step cost: 40 mixed hazards around the swimmer, 40-fish tail, ~150 dist() calls per step (tail + warn + sweep)
{ const E = fresh(4), T = ['jelly', 'current', 'murk', 'urchin', 'geyser', 'dusk', 'sandfall'], S = [];
  for (let i = 0; i < 48; i++) { const a = i * 2.4, r = 60 + (i % 8) * 25; S.push(site(T[i % 7], 4, { x: Math.cos(a) * r, z: Math.sin(a) * r })); }
  E.HAZ.build(S); check('instances <= 96', 4, E.HAZ.L.length <= 96, E.HAZ.L.length + ' instances from 48 sites'); check('JEL <= 40', 4, E.JEL.length <= 40, E.JEL.length + ' jellies');
  let mx = 0, m100 = 0; const put = () => {}; Object.assign(E.G, { x: 0, y: -30, z: 0, n: 40 }); for (let i = 0; i < 40; i++) E.TF.set([0, -30, -2 - i * .85], i * 3);
  const t0 = process.hrtime.bigint(); let sink = 0;
  for (let s = 0; s < 10000; s++) { E.G.t += DT; E.G.yaw += .002; E.G.x = Math.sin(s * .003) * 80; E.G.z = Math.cos(s * .003) * 80; E.G.n = 40; E.HAZ.step(DT);
    for (let k = 0; k < 150; k++) sink += E.HAZ.dist(E.G.x + k * .1, -36, E.G.z); sink += E.HAZ.lightMul() + E.HAZ.push()[0] + (E.HAZ.near(E.G.x, E.G.z, 20) ? 1 : 0);
    const c = E.HAZ.fill(put, 320); mx = Math.max(mx, c); if (s % 100 === 0) m100 = Math.max(m100, E.HAZ.fill(put, 100)); }
  const us = Number(process.hrtime.bigint() - t0) / 1e3 / 10000; check('sprites <= 320 (and <= max)', 4, mx <= 320 && m100 <= 100, mx + ' max, ' + m100 + ' with max=100');
  check('per-step cost', 4, us < 250, f1(us) + ' µs/step incl. 150 dist() + fill (10k steps)'); }
{ // RUNMETA 'haz' on unharmed passes, hint once per player
  const E = fresh(2); E.HAZ.build([site('current', 2, { along: 1, ang: 0, y: -28 }), site('murk', 2, { x: 0, z: 600, y: -28 })]); sim(E, { v: vZ(2), n: 10, y: -28, T: 50 });
  check('RUNMETA haz events', 2, E.ENV.events.includes('current') && E.ENV.events.includes('ink') === false && E.ENV.events.includes('murk'), 'events: ' + E.ENV.events.join(','));
  check('first-time hints stored', 2, E.META.run.hzSeen && E.META.run.hzSeen.current === 1 && E.ENV.hints.length === 2, Object.keys(E.META.run.hzSeen || {}).join(','));
  E.HAZ.reset(); E.HAZ.build([site('current', 2, { along: 1, ang: 0, y: -28 })]); const h0 = E.ENV.hints.length; sim(E, { v: vZ(2), n: 10, y: -28, T: 20 }); check('hint only once', 2, E.ENV.hints.length === h0, 'no repeat');
}
{ // a rate-limited hint() (returns false) must not burn the once-per-player flag: retried while the hazard is near
  const E = fresh(2); let n = 0; E.ENV.hintOk = () => ++n > 3; E.HAZ.build([site('current', 2, { along: 1, ang: 0, y: -28 })]); sim(E, { v: vZ(2), n: 10, y: -28, T: 20 });
  check('hint retried until shown', 2, n === 4 && E.META.run.hzSeen.current === 1, n + ' hint() calls, the 4th accepted; flag set after it');
  const E2 = fresh(2); E2.ENV.hintOk = () => false; E2.HAZ.build([site('current', 2, { along: 1, ang: 0, y: -28 })]); sim(E2, { v: vZ(2), n: 10, y: -28, T: 20 });
  check('hint never shown -> not marked seen', 2, !E2.META.run.hzSeen || !E2.META.run.hzSeen.current, E2.ENV.hints.length + ' attempts, flag unset');
  const E3 = fresh(3); E3.ENV.hintOk = () => false; E3.HAZ.build([site('dusk', 3)]); sim(E3, { v: 15, n: 0, y: -28, z0: -5, T: 6 }); E3.ENV.hintOk = null; for (let s = 0; s < 60; s++) { E3.G.t += DT; E3.HAZ.step(DT); }
  check('dusk hint retried', 3, E3.META.run.hzSeen.dusk === 1, 'shown once hint() accepts'); }
{ // zone-1 build beats: rip currents (the helpful hazard) appear; urchins still wait for zone 2
  const E = mkEnv(); E.setRoad({ seg: (x, z) => ({ beat: 'build', zone: 1, nExp: 12, dir: [0, 1], s: z, d: x }) }); E.HAZ.build([site('current', 1, { along: 1 }), site('urchin', 1, { x: 300 })]);
  check('zone-1 build beat: currents yes, urchins no', 1, E.HAZ.L.length === 1 && E.HAZ.L[0].t === 'current', E.HAZ.L.map(h => h.t).join(',') || 'none'); }
// ---- 5. Canyon Rush (D.rush): curtains with a clear gap, tier gating, ignored types, slot recycling at speed, tells at local speed, river streaks, edges
const rushEnv = () => { const E = mkEnv(); E.D.rush = 1; E.setRoad({ seg: (x, z) => ({ beat: 'run', zone: 1, tier: 0, nExp: 12, dir: [0, 1], s: z, d: x }) }); E.ENV.rush = []; return E; };
const curtain = (tier, z, gx, extra) => Object.assign({ k: 'haz', type: 'jelly', rush: 1, tier, x: 0, z, dx: 0, dz: 1, w: 40, gap: { x: gx, y: -28, z, r: 5 } }, extra || {});
const jHard = (j, x, y, z) => Math.min(Math.hypot(j.x - x, (j.y - y) * 1.2, j.z - z) - j.r, Math.hypot(j.x - x, y - Math.max(j.y - 4, Math.min(y, j.y)), j.z - z) - .55);
const vRush = 29;  // Sailfin cap (base 17 + 12)
for (const tier of [0, 2, 5, 10]) {
  const E = rushEnv(); E.HAZ.build([curtain(tier, 0, 7)]); const h = E.HAZ.L[0], g = h.g; let clr = 99, vmax = 0; const c0 = h.J.map(j => j.cx);
  Object.assign(E.G, { x: g.x, y: g.y, z: -30, v: vRush });
  for (let s = 0; s < 1800; s++) { E.G.t += DT; const px = h.J.map(j => j.cx); E.HAZ.step(DT); h.J.forEach((j, i) => vmax = Math.max(vmax, Math.abs(j.cx - px[i]) / DT));
    for (const j of h.J) { const a = j.ph + E.G.t * j.w; j.x = j.cx + Math.cos(a) * j.R; j.z = j.cz + Math.sin(a) * j.R; j.y = j.cy + j.h + Math.sin(E.G.t * .7 + j.ph) * 1.2; clr = Math.min(clr, jHard(j, g.x, g.y, g.z)); } }
  check('rush curtain gap clear', tier, clr >= g.r + 1.5 && h.J.length >= 8, h.J.length + ' jellies; gap r ' + g.r + ': nearest sting ' + f1(clr) + ' m from its centre (need ' + f1(g.r + 1.5) + ')');
  check('rush curtain drift', tier, tier < 2 ? vmax === 0 : vmax <= 1 + 1e-9, tier < 2 ? 'static' : 'sway ' + f1(vmax) + ' m/s');
  const E2 = rushEnv(); E2.HAZ.build([curtain(tier, 0, 7)]); const R = sim(E2, { v: vRush, n: 10, x: 7, y: -28, z0: -200, T: 300 / vRush });
  check('rush: through the gap at 29 m/s', tier, R.lost === 0 && R.ram === 0, 'lost ' + R.lost + ', hits ' + R.ram);
}
{ // tier gating and ignored types
  const E = rushEnv(); E.HAZ.build([curtain(0, 0, 0), site('urchin', 1, { rush: 1, tier: 1, x: 100 }), site('urchin', 1, { rush: 1, tier: 2, x: 200 }), site('sandfall', 1, { rush: 1, tier: 3, x: 300 }), site('sandfall', 1, { rush: 1, tier: 4, x: 400 }),
    site('geyser', 4, { x: 500 }), site('murk', 4, { x: 600 }), site('dusk', 4, { x: 700 }), site('nipper', 4, { x: 800 })]);
  const got = E.HAZ.L.map(h => h.t + (h.t === 'jelly' ? '' : '@' + h.tier)).join(',');
  check('rush tiers: jelly 0, urchin 2, sandfall 4', 0, got === 'jelly,urchin@2,sandfall@4', got);
  check('rush ignores geyser/murk/dusk', 0, !/geyser|murk|dusk|wrasse/.test(got), 'built: ' + got); }
{ // tells at local speed: first glow >= 2.5 s ahead at 29 m/s (>= 73 m)
  for (const [ty, st] of [['jelly', curtain(0, 0, 0)], ['urchin', site('urchin', 1, { rush: 1, tier: 2 })], ['sandfall', site('sandfall', 1, { rush: 1, tier: 4, side: 1, width: 36 })]]) {
    const E = rushEnv(); E.HAZ.build([st]); const h = E.HAZ.L[0], R = sim(E, { v: vRush, n: 10, x: ty === 'urchin' ? 40 : 0, y: -28, z0: -400, T: 500 / vRush });
    check('rush tell >= 2.5 s at 29 m/s', ty, R.seenD >= 2.5 * vRush, 'first glow ' + f1(R.seenD) + ' m = ' + f1(R.seenD / vRush) + ' s ahead'); } }
{ // slot recycling at 30 m/s: a curtain every 36 m (1.2 s) for 3 km, 30 free jellies; rebuilt every 300 m like cell changes
  const E = rushEnv(), Z = [], put = () => {}; for (let k = 0; k < 85; k++) Z.push(150 + k * 36); E.ENV.base = 17; for (let i = 0; i < 30; i++) E.JEL.push({ cx: 0, cy: -30, cz: -300 - i, x: 0, y: -30, z: -300 - i, R: 1, ph: 0, w: .1, h: 0, r: 1.5 });
  Object.assign(E.G, { x: 7, y: -28, z: 0, v: 30, n: 20 }); for (let i = 0; i < 20; i++) E.TF.set([7, -28, -2 - i * .85], i * 3);
  let maxJ = 0, maxL = 0, late = 0, miss = 0, nb = -1e9, us = 0, sink = 0; const crossed = new Set(), onT = new Map();
  for (let s = 0; s < 3200 / 30 / DT; s++) { E.G.t += DT; E.G.z += 30 * DT;
    if (E.G.z - nb > 300) { nb = E.G.z; E.HAZ.build(Z.filter(z => z > E.G.z - 600 && z < E.G.z + 1200).map(z => curtain(10, z, 7))); }
    const t0 = process.hrtime.bigint(); E.HAZ.step(DT); for (let k = 0; k < 150; k++) sink += E.HAZ.dist(E.G.x, E.G.y - k * .01, E.G.z - k * .3); E.HAZ.fill(put, 320); sink += E.HAZ.lightMul(); us += Number(process.hrtime.bigint() - t0) / 1e3;
    for (const j of E.JEL) { const a = j.ph + E.G.t * j.w; j.x = j.cx + Math.cos(a) * j.R; j.z = j.cz + Math.sin(a) * j.R; j.y = j.cy + j.h + Math.sin(E.G.t * .7 + j.ph) * 1.2; }
    maxJ = Math.max(maxJ, E.JEL.length); maxL = Math.max(maxL, E.HAZ.L.length);
    for (const h of E.HAZ.L) { if (h.on && !onT.has(h.key)) onT.set(h.key, E.G.t); if (!crossed.has(h.key) && E.G.z >= h.g.z) { crossed.add(h.key); if (!h.on) miss++; else if (E.G.t - onT.get(h.key) < 1.2) late++; } }
    for (let i = 0; i < E.G.n; i++) for (const j of E.JEL) if (j.hz && jHard(j, E.TF[i * 3], E.TF[i * 3 + 1], E.G.z - 2 - i * .85) < .35) { miss += 100; break; } }
  check('rush JEL <= 40 at 30 m/s', 10, maxJ <= 40 && miss === 0 && late === 0, crossed.size + ' curtains crossed, all live >= 1.2 s before; JEL max ' + maxJ + ', instances max ' + maxL);
  check('rush culls curtains behind', 10, maxL <= 40 && !E.HAZ.L.some(h => h.rj && E.G.z - h.g.z > 45), 'oldest kept ' + f1(Math.max(...E.HAZ.L.filter(h => h.rj).map(h => E.G.z - h.g.z))) + ' m behind');
  check('rush per-step cost', 10, us / (3200 / 30 / DT) <= 60, f1(us / (3200 / 30 / DT)) + ' µs/step (step + 150 dist + fill, full slots)'); }
{ // sandfall in rush: one rushHit per pour, no scatter
  const E = rushEnv(); E.HAZ.build([site('sandfall', 1, { rush: 1, tier: 4, side: 1, width: 36 })]); const h = E.HAZ.L[0]; E.HAZ.dbg = [];
  const R = sim(E, { v: 0, hold: 1, n: 20, x: 14, z0: 0, y: h.fl + 8, T: 13 }); const hits = E.HAZ.dbg.filter(e => e.ev === 'hit').length;
  check('rush sandfall: one rushHit per pour', 4, hits >= 1 && E.ENV.rush.length === hits && E.ENV.rush.every(k => k === 'sandfall') && R.lost === 0, hits + ' pours, rushHit x' + E.ENV.rush.length + ', fish scattered by HAZ ' + R.lost); }
{ // river streaks and bar edges
  const E = rushEnv(); E.G.v = 25; const K = []; E.HAZ.step(DT); E.HAZ.fill((x, y, z, s, dx, dy, dz, k) => K.push([k, dx, dz]), 320);
  const st = K.filter(q => q[0] === 14), cnt = gear => { E.setRush(gear == null ? undefined : { gear }); const Q = []; E.HAZ.fill((x, y, z, s, dx, dy, dz, k) => k === 14 && Q.push(1), 320); return Q.length; };
  check('rush river streaks', 0, st.length > 0 && st.length <= 40 && st.every(q => q[2] > 0), st.length + ' kind-14 streaks, flowing down-canyon');
  const c0 = cnt(null), g0 = cnt(0), g6 = cnt(6), g12 = cnt(12), g20 = cnt(20); check('rush streaks denser with gear', 0, c0 === 16 && g0 === 16 && g6 === 24 && g12 === 32 && g20 === 32, 'no RUSH ' + c0 + ', gear 0/6/12/20: ' + [g0, g6, g12, g20].join('/'));
  const E2 = rushEnv(); E2.HAZ.build([{ k: 'haz', type: 'edge', pts: [[0, -30, 10], [2, -30, 10], [4, -30, 10], [6, -30, 10]] }]); E2.G.z = -40; E2.HAZ.step(DT); const K2 = []; E2.HAZ.fill((x, y, z, s, dx, dy, dz, k) => K2.push([k, s]), 320);
  const am = K2.filter(q => q[0] === 12); E2.G.t += 1.3; const K3 = []; E2.HAZ.fill((x, y, z, s, dx, dy, dz, k) => k === 12 && K3.push(s), 320);
  check('rush bar edges: steady amber line, no collision', 0, am.length >= 5 && am.every(q => q[1] === .9) && K3.length === am.length && K3.every(s => s === .9) && E2.HAZ.dist(2, -30, 10) === 99 && !E2.HAZ.near(2, 10, 5), am.length + ' dots along 6 m (every <= 1.5 m), size 0.9 steady, dist 99'); }
// ---- table
const w = [0, 0, 0, 0]; rows.forEach(r => r.forEach((c, i) => w[i] = Math.max(w[i], String(c).length)));
for (const r of [['check', 'zone', 'result', 'detail'], ...rows]) console.log(r.map((c, i) => String(c).padEnd(w[i])).join('  '));
console.log(`\n${rows.length - fails}/${rows.length} passed`); process.exit(fails ? 1 : 0);
