// Tide Run verifier B: Monte Carlo run-length simulator for the light meter.
//
// Usage:  node tools/tiderun/verify/light_sim.mjs                 contract constants, 2000 runs per profile, then a tuning search
//         node tools/tiderun/verify/light_sim.mjs --runs 5000 --notune
//         node tools/tiderun/verify/light_sim.mjs --const '{"start":75,"refB":0.5}'   (override constants)
//         node tools/tiderun/verify/light_sim.mjs --gifts                 (also model light-related gift picks)
//         node tools/tiderun/verify/light_sim.mjs --fromcode              (read the constants from the merged game/ls.js where it can)
//
// Light model (lt_features/tiderun_contract.md + plan §3): start 75 s, cap lightMax 120; cash-in adds clamp(refA + refB*n, refMin, refMax)
// x2 on gold; graze +1 s; cut -3 s; drain (1 + drainZ*(zone-1)) per second, x0.7 on the first run, x3 inside ink; second wind once per run
// at light 0 with tail >= 5: 6 s to reach a ring. Zones by distance: 5 beats of ~450 m per zone (plan §0), speed v = base + 0.25*min(n,40).
// Player profiles are behavioural assumptions (documented below); they are the knobs to replace with playtest telemetry (run_end).
import { read, exists } from './lib/extract.mjs';

export const CONTRACT = { start: 75, cap: 120, refA: 3, refB: .6, refMin: 4, refMax: 25, gold: 2, graze: 1, cut: 3, drainZ: .1, first: .7, swTail: 5, swT: 6, ink: 3, beat: 450, beats: 5 };

// interval = mean seconds between cash-ins; tail = mean tail at a cash-in (before cuts); gold = share of cash-ins at gold rings;
// cuts / grazes per minute; rescue = chance to reach a ring within the 6 s second wind when none is already due; ink = share of time
// in ink from zone 2; base = swimmer base speed. Ring spacing on the Tide Road: a white ring on each rest beat and a gold ring at
// each peak exit, ~450 m beats at ~20 m/s = a ring opportunity every ~22-28 s, half of them gold, plus off-road white rings.
export const PROFILES = [
  { id: 'novice', d: 'idle assist only (hands off)', interval: 40, tail: 8, gold: .15, cuts: 1.2, grazes: .3, rescue: .1, ink: .06, base: 15, target: 2 },
  { id: 'typical', d: 'new player, steers, follows the arrow', interval: 30, tail: 12, gold: .3, cuts: .8, grazes: 1, rescue: .3, ink: .03, base: 15, target: 3 },
  { id: 'skilled', d: '?auto-like: rides the road, takes gold rings', interval: 24, tail: 18, gold: .45, cuts: .4, grazes: 2, rescue: .6, ink: .01, base: 15, target: 6 },
  { id: 'greedyShort', d: '?auto&autoring=6: cashes in at 6 fish', interval: 14, tail: 6, gold: .2, cuts: .3, grazes: 1, rescue: .6, ink: .01, base: 15, target: 3 },
  { id: 'greedy', d: 'carries 30-fish tails, risks cuts', interval: 50, tail: 30, gold: .5, cuts: 1.5, grazes: 2, rescue: .5, ink: .03, base: 15, target: null },
];

