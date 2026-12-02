// Tide Run verifier B: static checks for the merged tree. Prints PASS / FAIL / MANUAL lines; exit code 1 on any FAIL.
//
// Usage:  node tools/tiderun/verify/static_checks.mjs [--base 686b3cb] [--nobuild] [--pre] [--bots [--botruns 2] [--botlist auto,idle,steady,greedy,reverse]]
//   --bots  also run tools/tiderun/bots.cjs (Worker 5's bot playtests) into a temp dir: hard anomaly kinds FAIL, soft ones are MANUAL
//   --base  the commit before Tide Run (Free Swim / dive paths are diffed against it)
//   --pre   pre-merge mode: missing modules (road.js, hazards.js, runmeta.js) and missing Tide Run code are MANUAL, not FAIL
// The build runs in a temporary copy of src/, game/ and build/ (node_modules linked or installed there), so the tree is not touched.
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { ROOT, read, exists, fnSrc, stmtSrc } from './lib/extract.mjs';
import { checkSource } from './model.mjs';
import { makeCtx } from './lib/gamectx.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const BASE = arg('base', '686b3cb'), PRE = !!arg('pre', false);
let nFail = 0, nPass = 0, nMan = 0;
const pass = m => { nPass++; console.log('PASS   ' + m); }, fail = m => { if (PRE) return manual('(pre) ' + m); nFail++; console.log('FAIL   ' + m); }, hardFail = m => { nFail++; console.log('FAIL   ' + m); }, manual = m => { nMan++; console.log('MANUAL ' + m); };
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, Object.assign({ encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, o));
const baseSrc = f => { try { return sh('git', ['-C', ROOT, 'show', BASE + ':' + f]); } catch (e) { return null; } };
const GAME = ['game/ls.js', 'game/meta.js', 'game/ui.js'], MODS = { ROAD: 'game/road.js', HAZ: 'game/hazards.js', RUNMETA: 'game/runmeta.js' };
const ls = process.env.TR_LS ? fs.readFileSync(process.env.TR_LS, 'utf8') : read('game/ls.js'), meta = read('game/meta.js'), ui = read('game/ui.js');

console.log('== 1. syntax');
for (const f of [...GAME, ...Object.values(MODS)]) { if (!exists(f)) { (GAME.includes(f) ? hardFail : fail)(`${f} missing`); continue; }
  try { sh(process.execPath, ['--check', path.join(ROOT, f)]); pass(`node --check ${f}`); } catch (e) { hardFail(`node --check ${f}: ${(e.stderr || e.message).split('\n').slice(0, 4).join(' | ')}`); } }

console.log('\n== 2. build (temporary copy)');
if (!arg('nobuild', false)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tiderun-build-'));
  for (const d of ['src', 'game', 'build']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true, filter: s => !s.includes('node_modules') });
  const nm = path.join(ROOT, 'build/node_modules'); try { if (fs.existsSync(nm)) fs.symlinkSync(nm, path.join(tmp, 'build/node_modules')); else sh('npm', ['install', '--no-audit', '--no-fund'], { cwd: path.join(tmp, 'build') }); } catch (e) { hardFail('npm install for the build: ' + e.message.split('\n')[0]); }
  for (const [flag, out] of [[null, 'dist/stream.html'], ['--dev', 'dist/stream.html'], ['--test', 'dist/stream_test.html']]) {
    try { const r = sh(process.execPath, [path.join(tmp, 'build/build_ls.mjs'), ...(flag ? [flag] : [])], { cwd: tmp }); const html = fs.readFileSync(path.join(tmp, out), 'utf8');
      const game = html.match(/<script>([\s\S]*?)<\/script><script type=module>/); let ok = !!game; try { if (game) new vm.Script(game[1]); } catch (e) { ok = false; hardFail(`build ${flag || '(min)'}: the inlined game script does not parse: ${e.message}`); }
      const left = ['/*UI*/', '/*META*/', '/*ROAD*/', '/*HAZ*/', '/*RUNMETA*/'].filter(m => game && game[1].includes(m));
      if (ok) pass(`build ${flag || '(minified)'}: ${r.trim()}`);
      if (flag === '--dev') { if (left.length) fail(`markers not replaced in the dev build: ${left.join(' ')}`); else pass('all inline markers replaced (/*UI*/ /*META*/ /*ROAD*/ /*HAZ*/ /*RUNMETA*/)');
        for (const [k, f] of Object.entries(MODS)) if (exists(f)) { if (game[1].includes(read(f).slice(0, 200))) pass(`${f} is inlined`); else fail(`${f} exists but its text is not in the dev build`); } }
    } catch (e) { hardFail(`build ${flag || '(min)'}: ${(e.stderr || e.message).split('\n').slice(0, 3).join(' | ')}`); } }
  fs.rmSync(tmp, { recursive: true, force: true });
} else manual('build skipped (--nobuild)');

