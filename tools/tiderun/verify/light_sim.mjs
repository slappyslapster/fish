// Tide Run verifier B: Monte Carlo run-length simulator for the light meter.
//
// Usage:  node tools/tiderun/verify/light_sim.mjs                 contract constants, 2000 runs per profile, then a tuning search
//         node tools/tiderun/verify/light_sim.mjs --runs 5000 --notune
//         node tools/tiderun/verify/light_sim.mjs --const '{"start":75,"refB":0.5}'   (override constants)
//         node tools/tiderun/verify/light_sim.mjs --gifts                 (also model light-related gift picks)
//         node tools/tiderun/verify/light_sim.mjs --fromcode [--tune] [--const '{...}']   (the merged game's own light block + gifts/perks/hazards, per session run)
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

// ---------------------------------------------------------------- code mode: the merged game's own light block + runmeta gifts/perks + hazards
// Uses `// --light--` ... `// --/light--` from game/ls.js (LIGHT, lightGain, lightDrain, fallbackBeat) exactly as the game runs it, plus:
// run 1 holds the sun until the first cash-in (ls.js runLight); Last Light (tail >= MOD.windTail, LIGHT.swT s, guaranteed ring ~110 m ahead:
// rescued only if 110 m / v fits in swT - 0.5 s, then with the profile's steering chance); gifts (runmeta.js: earned every 3rd cash-in in zone 1,
// 4th in zone 2, then 5th; run 1 one more after 40 s; handed over at the next rest beat; 3 drawn by rarity weight 62/30/8 from the non-hazard,
// non-swimmer pool; light gifts Lantern Heart +.1 lpc, Slow Ember -.075 drain, Sun Pearl +15 s; caps lpcMax/drainMin in lightGain/lightDrain);
// shrine perks (Deep Glow +5 s/level, Rest Rings +10%/level, Last Ember windTail 3, Tide Blessing a free common); murk x2 for P.murk of the
// time from zone 2 (15 s patches); Dusk Front from zone 3 on half the peak beats (caught -> x2 for 15 s, else +3 s at the next rest beat).
export function loadLightBlock(srcText) {
  const src = srcText || read('game/ls.js'), a = src.indexOf('// --light--'), b = src.indexOf('// --/light--'); if (a < 0 || b < 0) return null;
  return new Function('clamp', src.slice(a, b) + '\nreturn { LIGHT, lightGain, lightDrain, fallbackBeat };')(clamp);
}
const GPOOL = [['net', 62], ['lantern', 62], ['magnet', 62], ['wide', 62], ['scatter', 62], ['ember', 30], ['sun', 30], ['streak', 30], ['graze', 30], ['bloom', 8], ['thick', 8], ['comet', 8]];
const GCAP = { lantern: 2, ember: 2, sun: 2, streak: 1, bloom: 1, thick: 1, comet: 1 };
export const CPROF = {  // code-mode behaviour: pickLight = chance to take a light gift when one is offered (otherwise a random pick, like the 8 s auto-pick)
  novice: { pickLight: .33, duskCaught: .6, murk: .05, lastRescue: .6 }, typical: { pickLight: .55, duskCaught: .35, murk: .05, lastRescue: .8 },
  skilled: { pickLight: .7, duskCaught: .1, murk: .03, lastRescue: .95 }, greedyShort: { pickLight: .7, duskCaught: .1, murk: .03, lastRescue: .95 }, greedy: { pickLight: .6, duskCaught: .25, murk: .05, lastRescue: .9 } };
