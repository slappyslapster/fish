// Tide Run verifier B: runs Worker 5's bot suite (tools/tiderun/bots.cjs) with extra start options, without editing it.
//
//   node tools/tiderun/verify/bots_zone.cjs --startzone 3 [--bots auto,steady] [--runs 3] [--nolightloss] [--out DIR] [--report FILE] [...bots.cjs options]
//
// --startzone N: each run starts at the first road point whose ROAD.seg().zone >= N (heading along the road, swim height from ROAD.ahead),
//   by patching runGo() in bots.cjs's temp build (the repo's game files are never touched). Everything else (beats, hazards, light, gifts)
//   then runs as in that zone. The starter line still sits at the origin (run 1 only), so no first-run starter cash-in.
// --startlight S: every run starts with S s of light (coverage: lets runs live through several zone-N peaks).
// --nolightloss: auto runs with ?auto (sun never sets) instead of ?auto&lightloss, for hazard coverage.
// The modified suite source is evaluated in this process with bots.cjs's own __dirname, so its paths and the cave_env.mjs import still resolve.
const fs = require('fs'), path = require('path');
const DIR = path.resolve(__dirname, '..'), FILE = path.join(DIR, 'bots.cjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const ZONE = +arg('startzone', 1), LIGHT0 = +arg('startlight', 0);
let src = fs.readFileSync(FILE, 'utf8');
const sub = (a, b) => { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`bots_zone: anchor found ${n}x in bots.cjs: ${a.slice(0, 80)}`); src = src.replace(a, () => b); };
// 1. a game-side hook at the start of every run (runGo runs once per run, after startRun, before the content streams in)
sub("    ['function startRun() {',", "    ['function runGo() {', 'function runGo() { window.__startTele && window.__startTele();'],\n    ['function startRun() {',");
// 2. the teleport, defined in the page before the harness starts
const tele = `window.__startTele = () => { const N = ${ZONE}; if (${LIGHT0} > 0 && window.__dbg && window.__dbg.RUN) { window.__dbg.RUN.light = ${LIGHT0}; window.__dbg.RUN.lightMax = Math.max(120, ${LIGHT0}); } if (N <= 1) return; const M = window.__M, D = window.__dbg, R = M && M.ROAD, G = D && D.G; if (!R || !G) return;
  let s = 0; for (; s < 60000; s += 25) { const p = R.ahead(0, 0, s), q = p && R.seg(p.x, p.z); if (q && q.zone >= N) break; } s += 15;
  const p = R.ahead(0, 0, s), q = R.seg(p.x, p.z), dir = q && q.dir ? q.dir : [0, 1]; G.x = p.x; G.z = p.z; G.y = Math.min(-12, p.y != null ? p.y : -20); G.yaw = Math.atan2(dir[0], dir[1]); G.aimY = G.yaw; G.aimP = 0; G.vy = 0;
  if (M.TF) for (let k = 0; k < M.TF.length / 3; k++) { M.TF[k * 3] = G.x; M.TF[k * 3 + 1] = G.y; M.TF[k * 3 + 2] = G.z; }
  window.__startAt = { s, zone: q && q.zone, x: Math.round(p.x), z: Math.round(p.z) }; };`;
sub('  await pg.evaluate(cave);\n', '  await pg.evaluate(cave);\n  await pg.evaluate(' + JSON.stringify(tele) + ');\n');
if (arg('nolightloss', false)) sub("(bot === 'auto' ? '&auto&lightloss'", "(bot === 'auto' ? '&auto'");
// 3. a line per run with the dusk/sandfall tallies, so the caller can grep it
sub("    o.runs.forEach((r, i) => fs.writeFileSync(", "    o.runs.forEach((r, i) => { const sc = r.cuts.filter(c => /sandfall/.test(c.cause)), dk = r.dusk || []; console.log(`ZONE" + ZONE + " ${bot} run ${i + 1}: ${mmss(r.len)} ${r.cause} z${r.zone} | dusk spawn ${dk.length} caught ${dk.filter(d => d.caught != null).length} escaped ${dk.filter(d => d.escaped).length} | sandfall scatters ${sc.length} | cuts ${r.cuts.filter(c => !c.scatter).length} | cash ${r.cash.length}`); });\n    o.runs.forEach((r, i) => fs.writeFileSync(");
new Function('require', '__dirname', '__filename', 'module', 'exports', src)(require, DIR, FILE, module, exports);