console.log('\n== 3. CrazyGames gameplay events: cgTick behaviour');
{ const src = fnSrc(ls, 'cgTick'); if (!src) hardFail('cgTick() not found');
  else { const calls = [], ctx = { G: { st: 'menu' }, CG: { play: false }, cg: e => calls.push(e) }; vm.createContext(ctx); vm.runInContext(src, ctx);
    const seq = ['load', 'play', 'gift', 'play', 'runover', 'play', 'runover', 'menu', 'play', 'pause', 'play', 'gift', 'runover', 'pause'], log = [];
    let prev = 'menu'; for (const st of seq) { calls.length = 0; ctx.G.st = st; vm.runInContext('cgTick()', ctx); log.push([prev, st, calls.slice()]); prev = st; }
    // invariant: CrazyGames "gameplay" is on in play/gift/runover and off in menu/pause/load/intro, with no duplicate events
    const on = st => st === 'play' || st === 'gift' || st === 'runover'; let cur = false; const wrong = [], dup = [];
    for (const [a, b, c] of log) { for (const e of c) { const v = e === 'gameplayStart'; if (v === cur) dup.push(a + '->' + b + ' ' + e); cur = v; } if (cur !== on(b)) wrong.push(`${a}->${b} (gameplay ${cur ? 'on' : 'off'})`); }
    const stopRun = log.filter(([, b, c]) => (b === 'runover' || b === 'gift') && c.includes('gameplayStop'));
    if (stopRun.length) fail(`cgTick sends gameplayStop on ${stopRun.map(([a, b]) => a + '->' + b).join(', ')} (contract: never for runover/gift)`); else pass('cgTick never sends gameplayStop entering runover or gift');
    if (wrong.length) fail('gameplay state wrong after ' + wrong.join(', ')); else pass('gameplay on in play/gift/runover, off in menu/pause/load (incl. runover->menu)');
    if (dup.length) fail('duplicate gameplay events: ' + dup.join(', ')); else pass('no duplicate gameplayStart/Stop');
    // only the menu exit (not the Retry overlay) may call cg('gameplayStop') directly
    const direct = [...(ls + meta).matchAll(/cg\(\s*'gameplayStop'\s*\)/g)].length; if (direct) manual(`${direct} direct cg('gameplayStop') call(s): confirm each is on the "Main menu" path, never on light-out/Retry`); } }

