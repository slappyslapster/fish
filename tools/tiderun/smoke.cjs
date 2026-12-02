// Tide Run logic smoke test without a GPU: builds a --dev copy, drops the WebGPU renderer module, and drives the real game script in
// headless Chrome through window.__GAME with a fake renderer API (flat seabed at the dive floor, no collision grid, no draws).
// Checks a full run (?auto&lightloss: the sun really sets), the Retry overlay, an in-place retry, buffer limits every frame, and that
// Free Swim and Kelp Plains still start. It does NOT exercise rendering, terrain or the WGSL (that needs a GPU).
//   node tools/tiderun/smoke.cjs [--runmeta path/to/runmeta.js] [--hazards path/to/hazards.js] [--fake-road] [--fake-haz] [--speed 8] [--keep]
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const ROOT = path.resolve(__dirname, '../..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trsmoke-'));
for (const d of ['src', 'game', 'build']) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true });
if (arg('runmeta')) fs.copyFileSync(path.resolve(arg('runmeta')), path.join(T, 'game/runmeta.js'));
if (arg('hazards')) fs.copyFileSync(path.resolve(arg('hazards')), path.join(T, 'game/hazards.js'));
// a straight-ish test road along +z: beats of 450 m, fish strings and rings on it, urchin sites beside it
if (arg('fake-road')) fs.writeFileSync(path.join(T, 'game/road.js'), `var ROAD = (() => { const SEG = 450, B = ['rest', 'build', 'peakA', 'rest2', 'peakB'], BIO = { rest: 'open', build: 'spires', peakA: 'canyon', rest2: 'kelp', peakB: 'cave' }, cx = s => Math.sin(s / 300) * 60;
  return { reset() {}, build() {}, rtExp() { return 10; }, gmap(g) { g.road = new Float32Array(8); },
    seg(x, z) { const s = Math.max(0, z), k = Math.floor(s / SEG), dx = Math.cos(s / 300) * .2, l = Math.hypot(dx, 1); return { beat: B[k % 5], biome: BIO[B[k % 5]], zone: 1 + Math.floor(k / 5), nExp: 12, s, d: Math.abs(x - cx(s)), dir: [dx / l, 1 / l], i: k }; },
    spots(ci, cj) { const o = []; for (let s = cj * 600; s < cj * 600 + 600; s += 60) { if (s < 40) continue; const x = cx(s); if (Math.floor(x / 600) !== ci) continue; const q = s / 60;
        if (q % 4 === 0) o.push({ k: 'ring', x, y: -20, z: s, nx: 0, nz: 1, rad: 5, m: q % 8 === 0 ? 2 : 1 }); else o.push({ k: 'fish', pts: [...Array(8)].map((_, i) => [x, -20, s - 20 + i * 2.5]) });
        if (q % 5 === 0) o.push({ k: 'haz', type: 'urchin', x: x + 15, y: -34, z: s }); } return o; },
    ahead(x, z, d) { const s = Math.max(0, z) + d; return { x: cx(s), y: -20, z: s }; } }; })();`);
// --rush: Riptide on a fake straight canyon (+z): beats run 300 m / squeeze 150 / opening 150; fish strings and a gate every 200 m on the
// line, and a spire ON the racing line every 500 m from s = 700, so the autopilot really gets hit (shedding, then the crash)
const RUSHM = !!arg('rush');
if (RUSHM) fs.writeFileSync(path.join(T, 'game/road.js'), `var ROAD = (() => { const B = s => { const r = ((s % 600) + 600) % 600; return r < 300 ? 'run' : r < 450 ? 'squeeze' : 'opening'; };
  return { reset() {}, rtExp() { return 10; }, gmap() {}, cen(s) { return { x: 0, y: -22, z: s }; },
    build() { for (let s = 700; s < 20000; s += 500) prim(5, 0, 0, s, -14, 2, 0, 0); },
    seg(x, z) { const s = Math.max(0, z); return { beat: B(s), biome: 'canyon', zone: 1, tier: Math.floor(s / 600), s, d: Math.abs(x), dir: [0, 1], i: 0 }; },
    spots(ci, cj) { const o = []; if (ci !== 0 && ci !== -1) return o; for (let s = cj * 600; s < cj * 600 + 600; s += 100) { if (s < 60) continue; if (s % 200 === 0) o.push({ k: 'ring', x: 0, y: -22, z: s, nx: 0, nz: 1, rad: 5, m: 2 }); else o.push({ k: 'fish', pts: [...Array(8)].map((_, i) => [0, -22, s - 20 + i * 2.5]) }); } return o; },
    ahead(x, z, d) { return { x: 0, y: -22, z: Math.max(0, z) + d }; } }; })();`);
