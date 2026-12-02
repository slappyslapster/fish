// Tide Run verifier B: U-turn clearance in every Tide Road chamber for a range of turn radii (tail, MOD.perFish cap, Dash),
// plus a synthetic sweep of chamber R at a fixed V/R. Clearance is the renderer's SDF value (what the game's push-out sees).
// Usage: node tools/tiderun/verify/chamber_probe.mjs [--seed 1] [--km 12]
import { makeCtx } from './lib/gamectx.mjs';
import { rock, uTurnIn, graph } from './cave_env.mjs';
import { speedOf, rtOf } from './model.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const cases = [['Sailfin n12', { swi: 2, n: 12 }], ['Sailfin n28', { swi: 2, n: 28 }], ['Sailfin n28 perFish1.15', { swi: 2, n: 28, perMul: 1.15 }], ['Sailfin n36', { swi: 2, n: 36 }],
  ['Sailfin n40 perFish1.15 (= Dash Rt 24)', { swi: 2, n: 40, perMul: 1.15 }], ['Manta n40', { swi: 0, n: 40 }], ['Shellback n40', { swi: 1, n: 40 }]];
const rtC = P => rtOf(speedOf(P.swi, P.n, P.perMul), P.swi);
const ctx = makeCtx({ dmix: { run: 1 }, modules: ['game/road.js'] });
ctx.call(`ROAD.reset(${+arg('seed', 1)})`); const seen = new Map();
for (let s = 0; s <= +arg('km', 12) * 1000; s += 300) { const p = s ? ctx.call(`ROAD.ahead(0, 0, ${s})`) : { x: 0, z: 0 }; ctx.run('PRM.length=0;MESAS.length=0;CSYS.length=0;SPOTS.length=0;'); ctx.call(`ROAD.build(${p.x}, ${p.z})`);
  for (const C of JSON.parse(JSON.stringify(ctx.run('CSYS')))) seen.set(Math.round(C.x) + ',' + Math.round(C.z), C); }
console.log('chamber (zone R V hl)'.padEnd(26) + cases.map(([n, P]) => `${n} [Rt ${rtC(P).toFixed(1)}]`).join(' | '));
for (const C of seen.values()) { const top = () => C.top ?? -14, sim = { clr: (x, y, z) => rock([C], top, x, y, z) }, g = graph(C, top);
  for (const n of g.nodes) if (n.ch) { const c = n.ch; console.log(`z${C.zone} R${c.R.toFixed(0)} V${c.V.toFixed(0)} hl${c.hl.toFixed(0)}`.padEnd(26) + cases.map(([, P]) => uTurnIn(sim, n.p, c.ax, c.hl, c.R, P).minC.toFixed(2).padStart(8)).join(' ')); } }
// synthetic: one chamber at V/R = .53, hl 0..10, sweep R
console.log('\nsynthetic chamber, V/R .53, hl 8: min SDF clearance of the best U-turn');
for (const R of [24, 28, 31, 34, 36, 40]) { const V = .53 * R, C = { x: 0, y: -38, z: 0, R: R + 20, segs: [[-8, -38, 0, -R, 8, -38, 0, -V]] }, sim = { clr: (x, y, z) => rock([C], () => 0, x, y, z) };
  console.log(`R ${R} V ${V.toFixed(1)}: ` + cases.map(([n, P]) => `Rt ${rtC(P).toFixed(1)}: ${uTurnIn(sim, [0, -38, 0], [1, 0, 0], 8, R, P).minC.toFixed(2)}`).join(', ')); }