console.log('\n== 4. D.free branches (Tide Run is free:1, run:1, so it takes every D.free branch unless it checks D.run)');
{ const base = baseSrc('game/ls.js') || '';
  for (const [f, src] of [['game/ls.js', ls], ['game/meta.js', meta], ['game/ui.js', ui]]) { const baseLines = new Set((baseSrc(f) || '').split('\n').map(s => s.trim())); src.split('\n').forEach((L, i) => { if (!/D\.free/.test(L)) return;
    const snip = L.trim().slice(0, 110), hasRun = /D\.run|RUN\.on/.test(L);
    if (hasRun) pass(`${f}:${i + 1} D.free with D.run: ${snip}`); else if (baseLines.has(L.trim())) manual(`${f}:${i + 1} unchanged D.free branch, Tide Run takes it: ${snip}`); else manual(`${f}:${i + 1} new/changed D.free line without D.run: ${snip}`); }); }
  const vio = /G\.violet\s*=([^;]*);/.exec(fnSrc(ls, 'step') || ''); if (vio && /D\.free/.test(vio[1]) && !/D\.run/.test(vio[1])) fail('step(): G.violet is still forced on by D.free, so jellies never cut in Tide Run'); else if (vio) pass('step(): G.violet override handles D.run');
  const pop = fnSrc(ls, 'populate') || ''; if (/if \(D\.free\) \{ SCH\.length = 0; freeJellies\(G\.x, G\.z\); return; \}/.test(pop)) fail('populate(): still returns early for every D.free dive (no fish/rings in Tide Run)'); else pass('populate(): the D.free early return was changed');
  const fs0 = stmtSrc(ls, 'const DIVES ='), runE = fs0 && /run:\s*1/.test(fs0); if (runE) pass('DIVES has a run: 1 entry'); else fail('no DIVES entry with run: 1');
  const ent = fs0 ? fs0.split('\n').filter(l => /^\s*\{ n: /.test(l)) : [], bent = (stmtSrc(base, 'const DIVES =') || '').split('\n').filter(l => /^\s*\{ n: /.test(l));
  bent.forEach((b, k) => { if (ent[k] === b) pass(`DIVES[${k}] (${(/n: '([^']*)'/.exec(b) || [])[1]}) unchanged`); else if (ent.includes(b)) manual(`DIVES[${k}] moved to index ${ent.indexOf(b)}: check every DIVES[3]/G.di === 3 / META.hs[3] use`); else fail(`DIVES[${k}] (${(/n: '([^']*)'/.exec(b) || [])[1]}) changed: the three dives and Free Swim must stay as they are`); });
  const fsw = ent.find(l => /Free Swim/.test(l)); if (fsw && /run:/.test(fsw)) fail('the Free Swim entry carries run:'); }

console.log('\n== 5. capacities');
{ const m = /const MAXW = (\d+), MAXT = \d+, MAXL = \d+, NR = (\d+), MAXJ = (\d+)/.exec(ls); if (m && +m[1] === 800 && +m[2] === 40 && +m[3] === 40) pass('MAXW 800, NR 40 (39 ring slots), MAXJ 40'); else fail('fish/ring/jelly capacities changed: ' + (m ? m[0] : 'MAXW line not found'));
  const st = read('src/stream.src.html');
  if (/cav:array<vec4f,192>,cvh:array<vec4f,8>,cvn:vec4f,cvr:array<vec4f,8>/.test(st) && /SPF\.set\(cv\.slice\(0,768\),2340\)/.test(st)) pass('renderer cave table: 96 segments, 8 systems'); else fail('renderer cave table changed (cav 192 vec4 / cvh 8 / slice 768)');
  if (/prm:array<vec4f,512>/.test(st)) pass('renderer prim table: 256 prims (prm 512 vec4)'); else manual('prm table size changed');
  const caps = [...ls.matchAll(/ns > 96|CSYS\.length > 8/g)].length; if (caps >= 2) pass('buildEndless trims CSYS to 8 systems / 96 segments'); else fail('CSYS 8/96 trim missing in ls.js');
  if (exists(MODS.ROAD)) { const r = read(MODS.ROAD); if (/96/.test(r)) pass('road.js mentions the 96-segment budget'); else manual('road.js has no explicit 96-segment cap: run cave_env.mjs --road (capacity line)'); }
  if (/MAXH\s*=\s*320/.test(ls)) pass('MAXH = 320 hazard sprite slots'); else fail('MAXH = 320 hazard sprite slots not found');
  const prmPush = [...ls.matchAll(/PRM\.length\s*>\s*(\d+)|PRM\.length\s*<\s*(\d+)/g)]; if (prmPush.length) pass('PRM count is bounded somewhere in ls.js'); else manual('no explicit PRM <= 256 bound: road set pieces + landmarks must stay under 256 prims (renderer prm table)'); }

console.log('\n== 6. module null guards (ls.js must run with ROAD/HAZ/RUNMETA = null)');
for (const [f, src] of [['game/ls.js', ls], ['game/meta.js', meta], ['game/ui.js', ui]]) {
  const L = src.split('\n');
  for (const k of Object.keys(MODS)) { let uses = 0, bad = [];
    L.forEach((line, i) => { const re = new RegExp('\\b' + k + '\\.(\\w+)', 'g'); let m; while ((m = re.exec(line))) { uses++; const before = line.slice(0, m.index), ctx3 = L.slice(Math.max(0, i - 3), i).join('\n') + '\n' + before;
      if (new RegExp('\\b' + k + '\\s*&&|\\bif\\s*\\(\\s*!?' + k + '\\b|\\b' + k + '\\s*\\?|\\b' + k + '\\s*!=|' + k + '\\s*\\?\\.').test(ctx3) || line.includes(k + '?.')) continue; bad.push(i + 1); } });
    if (!uses) { if (f === 'game/ls.js') (PRE ? manual : fail)(`${f} never calls ${k}`); continue; }
    if (bad.length) fail(`${f}: ${bad.length}/${uses} ${k}.x uses without a visible null guard at lines ${[...new Set(bad)].slice(0, 12).join(', ')}`); else pass(`${f}: all ${uses} ${k}.x uses are guarded`); } }
for (const [k, f] of Object.entries(MODS)) { const stub = new RegExp('var ' + k + '\\s*=\\s*null'); if (!stub.test(ls) && !exists(f)) fail(`no "var ${k} = null" stub and no ${f}`); }

console.log('\n== 7. module shapes (contract)');
{ const want = { ROAD: ['reset', 'build', 'seg', 'spots', 'ahead', 'gmap', 'rtExp'], HAZ: ['reset', 'build', 'step', 'push', 'dist', 'lightMul', 'fill', 'near'], RUNMETA: ['reset', 'onEvent', 'wantOffer', 'offer', 'hudHTML', 'endHTML', 'shrineHTML', 'shrineBind', 'css'] };
  for (const [k, f] of Object.entries(MODS)) { if (!exists(f)) { fail(`${f} missing`); continue; }
    try { const ctx = makeCtx({ modules: [f] }); const o = ctx.run(k); if (!o) { fail(`${f} leaves ${k} null`); continue; } const miss = want[k].filter(m => !(m in o)); if (miss.length) fail(`${k} lacks ${miss.join(', ')}`); else pass(`${k} has ${want[k].join(', ')}`);
      if (/G\.st\s*=\s*'runover'|endRun\(|runEnd\(/.test(read(f)) && k === 'HAZ') fail('hazards.js ends a run directly (contract: only the light ends a run)'); }
    catch (e) { fail(`${f} does not load in the headless context: ${e.message}`); } }
  for (const [name, keys] of [['RUN', ['on', 'light', 'lightMax', 'zone', 'beat', 'biome', 'dist', 's', 't', 'gifts', 'second', 'cashN', 'cause', 'best', 'runs']], ['MOD', ['catchR', 'lightPerCash', 'drain', 'ringMag', 'ringRad', 'streakCap', 'graze2', 'cutHalf', 'looseWin', 'perFish', 'cdMul', 'keyRate', 'nipBlock', 'currentRide', 'inkSight', 'urchinProof', 'geyserSurf']]]) {
    const s = stmtSrc(ls, 'var ' + name + ' ='); if (!s) { fail(`var ${name} = {...} not in ls.js`); continue; } const miss = keys.filter(k => !new RegExp('\\b' + k + '\\s*:').test(s)); if (miss.length) fail(`${name} lacks ${miss.join(', ')}`); else pass(`${name} has every contract field`); } }

console.log('\n== 8. movement model still matches step() (envelope maths)');
{ const c = checkSource(); for (const x of c.checks) (x.ok ? pass : hardFail)(`step() ${x.name}${x.line ? ' (l.' + x.line + ')' : ''}`);
  if (c.extra.length) manual(`step() now references ${c.extra.join(', ')}: MOD.perFish > 1 raises v and so Rt; HAZ.push adds speed: re-run cave_env.mjs with the worst case`); }

console.log('\n== 9. handcrafted dives and Free Swim: functions changed since ' + BASE);
{ const base = baseSrc('game/ls.js'); if (!base) manual(`cannot read ${BASE}:game/ls.js`); else {
  const names = [...base.matchAll(/(?:^|\n)\s*(?:async\s+)?function\s+(\w+)\s*\(/g)].map(m => m[1]); const changed = [], gone = [];
  for (const n of new Set(names)) { const a = fnSrc(base, n), b = fnSrc(ls, n); if (!b) gone.push(n); else if (a !== b) changed.push(n); }
  if (gone.length) fail('functions removed from ls.js: ' + gone.join(', '));
  const frozen = ['diveCaves', 'caveSystem', 'caveHt', 'htAt', 'findMouth', 'landmark', 'caveIn', 'whaleSpawn', 'checkComplete', 'ringFilled'];
  for (const n of frozen) if (changed.includes(n)) fail(`${n}() changed: dives / Free Swim generator code is meant to be untouched`); else if (names.includes(n)) pass(`${n}() unchanged`);
  const rest = changed.filter(n => !frozen.includes(n)); if (rest.length) manual(`changed functions to review for the dive/Free Swim paths (each change should be behind D.run): ${rest.join(', ')}`);
  for (const n of rest) { const b = fnSrc(ls, n); if (!/D\.run|RUN\.|ROAD|HAZ|RUNMETA|MOD\./.test(b)) manual(`  ${n}() changed but mentions none of D.run/RUN/MOD/ROAD/HAZ/RUNMETA`); }
  if ((stmtSrc(base, 'const CAVE_HT =') || '') === (stmtSrc(ls, 'const CAVE_HT =') || '')) pass('CAVE_HT unchanged'); else fail('CAVE_HT changed'); } }

console.log('\n== 10. WGSL scans (shaders compile only on a GPU; these catch the known pitfalls by reading)');
{ // every WGSL template: ls.js `const WG = \`...\``, stream.src.html `/*wgsl*/\`...\``
  const shaders = []; { const m = /const WG = `([\s\S]*?)`;/.exec(ls); if (m) shaders.push(['game/ls.js WG', m[1]]); }
  for (const m of read('src/stream.src.html').matchAll(/\/\*wgsl\*\/`([^`]*)`/g)) shaders.push(['stream.src.html', m[1]]);
  const vec3s = new Set(['SV']);  // module-level vec3 constants whose use as a scalar is a type error
  for (const [, w] of shaders) for (const m of w.matchAll(/const (\w+)\s*=\s*vec3f\(/g)) vec3s.add(m[1]);
  const v3re = new RegExp('\\b(' + [...vec3s].join('|') + ')\\b(?!\\s*\\.[xyzrgb])');
  const splitArgs = s => { const out = []; let d = 0, a = ''; for (const c of s) { if ('([{'.includes(c)) d++; if (')]}'.includes(c)) d--; if (c === ',' && d === 0) { out.push(a); a = ''; } else a += c; } out.push(a); return out; };
  let bad = [], bad2 = [], kinds = [];
  for (const [name, w] of shaders) {
    // functions: per function, which `let/var` names are vec3 because they hold an unswizzled vec3 constant (e.g. let al = ...*exp(-SV*d))
    for (const fm of w.matchAll(/fn (\w+)\([^)]*\)[^{]*\{/g)) { const body = w.slice(fm.index, w.indexOf('{', fm.index) >= 0 ? (() => { let d = 0, i = w.indexOf('{', fm.index); for (; i < w.length; i++) { if (w[i] === '{') d++; else if (w[i] === '}' && --d === 0) break; } return i + 1; })() : fm.index);
      const v3 = new Set(); for (const lm of body.matchAll(/\b(?:let|var) (\w+)\s*=([^;]*);/g)) if (v3re.test(lm[2]) && !/^\s*(?:dot|length|distance)\(/.test(lm[2])) v3.add(lm[1]);
      for (let i = body.indexOf('vec4f('); i >= 0; i = body.indexOf('vec4f(', i + 1)) { let d = 0, j = i + 5; for (; j < body.length; j++) { if (body[j] === '(') d++; else if (body[j] === ')' && --d === 0) break; }
        const args = splitArgs(body.slice(i + 6, j)); if (args.length !== 2) continue; const a2 = args[1];
        // vec4f(rgb, alpha): the alpha must be scalar
        if (v3re.test(a2)) bad.push(`${name} fn ${fm[1]}: vec4f(…, ${a2.trim().slice(0, 50)}) uses a vec3 constant without a swizzle`);
        else for (const v of v3) if (new RegExp('\\b' + v + '\\b(?!\\s*\\.[xyzrgb])').test(a2)) bad.push(`${name} fn ${fm[1]}: vec4f(…, ${a2.trim().slice(0, 50)}) alpha uses ${v}, which is vec3 (built from ${[...vec3s].join('/')})`); }
      // sprite kinds compared with >= on an interpolated (non-flat) varying: k = 12 can arrive as 11.9999
      if (/let k=i\.col\.w;/.test(body)) for (const km of body.matchAll(/k>=(\d+)\.(?![\d])/g)) kinds.push(`${name} fn ${fm[1]}: k>=${km[1]}.`); } }
  if (bad.length) for (const b of bad) hardFail('WGSL ' + b); else pass(`WGSL: no vec4f(rgb, alpha) with a vec3 alpha (${[...vec3s].join(', ')} checked)`);
  if (kinds.length) manual(`sprite kind tests on an interpolated varying (col.w is not @interpolate(flat)); integer thresholds can misfire by 1 ulp, prefer k>N.5: ${kinds.slice(0, 8).join(' | ')}${kinds.length > 8 ? ' …' : ''}`); }

console.log('\n== 12. Riptide (rush)');
if (!/rush:\s*1/.test(stmtSrc(ls, 'const DIVES =') || '')) manual('no DIVES entry with rush: 1 (Riptide not in this tree)');
else {
  const rf = ['rushTick', 'rushHit', 'rushBank', 'rushOver', 'rushHud', 'rushSp', 'rushV', 'rushPilot', 'rushDir'], reads = [];
  for (const f of rf) { const s = fnSrc(ls, f); if (!s) { manual(`${f}() not found`); continue; } if (/RUN\.light|lightDrain|lightGain|lastLight|LIGHT\./.test(s)) reads.push(f); }
  if (reads.length) fail('Riptide reads the light meter in ' + reads.join(', ')); else pass('Riptide functions never touch the light meter (RUN.light / LIGHT / lightDrain / lastLight)');
  if (/if \(D\.rush\) rushTick\(dt\); else runLight\(dt\);/.test(ls)) pass('the sim calls rushTick instead of runLight in Riptide'); else fail('runLight is not exclusive of rushTick');
  const cgt = fnSrc(ls, 'cgTick') || ''; if (cgt === "function cgTick() { const p = G.st === 'play' || G.st === 'gift' || G.st === 'runover' || (G.st === 'intro' && G.keepCG); if (p !== CG.play) { CG.play = p; cg(p ? 'gameplayStart' : 'gameplayStop'); } }") pass('cgTick unchanged since Tide Run'); else manual('cgTick changed since the Tide Run version: re-read it');
  const mc = fnSrc(meta, 'metaCloud') || '', md = fnSrc(meta, 'metaDefault') || '', ml = fnSrc(meta, 'metaLoad') || '';
  if (/for \(let i = 0; i < 6; i\+\+\) \{[^}]*const key/.test(mc) && /hs: \[\[\], \[\], \[\], \[\], \[\], \[\]\]/.test(md) && /m\.hs\.length < 6/.test(ml)) pass('META.hs has 6 tables: default, load padding and cloud merge cover hs[5] (Riptide)'); else fail('META.hs[5]: default / load padding / cloud merge not all at 6 tables');
  if (/hsAdd\(5, /.test(ls) && /RSHI = DIVES\.findIndex\(d => d\.rush\)/.test(ls)) pass('Riptide best runs go to META.hs[5]'); else manual('check which META.hs index Riptide writes');
  const sp = fnSrc(ls, 'rushSp') || ''; if (/Math\.min\(swim\(\)\.base \+ RUSH\.gear, rushV\(RUSH\.m\)\)/.test(sp) && /RUSH\.gear \+ 1 <= rushV\(RUSH\.m\)/.test(fnSrc(ls, 'rushTick') || '')) pass('Riptide speed: rushSp() = min(base + gear, rushV(m)); a gear is only added while it fits under rushV'); else fail('rushSp/gear no longer bounded by rushV');
  if (/rushSp\(\) \+ \(G\.dashT > 0 \? 4 : 0\)/.test(fnSrc(ls, 'step') || '')) manual('Dash adds +4 m/s on top of rushV in Riptide (by spec): Rt saturates at 24 m from 27 m/s, so the course still holds at the cap; below the cap Dash widens Rt beyond rtV(vEnv) (rush_fly.mjs flies it)');
  // capacity at speed: the road content of every 3x3 window along 12 km of today's canyon
  if (exists(MODS.ROAD)) { try { const c = makeCtx({ dmix: { run: 1, rush: 1 }, modules: [MODS.ROAD] }); c.call('ROAD.reset(1, { rush: 1 })'); let mp = 0, ms = 0, mn = 0, mf = 0, mr = 0, mj = 0;
      for (let s = 0; s <= 12000; s += 300) { const p = s ? c.call(`ROAD.ahead(0, 0, ${s})`) : { x: 0, z: 0 }; c.run('PRM.length = 0; MESAS.length = 0; CSYS.length = 0; SPOTS.length = 0; GROT.length = 0; CAVES.length = 0; ISL.length = 0;'); c.call(`ROAD.build(${p.x}, ${p.z})`);
        mp = Math.max(mp, c.run('PRM.length')); ms = Math.max(ms, c.run('CSYS.length')); mn = Math.max(mn, c.run('CSYS.reduce((a, C) => a + C.segs.length, 0)'));
        const ci = Math.floor(p.x / 600), cj = Math.floor(p.z / 600); let f = 0, r = 0, j = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const it of c.call(`ROAD.spots(${ci + a}, ${cj + b})`) || []) { if (it.k === 'fish') f += it.pts.length; else if (it.k === 'ring') r++; else if (it.k === 'haz' && it.type === 'jelly') j++; }
        mf = Math.max(mf, f); mr = Math.max(mr, r); mj = Math.max(mj, j); }
      (mp <= 256 ? pass : fail)(`Riptide road prims per window ≤ 256 (max ${mp}; landmarks/generic fill share the rest)`); (ms <= 8 && mn <= 96 ? pass : fail)(`Riptide caves per window: ${ms} systems, ${mn} segments (≤ 8 / 96)`);
      (mf <= 800 ? pass : fail)(`Riptide fish spots per 3x3 window: ${mf} (MAXW 800)`); (mr <= 39 ? pass : fail)(`Riptide rings per 3x3 window: ${mr} (39 slots)`); manual(`Riptide jelly curtains per 3x3 window: up to ${mj} (≤ 21 jellies each; HAZ budgets MAXJ 40 to the curtains ahead)`); }
    catch (e) { manual('Riptide capacity walk failed: ' + e.message); } }
  // leaks: every D.run branch without D.rush also runs in Riptide; every D.rush branch must be inside a run-only path
  const runOnly = ls.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /D\.run/.test(l) && !/D\.rush/.test(l)).map(([n]) => n);
  manual(`${runOnly.length} ls.js lines test D.run without D.rush, so they also run in Riptide (review): ${runOnly.slice(0, 40).join(', ')}${runOnly.length > 40 ? ' …' : ''}`);
  const loose = ls.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /D\.free(?![\w])/.test(l) && !/D\.run|D\.rush/.test(l)).length; if (loose) manual(`${loose} ls.js lines test D.free alone: they run in Free Swim, Tide Run and Riptide alike`);
}

if (arg('bots', false)) { console.log('\n== 11. bot playtests (tools/tiderun/bots.cjs: the real game script, fake renderer, virtual clock)');
  // hard = a player-facing failure the suite measures directly; soft = a pacing/feel signal for a human to read
  const HARD = ['page error', 'inside rock', 'stuck', 'short run', 'dusk catch on road', 'gift during hazard', 'short tell', 'whale body cut', 'fish on hard things', 'starter line through a road ring', 'hint spam'],
    SOFT = ['hint silence', 'arrow points back', 'cut cluster', 'slow first cash-in', 'light jump'];
  if (!exists('tools/tiderun/bots.cjs')) manual('tools/tiderun/bots.cjs not in this tree');
  else { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tiderun-bots-')), rep = path.join(tmp, 'report.md'), runs = String(arg('botruns', 2)), bots = String(arg('botlist', 'auto,idle,steady,greedy,reverse'));
    try { sh(process.execPath, [path.join(ROOT, 'tools/tiderun/bots.cjs'), '--bots', bots, '--runs', runs, '--out', path.join(tmp, 'out'), '--report', rep, '--quiet'], { cwd: ROOT, timeout: 1200000 });
      const md = fs.readFileSync(rep, 'utf8'), a0 = md.indexOf('\n## Anomalies'), a1 = a0 < 0 ? -1 : md.indexOf('\n## ', a0 + 5), sec = a0 < 0 ? '' : md.slice(a0, a1 < 0 ? md.length : a1);
      const kinds = [...sec.matchAll(/^### (.+?) \((\d+)\)$/mg)].map(m => [m[1], +m[2]]);
      const med = [...md.matchAll(/^\| (\w+) \| (\d+:\d\d) \| ([\d.]+) \|/mg)].map(m => `${m[1]} ${m[2]} z${m[3]}`); if (med.length) pass(`bots ran (${bots}, ${runs} runs each): medians ${med.join(', ')}`);
      if (!kinds.length) pass('bots: no anomalies');
      for (const [k, n] of kinds) { const ex = (sec.split('### ' + k)[1] || '').split('\n').find(l => l.startsWith('- ')) || ''; const msg = `bots: ${k} ×${n}${ex ? ' — e.g. ' + ex.replace(/^- /, '').slice(0, 160) : ''}`;
        if (HARD.includes(k)) hardFail(msg); else if (SOFT.includes(k)) manual(msg); else manual('(unclassified) ' + msg); } }
    catch (e) { hardFail('bots.cjs failed: ' + (e.stderr || e.message).split('\n').slice(0, 3).join(' | ')); }
    fs.rmSync(tmp, { recursive: true, force: true }); } }

console.log(`\n${nFail ? 'FAIL' : 'PASS'}:${nPass} pass, ${nFail} fail, ${nMan} manual`);
process.exit(nFail ? 1 : 0);