if (arg('fake-haz')) fs.writeFileSync(path.join(T, 'game/hazards.js'), `var HAZ = (() => { let S = [];
  return { id: 0, reset() { S = []; }, build(s) { S = s; }, step() {}, push() { return [0, 0, 0]; }, lightMul() { return 1; },
    dist(x, y, z) { let d = 99; for (let i = 0; i < S.length; i++) { const e = Math.hypot(x - S[i].x, y - S[i].y, z - S[i].z) - 1.5; if (e < d) { d = e; this.id = i; } } return d; },
    fill(put, max) { let n = 0; for (const s of S) { if (n >= max) break; put(s.x, s.y + 2, s.z, 1, 0, 1, 0, 12); n++; } return n; },
    near(x, z, r) { return S.some(s => Math.hypot(s.x - x, s.z - z) < r + 3); } }; })();`);
cp.execSync('node build/build_ls.mjs --dev', { cwd: T, stdio: 'pipe' });
let html = fs.readFileSync(path.join(T, 'dist/stream.html'), 'utf8').replace(/<script type=module>[\s\S]*?<\/script>/, '');
html = html.replace('<script>', '<script>window.GPUBufferUsage = { STORAGE: 128, COPY_DST: 8 };</script><script>');
fs.writeFileSync(path.join(T, 'page.html'), html);

