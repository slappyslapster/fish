// Tide Run verifier B: an independent re-implementation of the swimmer movement model in game/ls.js `step()`.
//
// Usage:  node tools/tiderun/verify/model.mjs            (prints the source cross-check and the envelope table)
//         import { SWIM, stepModel, rtOf, uTurn, maxDescent, envelopeTable } from './model.mjs'
//
// Every formula below names the ls.js line it was read from (as of commit 686b3cb). `checkSource()` re-greps
// the live source and reports any formula that no longer matches, so the model can't drift silently.
import vm from 'vm';
import { read, stmtSrc, fnSrc, grepLine } from './lib/extract.mjs';

// ---- swimmer table: read from game/meta.js `var SWIM = [...]` (base speed, gain per fish)
function loadSwim() {
  try { const s = stmtSrc(read('game/meta.js'), 'var SWIM ='); const ctx = {}; vm.runInNewContext(s.replace('var SWIM', 'this.SWIM'), ctx); return ctx.SWIM.map(w => ({ id: w.id, n: w.n, base: w.base, per: w.per })); }
  catch (e) { return [{ id: 'manta', n: 'Manta', base: 15, per: .25 }, { id: 'turtle', n: 'Shellback', base: 13, per: .22 }, { id: 'sail', n: 'Sailfin', base: 17, per: .25 }]; }
}
export const SWIM = loadSwim();
export const DT = 1 / 60;   // ls.js l.1141: the sim runs step(h) in sub-steps of at most 1/60 s
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// hover factors, ls.js l.779: `const hS = SWI === 1 ? .3 : .55, hR = SWI === 1 ? .2 : .35;`
export const hoverS = swi => swi === 1 ? .3 : .55;
export const hoverR = swi => swi === 1 ? .2 : .35;
// target speed, ls.js l.511: `const sp = () => swim().base + Math.min(G.n, 40) * swim().per;`
// (Tide Run contract: MOD.perFish scales `per`; passed here as perMul)
export const speedOf = (swi, n, perMul = 1) => SWIM[swi].base + Math.min(n, 40) * SWIM[swi].per * perMul;
// turn radius, ls.js l.781: `Rt = (6 + 14 * clamp((G.v - 13) / 14, 0, 1)) * (G.flare ? hR : 1) * (SWI === 2 && G.v > 25 ? 1.2 : 1)`
export const rtOf = (v, swi, hover = 0) => (6 + 14 * clamp((v - 13) / 14, 0, 1)) * (hover ? hoverR(swi) : 1) * (swi === 2 && v > 25 ? 1.2 : 1);
// vertical speed limit, ls.js l.783: `G.vy = G.climb * Math.max(7.5, G.v * .75)`
export const vyMax = v => Math.max(7.5, v * .75);

export function newState(o = {}) { return Object.assign({ x: 0, y: -30, z: 0, yaw: 0, v: 15, vy: 0, turn: 0, climb: 0, dashT: 0, t: 0 }, o); }

// One step of the model. inp = { tx, ty } in [-1,1] (tx > 0 = turn to screen right), P = { swi, n, hover, dash, stun, perMul }.
export function stepModel(s, inp, dt, P) {
  const swi = P.swi | 0, hover = swi !== 2 && !!P.hover;                 // l.776: the Sailfin's button is DASH, it never hovers
  if (P.dash && swi === 2 && s.dashT <= 0 && !s.dashUsed) { s.dashT = .5; s.dashUsed = 1; }  // l.776: dashT = .5
  const tx = clamp(inp.tx || 0, -1, 1), ty = clamp(inp.ty || 0, -1, 1);   // l.774
  // l.780: vT = sp() * (flare ? hS : 1) * (stun ? .55 : 1) * (dash ? 1.8 : 1); v += (vT - v) * (1 - exp(-dt * (dash ? 10 : 2.2)))
  // Riptide (ls.js step(), D.rush): vT = (rushSp() + (dash ? 4 : 0)) * hover * stun; the tail adds nothing. P.vRush = rushSp() for this step.
  const vT = P.vRush != null ? (P.vRush + (s.dashT > 0 ? 4 : 0)) * (hover ? hoverS(swi) : 1) * (P.stun ? .55 : 1)
    : speedOf(swi, P.n || 0, P.perMul) * (hover ? hoverS(swi) : 1) * (P.stun ? .55 : 1) * (s.dashT > 0 ? 1.8 : 1);
  s.v += (vT - s.v) * (1 - Math.exp(-dt * (s.dashT > 0 ? 10 : 2.2)));
  const Rt = rtOf(s.v, swi, hover);                                         // l.781
  s.turn += (tx - s.turn) * (1 - Math.exp(-dt * 8)); s.yaw -= s.turn * s.v / Rt * dt;   // l.782
  s.climb += (ty - s.climb) * (1 - Math.exp(-dt * 8)); s.vy = s.climb * vyMax(s.v);     // l.783
  s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; s.y += s.vy * dt;  // l.785
  if (P.rushDir) { // Riptide current (ls.js step()): past 50° off the canyon direction the heading eases back at rate 1.5/s, and a forward carry keeps >= 60% of v down-canyon
    const d = P.rushDir(s), ry = Math.atan2(d[0], d[1]), rel = wrapA(s.yaw - ry), lim = 50 * Math.PI / 180;
    if (Math.abs(rel) > lim) s.yaw -= (rel - Math.sign(rel) * lim) * Math.min(1, dt * 1.5);
    const need = .6 * s.v - Math.cos(wrapA(s.yaw - ry)) * s.v; if (need > 0) { s.x += d[0] * need * dt; s.z += d[1] * need * dt; } }
  if (s.y > -8) s.y = -8; if (s.y < -60) s.y = -60;                         // l.811 y clamp
  if (s.dashT > 0) s.dashT -= dt; s.t += dt; s.Rt = Rt; return s;
}