export function runCode(L, P, R, o = {}) {
  const K = L.LIGHT, X = CPROF[P.id] || CPROF.typical, pk = o.perks || {}, dt = .25;
  const mod = { lightPerCash: 1, drain: 1, restLight: 1 + .1 * (pk.ring || 0), windTail: pk.wind ? 3 : 5 }, stk = {};
  let light = K.start + (K.perkS ?? 10) * (pk.light || 0), t = 0, dist = 0, n = 0, since = 0, cash = 0, second = 0, grace = -1, earned = 0, freeGot = 0, prevBeat = 'rest', duskT = 0, duskBonus = 0, murkT = 0;
  let next = gamma(R, P.interval, .5), want = Math.max(1, gamma(R, P.tail, .35)), rate = want / next;
  const giveGift = () => { const pool = GPOOL.filter(([id]) => (stk[id] || 0) < (GCAP[id] || 2)), out = [];
    while (out.length < 3 && pool.length) { let tw = 0; for (const g of pool) tw += g[1]; let q = R() * tw, i = 0; while (i < pool.length - 1 && (q -= pool[i][1]) > 0) i++; out.push(pool[i][0]); pool.splice(i, 1); }
    const lightG = out.filter(id => id === 'lantern' || id === 'ember' || id === 'sun'); let pick = out[Math.floor(R() * out.length)];
    if (lightG.length && R() < X.pickLight) pick = lightG.includes('sun') && light < 45 ? 'sun' : lightG[Math.floor(R() * lightG.length)];
    stk[pick] = (stk[pick] || 0) + 1; if (pick === 'lantern') mod.lightPerCash += .1; if (pick === 'ember') mod.drain -= .075; if (pick === 'sun') light = Math.min(K.cap, light + 15); };
  if (pk.gift) { const c = ['net', 'lantern', 'magnet', 'wide', 'scatter'][Math.floor(R() * 5)]; stk[c] = 1; if (c === 'lantern') mod.lightPerCash += .1; }
  while (t < 3600) {
    const b = L.fallbackBeat(dist), zone = b.zone, rest = b.beat === 'rest' || b.beat === 'rest2';
    if (b.beat !== prevBeat) { if (rest) { if (duskBonus) { light = Math.min(K.cap, light + 3); duskBonus = 0; } if (o.gifts !== false) while (earned > 0) { earned--; giveGift(); } }
      if (zone >= 3 && b.beat.startsWith('peak') && R() < .5) { if (R() < X.duskCaught) duskT = 15; else duskBonus = 1; } prevBeat = b.beat; }
    if (zone >= 2 && murkT <= 0 && R() < X.murk * dt / 15) murkT = 15;
    const haz = (duskT > 0 ? 2 : 1) * (murkT > 0 ? 2 : 1); if (duskT > 0) duskT -= dt; if (murkT > 0) murkT -= dt;
    if (o.first && !freeGot && t >= 40) { freeGot = 1; earned++; }
    if (grace >= 0) { grace -= dt; if (grace < 0) return { T: t, dist, zone, cause: 'light (last light missed)', second }; }
    else if (!(o.first && !cash && t < (K.hold ?? 1e9))) light -= L.lightDrain(light, zone, b.beat, haz, !!o.first, mod) * dt;
    n += rate * dt; since += dt;
    if (R() < P.cuts / 60 * dt) n = Math.floor(n * R() * .7);
    if (R() < P.grazes / 60 * dt) light = Math.min(K.cap, light + K.graze);
    if (since >= next) { const k = Math.floor(n), gold = R() < P.gold; if (k > 0) { light = Math.min(K.cap, light + L.lightGain(k, gold ? 2 : 1, mod, rest)); cash++; grace = -1;
        const every = zone === 1 ? 3 : zone === 2 ? 4 : 5; if (cash % every === 0) earned++; }
      n = 0; since = 0; next = gamma(R, P.interval, .5); want = Math.max(1, gamma(R, P.tail, .35)); rate = want / next; }
    if (light <= 0 && grace < 0) { light = 0;
      if (!second && Math.floor(n) >= mod.windTail) { second = 1; grace = K.swT; const v = P.base + .25 * Math.min(n, 40);
        const dR = Math.min(110, .7 * v * K.swT); if (next - since > K.swT && dR / v <= K.swT - .5 && R() < X.lastRescue) next = since + dR / v; }
      else return { T: t, dist, zone, cause: 'light', second }; }
    dist += (P.base + .25 * Math.min(n, 40)) * dt; t += dt; }
  return { T: t, dist, zone: L.fallbackBeat(dist).zone, cause: 'cap', second };
}
export function simCode(L, P, N, o = {}) { const R = rng(o.seed || 777), T = []; for (let i = 0; i < N; i++) T.push(runCode(L, P, R, o).T / 60); T.sort((a, b) => a - b);
  const q = p => T[Math.min(T.length - 1, Math.floor(p * T.length))]; return { p10: q(.1), p50: q(.5), p90: q(.9), mean: T.reduce((a, b) => a + b, 0) / N }; }