(async () => {
  const br = await chromium.launch({ headless: true }), pg = await br.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); pg.on('console', m => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await pg.goto('file://' + path.join(T, 'page.html') + '?debug&auto&lightloss&speed=' + (arg('speed', 8)));
  const MODE = RUSHM ? 'd => d.rush' : 'd => d.run && !d.rush';
  await pg.evaluate(() => { const floor = () => (window.__dbg ? window.__dbg.G : null, -36), noop = () => ({});
    const A = { dev: { createBuffer: noop, queue: { writeBuffer() {} } }, SM: c => (window.__WGSL = c, {}), RP: noop, BL: noop, BG: noop, lC: {}, DT: {}, ADD: {}, PRE: {}, S_U: '', S_B: '', S_N: '', S_L: '',
      hS: (x, z, c) => -36 + 2 * Math.sin(x / 40) * Math.cos(z / 55), content(g) { window.__content = (window.__content || 0) + 1; window.__lastG = g; }, regen: async (g) => { window.__regen = (window.__regen || 0) + 1; window.__lastG = g; return { hS: A.hS, SDG: null }; },
      perf: () => ({ want: 0, chunks: 0, pend: [] }), cv: document.createElement('canvas'), profile: () => 'pc', hw: { ox: -512, oz: -512, c: 4 }, winVer: 0, hmBlocks: [] };
    window.__A = A; window.__GAME.ready(A); window.__UF = new Float32Array(192); const c = { p: [0, 0, 0] };
    window.__cg = []; window.__tick = setInterval(() => { try { window.__GAME.frame(1 / 30, c); window.__GAME.uni(window.__UF); } catch (e) { window.__ferr = String(e && e.stack || e); } }, 16); });
  const G = () => pg.evaluate(() => window.gameState && window.gameState()), wait = ms => new Promise(r => setTimeout(r, ms));
  const check = () => pg.evaluate(() => { const d = window.__dbg, bad = []; if (d.nW > 800) bad.push('nW ' + d.nW); if (d.RINGS.length > 39) bad.push('rings ' + d.RINGS.length); if (d.JEL.length > 40) bad.push('jel ' + d.JEL.length);
    let prev = 0; for (const S of [...d.SCH].sort((a, b) => a.i0 - b.i0)) { if (S.i0 < prev || S.i0 + S.n > d.nW) bad.push('sch range ' + S.i0 + '+' + S.n + ' nW ' + d.nW); prev = S.i0 + S.n; } return bad; });
  const out = { errs };
  // 1. a full Tide Run from the menu
  await wait(500); await pg.evaluate(m => window.__dbg.startDive(window.__dbg.DIVES.findIndex(eval(m))), MODE);
  for (let i = 0; i < 40 && (await G()).state !== 'play'; i++) await wait(100);
  out.start = await G(); const trace = [], bad = new Set(); let st, t0 = Date.now();
  if (RUSHM) out.early = await pg.evaluate(() => { const d = window.__dbg; d.G.n = 0; const ended = d.rushHit('test'); d.RUSH.grace = 0; return { ended, state: d.G.st, t: d.RUN.t }; });  // no run ends in its first 15 s
  while (Date.now() - t0 < +(arg('secs', 150)) * 1000) { await wait(400); st = await G(); for (const b of await check()) bad.add(b);
    if (RUSHM && st.rush) { trace.push([st.state, st.rush.t, 'm', st.rush.m, 'v', st.rush.v, '/', st.rush.vmax, 'gear', st.rush.gear, 'hits', st.rush.hits, 'tail', st.tail, 'gates', st.rush.rings, st.rush.beat, st.score].join(' ')); if (st.rush.v > st.rush.vmax + 4.5) bad.add('speed over the envelope ' + st.rush.v + ' > ' + st.rush.vmax); if (st.state === 'runover' && st.rush.t < 15) bad.add('ended before 15 s'); }
    else trace.push([st.state, st.run && st.run.t, st.run && st.run.light, st.run && st.run.zone, st.run && st.run.beat, st.score, st.tail, st.run && st.run.fish, st.run && st.run.rings, st.run && st.run.sch].join(' '));
    if (st.state === 'gift') await pg.keyboard.press('Digit1');
    out.offRoad = (out.offRoad || []).concat(await pg.evaluate(() => { const G = window.__dbg.G, q = window.__dbg.roadSeg && window.__dbg.roadSeg(G.x, G.z); return q ? Math.round(q.d) : -1; }));
    if (st.state === 'runover') break; }
  if (RUSHM && st.state !== 'runover') out.grace = await pg.evaluate(() => { const d = window.__dbg; d.RUSH.grace = 0; d.G.n = 20; const a = d.rushHit('test'); d.G.n = 3; const b = d.rushHit('test'); return { first: a, second: b, grace: d.RUSH.grace, graceS: d.RUSH.graceS, n: d.G.n, state: d.G.st }; });  // a guarded hit, then an unguarded one inside the grace: no end
  if (RUSHM && st.state !== 'runover') out.crash = await pg.evaluate(() => { const d = window.__dbg; d.G.n = 0; d.RUSH.grace = 0; const ended = d.rushHit('test'); return { ended, state: d.G.st, cause: d.RUN.cause }; });  // an empty shoal and a hit: the run ends
  out.items = await pg.evaluate(() => { const c = { ring: { on: 0, used: 0, off: 0, rej: 0 }, fish: { on: 0, used: 0, off: 0 }, haz: 0, whale: 0 }, ys = []; for (const C of window.__dbg.CELLS.values()) for (const it of C.items) { if (it.k === 'haz' || it.k === 'whale') { c[it.k]++; continue; } const b = c[it.k]; if (!b) continue; b[it.on ? 'on' : it.used ? 'used' : 'off']++; if (it.rej) b.rej++; if (it.k === 'ring' && it.rej && ys.length < 6) ys.push([Math.round(it.y), it.m, it.rad, Math.round(window.__dbg.gy(it.x, it.z)), +window.__dbg.hardDist(it.x, it.y, it.z).toFixed(1)]); } c.usedRingY = ys; const G = window.__dbg.G, q = typeof window.__roadSeg === 'function' ? window.__roadSeg(G.x, G.z) : null; c.offRoad = q ? Math.round(q.d) : null; c.ringItems = [...window.__dbg.CELLS.values()].flatMap(C => C.items.filter(i => i.k === 'ring').map(i => [Math.round(i.x), Math.round(i.z), i.m, i.on ? 1 : 0, i.used ? 1 : 0])).slice(0, 16); c.me = [Math.round(G.x), Math.round(G.z)]; c.rdbg = window.__dbg.RDBG; c.ringsInRange = window.__dbg.RINGS.map(R => Math.round(Math.hypot(R.x - G.x, R.z - G.z))); return c; });  // what the streamer made of the cells' items
  out.trace = trace.filter((_, k) => k % 8 === 0 || k === trace.length - 1); out.bad = [...bad]; out.end = st;
  out.overlay = await pg.evaluate(() => ({ title: document.querySelector('#ct').textContent, text: document.querySelector('#cs').innerText.slice(0, 400), btns: [...document.querySelectorAll('#cb button')].map(b => b.textContent) }));
  // 2. Retry from the overlay: Space must be ignored for 0.8 s, then work; back to the road start through intro, no regen
  const rg0 = await pg.evaluate(() => window.__regen); await pg.keyboard.press('Space'); await wait(200); out.afterEarlySpace = (await G()).state;
  await wait(900); await pg.keyboard.press('Space'); await wait(150); out.afterSpace = (await G()).state;
  for (let i = 0; i < 40 && (await G()).state !== 'play'; i++) await wait(100);
  const r2 = await G(); out.retry = { state: r2.state, pos: r2.pos, light: r2.run.light, regens: (await pg.evaluate(() => window.__regen)) - rg0, cgKeep: await pg.evaluate(() => window.__dbg.G.keepCG) };
  // 3. pause, menu (banks the run), Free Swim and Kelp Plains still start
  await wait(1500); await pg.evaluate(() => window.__dbg.G.st === 'play' && document.querySelector('#bp').click()); await wait(200); out.pause = (await G()).state;
  await pg.evaluate(() => { const b = [...document.querySelectorAll('#cb button')].find(b => /menu/i.test(b.textContent)); b && b.click(); }); await wait(300); out.menu = { state: (await G()).state, plays: await pg.evaluate(() => document.querySelector('#mplays').textContent) };
  for (const di of [3, 0]) { await pg.evaluate(i => window.__dbg.startDive(i), di); for (let i = 0; i < 40 && (await G()).state !== 'play'; i++) await wait(100); await wait(1500); const s = await G(); out['dive' + di] = [s.state, s.diveName, s.score, s.tail, s.run]; await pg.evaluate(() => { document.querySelector('#bp').click(); }); await wait(100); await pg.evaluate(() => { const b = [...document.querySelectorAll('#cb button')].find(b => /menu/i.test(b.textContent)); b && b.click(); }); await wait(200); }
  out.ferr = await pg.evaluate(() => window.__ferr || ''); out.wgslHz = await pg.evaluate(() => /fn fsHz/.test(window.__WGSL || ''));
  console.log(JSON.stringify(out, null, 1)); await br.close(); if (!arg('keep')) fs.rmSync(T, { recursive: true, force: true }); else console.log('kept', T);
})().catch(e => { console.error(e); process.exit(1); });