// steady-state U-turn at tail n from straight, level flight at full lock: returns
//   D: lateral distance between the in- and out-bound tracks (the "U-turn diameter"),
//   W: total lateral width swept, F: forward overshoot past the turn-in point, T: seconds, Rt: steady radius
export function uTurn(swi, n, o = {}) {
  const P = { swi, n, hover: o.hover, perMul: o.perMul, dash: o.dash }, v0 = speedOf(swi, n, o.perMul);
  const s = newState({ v: v0, x: 0, z: 0, yaw: 0 }); let maxF = 0, minX = 0, maxX = 0;
  if (o.hover) { /* hover pressed at turn-in: v decays while turning (that's how a player does it) */ }
  for (let i = 0; i < 60 * 30; i++) { stepModel(s, { tx: 1 }, DT, P); maxF = Math.max(maxF, s.z); minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    if (Math.abs(wrapA(s.yaw - Math.PI)) < .02 || (s.t > 1 && Math.cos(s.yaw) < -.9995)) break; }
  return { D: Math.abs(s.x), W: maxX - minX, F: maxF, T: s.t, Rt: rtOf(v0, swi, o.hover && swi !== 2) };
}
// max sustained descent angle (deg) in level-heading flight: atan(vyMax / v_horizontal); vx/vz keep full speed v (l.785)
export const maxDescent = (swi, n, o = {}) => { const v = speedOf(swi, n, o.perMul) * (o.hover && swi !== 2 ? hoverS(swi) : 1); return Math.atan(vyMax(v) / v) * 180 / Math.PI; };
// metres of run needed to drop `dy` metres at that angle
export const runFor = (dy, deg) => dy / Math.tan(deg * Math.PI / 180);

export function envelopeTable(tails = [0, 10, 20, 30, 40]) {
  const rows = [];
  for (let swi = 0; swi < SWIM.length; swi++) for (const n of tails) { const v = speedOf(swi, n), u = uTurn(swi, n), h = swi !== 2 ? uTurn(swi, n, { hover: 1 }) : null;
    rows.push({ swimmer: SWIM[swi].n, n, v: +v.toFixed(2), Rt: +rtOf(v, swi).toFixed(2), uDiam: +u.D.toFixed(1), uWidth: +u.W.toFixed(1), overshoot: +u.F.toFixed(1), uT: +u.T.toFixed(2),
      hoverDiam: h ? +h.D.toFixed(1) : null, descent: +maxDescent(swi, n).toFixed(1), hoverDescent: swi !== 2 ? +maxDescent(swi, n, { hover: 1 }).toFixed(1) : null }); }
  return rows;
}