// a session: run 1 (first ever, no perks), then a perk bought between runs (Deep Glow 1, + Rest Rings 1, + Deep Glow 2)
export const SESSION = [{ first: 1, perks: {} }, { perks: { light: 1 } }, { perks: { light: 1, ring: 1 } }, { perks: { light: 2, ring: 1 } }];
const mmss = m => { const s = Math.round(m * 60); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
export function sessionTable(L, N, label) { console.log(`\n== ${label}\nLIGHT ${JSON.stringify(L.LIGHT)}`); console.log('profile       run1      run2      run3      run4      (medians; run 1 p10-p90)');
  const out = {}; for (const P of PROFILES) { const r = SESSION.map(o => simCode(L, P, N, o)); out[P.id] = r.map(x => x.p50); console.log(`${P.id.padEnd(13)} ${r.map(x => mmss(x.p50).padEnd(9)).join(' ')} (${mmss(r[0].p10)}-${mmss(r[0].p90)})${P.target ? '  target ~' + P.target : ''}`); } return out; }

// ---------------------------------------------------------------- CLI
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
if (import.meta.url === 'file://' + process.argv[1]) {
  const N = +arg('runs', 2000); let K = Object.assign({}, CONTRACT);
  if (arg('fromcode', false)) { const L = loadLightBlock(); if (!L) { console.log('FAIL: no // --light-- block in game/ls.js'); process.exit(1); }
    if (arg('const', false)) Object.assign(L.LIGHT, JSON.parse(arg('const')));
    sessionTable(L, N, 'merged code (game/ls.js light block + runmeta gifts/perks + murk/Dusk Front)');
    if (arg('tune', false)) { console.log('\n== tuning search on the code model (run 1: typical 3:00-3:30, novice ~2, skilled ~5-6; run 2 must not be shorter than run 1)'); const res = [];
      for (const start of [60, 70, 80, 90]) for (const first of [.8, .9, 1]) for (const refA of [2, 3]) for (const refB of [.5, .6]) for (const drainZ of [.2, .25]) { const L2 = loadLightBlock(); Object.assign(L2.LIGHT, { start, first, refA, refB, drainZ });
        const r = {}; let e = 0; for (const P of PROFILES.filter(p => p.target)) { const a = simCode(L2, P, 300, SESSION[0]).p50, b = simCode(L2, P, 300, SESSION[1]).p50; r[P.id] = [a, b]; const tg = P.id === 'typical' ? 3.25 : P.target; e += Math.log(a / tg) ** 2 + 2 * Math.max(0, Math.log(a / b)) ** 2; }
        res.push({ k: { start, first, refA, refB, drainZ }, e, r }); }
      res.sort((a, b) => a.e - b.e); for (const x of res.slice(0, 6)) console.log(`err ${x.e.toFixed(3)} ${JSON.stringify(x.k)} -> ` + Object.entries(x.r).map(([k, v]) => `${k} ${mmss(v[0])}/${mmss(v[1])}`).join(', '));
      const L3 = loadLightBlock(); Object.assign(L3.LIGHT, res[0].k); sessionTable(L3, N, 'best point'); }
    process.exit(0); }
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
