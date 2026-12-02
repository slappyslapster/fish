// A headless slice of the game scope: the real seeded helpers and generators extracted from game/ls.js, plus
// game/road.js (and hazards.js) when they exist, run in a Node vm context with small shims for browser-only parts.
// Unknown globals that a module touches at call time are stubbed on demand (`call()` retries) and listed in ctx.__stubbed.
import vm from 'vm';
import { read, exists, fnSrc, stmtSrc } from './extract.mjs';

const LS_FNS = ['farFrom', 'cellRng', 'cellSpot', 'prim', 'primDist', 'caveSystem', 'spikeDist', 'islandAt', 'spot'];
const LS_STMTS = ['const TAU = Math.PI * 2', 'const DIVES =', 'let rs = 1;', 'const CELL = 600', 'const hu =', 'const h3 ='];

export function makeCtx(o = {}) {
  const ls = read('game/ls.js'), meta = read('game/meta.js');
  const day = o.day || { y: 2026, m: 11, d: 2 };
  const parts = [];
  for (const h of LS_STMTS) { const s = stmtSrc(ls, h); if (s) parts.push(s); else parts.push('/* missing: ' + h + ' */'); }
  parts.push(`const DAY = ${JSON.stringify(day)};`, stmtSrc(ls, 'const DSEED =') || 'const DSEED = 12345;');
  parts.push(stmtSrc(meta, 'var SWIM =') || '', 'var SWI = ' + (o.swi | 0) + '; function swim() { return SWIM[SWI]; }');
  // shared world arrays and state (names as in ls.js)
  parts.push(`var PRM = [], MESAS = [], GROT = [], CAVES = [], SPOTS = [], MARKS = [], LMK = [], LMR = [], LMF = [], CSYS = [], ISL = [], JEL = [], RINGS = [], MNT = [], SCH = [], JFIELDS = [];
var TOLD = new Set(), SEEN = new Set(); var nW = 0; var LMA = 0, LMB = 0; var SHIPB = null; var HDI = -1;
var D = Object.assign({}, DIVES[${o.dive ?? 3}], ${JSON.stringify(o.dmix || { run: 1 })});
var G = { x: 0, y: -24, z: 0, yaw: 0, v: 15, n: 0, t: 0, st: 'play', di: ${o.dive ?? 3} };
var RUN = { on: 1, light: 75, lightMax: 120, zone: 1, beat: 'rest', biome: 'open', dist: 0, s: 0, t: 0, gifts: [], second: 0, cashN: 0, cause: '', best: 0, runs: 0 };
var MOD = { catchR: 1, lightPerCash: 1, drain: 1, ringMag: 1, ringRad: 1, streakCap: 4, graze2: 0, cutHalf: 0, looseWin: 1, perFish: 1, cdMul: 1, keyRate: 1, nipBlock: 0, currentRide: 1, inkSight: 0, urchinProof: 0, geyserSurf: 0 };
var A = { hS: (x, z, top) => (typeof __TOP === 'function' ? __TOP(x, z) : D.floor) };
var Q = new Map(); var ROAD = null, HAZ = null, RUNMETA = null;
function landmark() {} function markAt() {} function caveIn() {} function addFish() {} function hint() {} function pop() {} function toast() {} function tone() {}
var SFX = new Proxy({}, { get: () => () => {} });`);
  for (const f of LS_FNS) { const s = fnSrc(ls, f); if (s) parts.push(s); }
  const ctx = { console, Math, Float32Array, Int32Array, Uint32Array, Map, Set, JSON, Object, Array, Number, isFinite, __stubbed: [] };
  vm.createContext(ctx);
  vm.runInContext(parts.join('\n'), ctx, { filename: 'ls-slice.js' });
  for (const f of o.modules || []) if (exists(f)) { let s = read(f); s = s.replace(/^(\s*)(?:let|const) (ROAD|HAZ|RUNMETA)\b/m, '$1$2'); vm.runInContext(s.replace(/^\s*var (ROAD|HAZ|RUNMETA)\b/m, '$1'), ctx, { filename: f }); ctx.__loaded = (ctx.__loaded || []).concat(f); }
  ctx.run = src => vm.runInContext(src, ctx);
  // call an expression; on "X is not defined" stub X as a no-op function returning 0 and retry
  ctx.call = (src, tries = 40) => { for (let k = 0; k < tries; k++) { try { return vm.runInContext(src, ctx); } catch (e) {
    const m = /^(\w+) is not defined/.exec(e.message); if (e instanceof ReferenceError || (m && e.name === 'ReferenceError') || m) { if (!m) throw e; ctx.__stubbed.push(m[1]); vm.runInContext(`var ${m[1]} = function () { return 0; };`, ctx); continue; } throw e; } } throw new Error('too many stubs'); };
  return ctx;
}
