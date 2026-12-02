// Tide Run light-meter harness: cuts the `// --light--` block (LIGHT table, lightGain, lightDrain, fallbackBeat) out of game/ls.js and
// simulates run lengths for a few player profiles, so the balance can be checked without a GPU.
//   node tools/tiderun/harness.js            table for the built-in profiles (run 1 ever and a later run)
//   node tools/tiderun/harness.js --trace    also a per-zone breakdown (time, drain/s, refill/s) for each profile
// Model: the tail grows linearly between cash-ins to `tail` fish; a cash-in every `every` s (every `gold`-th ring is gold); speed
// v = base + 0.25·min(n, 40) (the manta: base 15); beats and zones from the distance swum (fallbackBeat: no road.js); grazes add
// LIGHT.graze; Last light (once, tail >= swTail at zero) survives if the next cash-in is due within LIGHT.swT s.
// Run 1 ever: no drain until the first cash-in or LIGHT.hold s, then drain × LIGHT.first.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../game/ls.js'), 'utf8');
const blk = src.slice(src.indexOf('// --light--'), src.indexOf('// --/light--'));
if (!blk) throw new Error('light block not found in game/ls.js');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const L = new Function('clamp', blk + '\nreturn { LIGHT, lightGain, lightDrain, fallbackBeat };')(clamp);
const MOD = { lightPerCash: 1, drain: 1, restLight: 1 };

const PROFILES = [
  { id: 'idle assist', d: 'hands off: idle assist cashes in ~every 40 s with 6 fish', every: 40, tail: 6, gold: 0, grazes: 0, target: '~2 min (novice)' },
  { id: 'new player', d: 'cash-in every 20 s with 8 fish, 1 in 5 gold', every: 20, tail: 8, gold: 5, grazes: .5, target: '~3 min (typical)' },
  { id: 'skilled', d: 'cash-in every 25 s with 15 fish, 1 in 3 gold, grazes', every: 25, tail: 15, gold: 3, grazes: 2, target: '~6 min (skilled)' },
];

function run(P, first, trace) {
  const dt = .1; let t = 0, light = L.LIGHT.start, dist = 0, n = 0, since = 0, cash = 0, second = 0, grace = -1; const Z = {};
  while (t < 3600) {
    const b = L.fallbackBeat(dist), z = b.zone, zr = Z[z] || (Z[z] = { t: 0, drain: 0, gain: 0 });
    n = P.tail * since / P.every; const v = 15 + .25 * Math.min(n, 40);
    if (grace >= 0) { grace -= dt; if (grace < 0) return { t, z, dist, second, Z }; }
    else if (!(first && !cash && t < L.LIGHT.hold)) { const d = L.lightDrain(light, z, b.beat, 1, first, MOD) * dt; light -= d; zr.drain += d; }
    light += P.grazes / 60 * dt * L.LIGHT.graze; zr.gain += P.grazes / 60 * dt * L.LIGHT.graze;
    since += dt; t += dt; dist += v * dt; zr.t += dt;
    if (since >= P.every) { cash++; const m = P.gold && cash % P.gold === 0 ? 2 : 1, g = L.lightGain(Math.round(P.tail), m, MOD, b.beat === 'rest' || b.beat === 'rest2');
      light = Math.min(L.LIGHT.cap, light + g); zr.gain += g; since = 0; grace = -1; }
    if (light <= 0 && grace < 0) { light = 0;
      if (!second && n >= L.LIGHT.swTail) { second = 1; grace = L.LIGHT.swT; if (P.every - since > L.LIGHT.swT) grace = 0; }  // rescued only if a ring is due in time
      else return { t, z, dist, second, Z }; } }
  return { t, z: L.fallbackBeat(dist).zone, dist, second, Z };
}
const mm = s => (s / 60 | 0) + ':' + String(Math.round(s % 60)).padStart(2, '0');
console.log('LIGHT =', JSON.stringify(L.LIGHT));
console.log('profile'.padEnd(13), 'run 1'.padEnd(8), 'later'.padEnd(8), 'zone'.padEnd(5), 'km'.padEnd(6), 'target');
for (const P of PROFILES) { const a = run(P, 1), b = run(P, 0, process.argv.includes('--trace'));
  console.log(P.id.padEnd(13), mm(a.t).padEnd(8), mm(b.t).padEnd(8), String(b.z).padEnd(5), (b.dist / 1000).toFixed(1).padEnd(6), P.target, ' · ', P.d);
  if (process.argv.includes('--trace')) for (const z in b.Z) { const r = b.Z[z]; console.log('   zone ' + z + ': ' + r.t.toFixed(0) + ' s, drain ' + (r.drain / r.t).toFixed(2) + '/s, refill ' + (r.gain / r.t).toFixed(2) + '/s'); } }