// xorshift for reproducible runs
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const gamma = (R, mean, cv) => { // gamma via sum of exponentials approximation (shape k = 1/cv^2, integer-rounded)
  const k = Math.max(1, Math.round(1 / (cv * cv))); let s = 0; for (let i = 0; i < k; i++) s -= Math.log(1 - R()); return s * mean / k; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// one run; returns { T seconds, dist, zone, cause, second }
export function runOnce(K, P, R, o = {}) {
  const dt = o.dt || .25; let t = 0, L = K.start + (o.perkStart || 0), n = 0, dist = 0, second = 0, swLeft = -1, cash = 0, refMul = 1, drMul = 1;
  let next = gamma(R, P.interval, .5), want = Math.max(1, gamma(R, P.tail, .35)), rate = want / next, since = 0;
  const zoneLen = K.beat * K.beats;
  while (t < 3600) {
    const zone = 1 + Math.floor(dist / zoneLen), inInk = zone >= 2 && R() < P.ink;
    const drain = (1 + K.drainZ * (zone - 1)) * (o.first ? K.first : 1) * (inInk ? K.ink : 1) * drMul;
    if (swLeft >= 0) { swLeft -= dt; if (swLeft < 0) return { T: t, dist, zone, cause: 'light (after second wind)', second }; }
    else L -= drain * dt;
    // catches, cuts, grazes
    n += rate * dt; since += dt;
    if (R() < P.cuts / 60 * dt) { L -= K.cut; n = Math.floor(n * R() * .7); }
    if (R() < P.grazes / 60 * dt) L += K.graze;
    if (since >= next) { // cash-in
      const gold = R() < P.gold, k = Math.floor(n); if (k > 0) { L += clamp(K.refA + K.refB * k, K.refMin, K.refMax) * (gold ? K.gold : 1) * refMul; cash++; }
      L = Math.min(L, K.cap); n = 0; since = 0; swLeft = -1; next = gamma(R, P.interval, .5); want = Math.max(1, gamma(R, P.tail, .35)); rate = want / next;
      if (o.gifts && cash >= (o.first ? 2 : 3) && (cash - (o.first ? 2 : 3)) % (cash < 12 ? 3 : cash < 28 ? 4 : 5) === 0 && R() < .5) { if (R() < .5) refMul *= 1.15; else drMul *= .9; } }
    if (L <= 0 && swLeft < 0) {
      if (!second && Math.floor(n) >= K.swTail) { second = 1; L = 0; swLeft = K.swT; if (next - since > K.swT) { if (R() < P.rescue) next = since + 1 + R() * (K.swT - 1.5); } }
      else return { T: t, dist, zone, cause: 'light', second }; }
    dist += (P.base + .25 * Math.min(n, 40)) * dt; t += dt;
  }
  return { T: t, dist, zone: 1 + Math.floor(dist / zoneLen), cause: 'cap 60 min', second };
}
export function simulate(K, P, N, o = {}) {
  const R = rng(o.seed || 12345), T = [], Z = []; let sw = 0;
  for (let i = 0; i < N; i++) { const r = runOnce(K, P, R, o); T.push(r.T / 60); Z.push(r.zone); sw += r.second; }
  T.sort((a, b) => a - b); const q = p => T[Math.min(T.length - 1, Math.floor(p * T.length))];
  return { mean: T.reduce((a, b) => a + b, 0) / N, p10: q(.1), p50: q(.5), p90: q(.9), zoneMean: Z.reduce((a, b) => a + b, 0) / N, second: sw / N,
    buckets: ['<1', '1-3', '3-6', '6-10', '10+'].map((b, k) => T.filter(x => k === 0 ? x < 1 : k === 1 ? x >= 1 && x < 3 : k === 2 ? x >= 3 && x < 6 : k === 3 ? x >= 6 && x < 10 : x >= 10).length / N) };
}
const fmt = s => `mean ${s.mean.toFixed(2)}  p10 ${s.p10.toFixed(2)}  p50 ${s.p50.toFixed(2)}  p90 ${s.p90.toFixed(2)} min | zone ${s.zoneMean.toFixed(1)} | 2nd wind ${(s.second * 100).toFixed(0)}% | <1 ${(s.buckets[0] * 100).toFixed(0)}% 1-3 ${(s.buckets[1] * 100).toFixed(0)}% 3-6 ${(s.buckets[2] * 100).toFixed(0)}% 6-10 ${(s.buckets[3] * 100).toFixed(0)}% 10+ ${(s.buckets[4] * 100).toFixed(0)}%`;

// try to read the constants the workers actually wrote (best effort; prints what it found)
export function fromCode() {
  const K = Object.assign({}, CONTRACT), found = []; if (!exists('game/ls.js')) return { K, found };
  const src = read('game/ls.js') + (exists('game/runmeta.js') ? read('game/runmeta.js') : '');
  const m1 = /light:\s*([\d.]+)/.exec(src.slice(src.indexOf('RUN ='))); if (m1) { K.start = +m1[1]; found.push('start ' + K.start); }
  const m2 = /clamp\(\s*([\d.]+)\s*\+\s*([\d.]+)\s*\*\s*\w+\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/.exec(src); if (m2) { K.refA = +m2[1]; K.refB = +m2[2]; K.refMin = +m2[3]; K.refMax = +m2[4]; found.push(`refill clamp(${K.refA}+${K.refB}n,${K.refMin},${K.refMax})`); }
  const m3 = /lightMax:\s*([\d.]+)/.exec(src); if (m3) { K.cap = +m3[1]; found.push('cap ' + K.cap); }
  return { K, found };
}

const PS = (k, all) => all.filter(p => p.target != null);
export function score(K, N, o = {}) { // squared log error of first-run medians vs targets
  let e = 0; const r = {}; for (const P of PS(0, PROFILES)) { const s = simulate(K, P, N, Object.assign({ first: 1, dt: .5 }, o)); r[P.id] = s.p50; e += Math.log(s.p50 / P.target) ** 2; } return { e, r }; }

// ---------------------------------------------------------------- CLI
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
if (import.meta.url === 'file://' + process.argv[1]) {
  const N = +arg('runs', 2000); let K = Object.assign({}, CONTRACT);
  if (arg('fromcode', false)) { const f = fromCode(); K = f.K; console.log('constants read from code: ' + (f.found.join(', ') || 'none found, using the contract')); }
  if (arg('const', false)) Object.assign(K, JSON.parse(arg('const')));
  const gifts = !!arg('gifts', false);
  console.log('constants:', JSON.stringify(K));
  for (const [title, o] of [['first run (drain x0.7)', { first: 1 }], ['later runs (no first-run bonus, no perks)', {}], ...(gifts ? [['first run + light gifts', { first: 1, gifts: 1 }], ['later runs + light gifts + one +5 s perk', { gifts: 1, perkStart: 5 }]] : [])]) {
    console.log(`\n== ${title}, ${N} runs per profile`);
    for (const P of PROFILES) { const s = simulate(K, P, N, o); console.log(`${P.id.padEnd(12)} ${fmt(s)}${P.target ? `  [target ~${P.target}]` : ''}`); } }
  if (!arg('notune', false)) {
    console.log('\n== tuning search (first-run medians vs targets novice 2 / typical 3 / skilled 6 / greedyShort 3; 400 runs per point)');
    const grid = []; for (const start of [60, 75, 90]) for (const refA of [2, 3, 4]) for (const refB of [.4, .5, .6, .7]) for (const drainZ of [.1, .15, .2, .25]) for (const first of [.7, .8, .9])
      grid.push(Object.assign({}, CONTRACT, { start, refA, refB, drainZ, first }));
    const sc = grid.map(k => ({ k, ...score(k, 400) })).sort((a, b) => a.e - b.e);
    for (const s of sc.slice(0, 6)) console.log(`err ${s.e.toFixed(3)}  start ${s.k.start} refill clamp(${s.k.refA}+${s.k.refB}n,4,25) drainZ ${s.k.drainZ} first x${s.k.first}  -> ` + Object.entries(s.r).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', '));
    const c = score(CONTRACT, 400); console.log(`contract: err ${c.e.toFixed(3)} -> ` + Object.entries(c.r).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', '));
    const best = sc[0].k; console.log(`\n== best point re-run with ${N} runs`);
    for (const [title, o] of [['first run', { first: 1 }], ['later runs', {}]]) { console.log(title); for (const P of PROFILES) console.log(`  ${P.id.padEnd(12)} ${fmt(simulate(best, P, N, o))}`); }
  }
}