// cross-check against the live source: every formula this model depends on must still be in ls.js / meta.js
export function checkSource() {
  const ls = read('game/ls.js'), step = fnSrc(ls, 'step') || '', out = [];
  const want = [
    ['sp()', ls, /const sp = \(\) => swim\(\)\.base \+ Math\.min\(G\.n, 40\) \* swim\(\)\.per/],
    ['hover factors', step, /hS = SWI === 1 \? \.3 : \.55, hR = SWI === 1 \? \.2 : \.35/],
    ['speed smoothing', step, /G\.v \+= \(vT - G\.v\) \* \(1 - Math\.exp\(-dt \* \(G\.dashT > 0 \? 10 : 2\.2\)\)\)/],
    ['vT factors', step, /vT = sp\(\) \* \(G\.flare \? hS : 1\) \* \(G\.stun > 0 \? \.55 : 1\) \* \(G\.dashT > 0 \? 1\.8 : 1\)/],
    ['Rt', step, /Rt = \(6 \+ 14 \* clamp\(\(G\.v - 13\) \/ 14, 0, 1\)\) \* \(G\.flare \? hR : 1\) \* \(SWI === 2 && G\.v > 25 \? 1\.2 : 1\)/],
    ['yaw rate', step, /G\.turn \+= \(tx - G\.turn\) \* \(1 - Math\.exp\(-dt \* 8\)\); G\.yaw -= G\.turn \* G\.v \/ Rt \* dt/],
    ['climb', step, /G\.climb \+= \(ty - G\.climb\) \* \(1 - Math\.exp\(-dt \* 8\)\); G\.vy = G\.climb \* Math\.max\(7\.5, G\.v \* \.75\)/],
    ['y clamp', step, /if \(G\.y > -8\) G\.y = -8; if \(G\.y < -60\) G\.y = -60/],
    ['substep 1/60', ls, /Math\.min\(left, 1 \/ 60\); step\(h\)/],
  ];
  for (const [name, src, re] of want) { const ok = re.test(src); const g = grepLine(ls, re); out.push({ name, ok, line: g ? g.n : null }); }
  // anything new that changes speed or turning inside step() (MOD.perFish, currents, HAZ.push...) is flagged for review
  const extra = []; for (const k of ['MOD', 'HAZ', 'push(', 'perFish', 'D.run']) if (step.includes(k)) extra.push(k);
  return { checks: out, extra };
}

// Riptide speed (ls.js rushV / rushSp): v = min(base + gear, min(base + capAdd, base + k·m)); gears +1 at each Opening, never above rushV
export const RUSHK = { k: .004, capAdd: 12 };
export const rushV = (swi, m) => Math.min(SWIM[swi].base + RUSHK.capAdd, SWIM[swi].base + RUSHK.k * Math.max(0, m));
export const rushSp = (swi, m, gear) => Math.min(SWIM[swi].base + gear, rushV(swi, m));

// ---------------------------------------------------------------- CLI
if (import.meta.url === 'file://' + process.argv[1]) {
  const cs = checkSource();
  console.log('== source cross-check (game/ls.js step())');
  for (const c of cs.checks) console.log((c.ok ? 'PASS ' : 'FAIL ') + c.name + (c.line ? ' (ls.js l.' + c.line + ')' : ' (not found: model may be stale)'));
  if (cs.extra.length) console.log('MANUAL: step() now references ' + cs.extra.join(', ') + ': check whether they change speed/turn/climb (e.g. MOD.perFish widens Rt)');
  console.log('\n== swimmers (meta.js SWIM):', SWIM.map(s => `${s.n} base ${s.base} per ${s.per}`).join(' | '));
  console.log('\n== movement envelope (full lock, steady tail; uDiam = distance between in/out tracks, uWidth = lateral sweep, overshoot = forward travel past turn-in)');
  console.log('swimmer    tail   v m/s   Rt m  uDiam  uWidth  overshoot  t(s)  hoverDiam  maxDescent°  hoverDescent°  run/25m drop');
  for (const r of envelopeTable()) console.log(`${r.swimmer.padEnd(10)} ${String(r.n).padStart(4)} ${r.v.toFixed(2).padStart(7)} ${r.Rt.toFixed(2).padStart(6)} ${r.uDiam.toFixed(1).padStart(6)} ${r.uWidth.toFixed(1).padStart(7)} ${r.overshoot.toFixed(1).padStart(10)} ${r.uT.toFixed(2).padStart(5)} ${(r.hoverDiam == null ? '-' : r.hoverDiam.toFixed(1)).padStart(10)} ${r.descent.toFixed(1).padStart(12)} ${(r.hoverDescent == null ? '-' : r.hoverDescent.toFixed(1)).padStart(14)} ${runFor(25, r.descent).toFixed(1).padStart(10)} m`);
  // dash: the Sailfin's 0.5 s burst at 1.8x speed
  const s = newState({ v: speedOf(2, 0) }); let rmax = 0, vmax = 0, tW = 0; for (let i = 0; i < 120; i++) { stepModel(s, { tx: 0 }, DT, { swi: 2, n: 0, dash: 1 }); rmax = Math.max(rmax, s.Rt); vmax = Math.max(vmax, s.v); if (s.Rt > 13) tW += DT; }
  console.log(`\nSailfin DASH from an empty tail: v peaks ${vmax.toFixed(1)} m/s, Rt peaks ${rmax.toFixed(1)} m (x1.2 above 25 m/s), regardless of tail; Rt stays above 13 m for ${tW.toFixed(2)} s.`);
  console.log('Descent note: vx,vz keep full speed v while vy is added (l.785), so the max path angle is atan(max(7.5,.75v)/v) = 36.9° for v >= 10; only hover (v < 10) is steeper.');
}
