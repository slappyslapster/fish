// The menu at the 10 CrazyGames iframe sizes (tools/cg_promo/sizes.mjs's list and audit), without a GPU: a --dev build with the renderer
// module dropped and a fake renderer API (as in smoke.cjs). Reports visible text under 12 px, clipped text and horizontal scroll per size,
// and saves screenshots.   node tools/tiderun/menu_sizes.cjs [--out dir]
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(__dirname, '../..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trmenu-')), OUT = path.resolve(arg('out', path.join(T, 'shots')));
for (const d of ['src', 'game', 'build']) fs.cpSync(path.join(ROOT, d), path.join(T, d), { recursive: true });
cp.execSync('node build/build_ls.mjs --dev', { cwd: T, stdio: 'pipe' }); fs.mkdirSync(OUT, { recursive: true });
let html = fs.readFileSync(path.join(T, 'dist/stream.html'), 'utf8').replace(/<script type=module>[\s\S]*?<\/script>/, '');
html = html.replace('<script>', '<script>window.GPUBufferUsage = { STORAGE: 128, COPY_DST: 8 };</script><script>'); fs.writeFileSync(path.join(T, 'page.html'), html);
const SZ = [[907, 510], [1216, 684], [1077, 606], [821, 462], [1366, 768], [1920, 1080], [1536, 864], [1280, 720], [800, 450, 1], [1080, 607, 1]];
(async () => { const b = await chromium.launch({ headless: true }); let bad = 0;
  for (const [w, h, t] of SZ) { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(t ? { hasTouch: true, isMobile: true } : {}) }), p = await ctx.newPage();
    await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    await p.addInitScript(() => { localStorage.setItem('cs_prog', JSON.stringify({ best: [0, 0, 0, 0, 4210], runs: 3, rushBest: 2380, fd: 1 })); });
    await p.goto('file://' + path.join(T, 'page.html'));
    await p.evaluate(() => { const noop = () => ({}); const A = { dev: { createBuffer: noop, queue: { writeBuffer() {} } }, SM: () => ({}), RP: noop, BL: noop, BG: noop, lC: {}, DT: {}, ADD: {}, PRE: {}, S_U: '', S_B: '', S_N: '', S_L: '',
      hS: () => -36, content() {}, regen: async () => ({ hS: () => -36, SDG: null }), perf: () => ({ want: 0, chunks: 0, pend: [] }), cv: document.createElement('canvas'), profile: () => 'pc', hw: { ox: -512, oz: -512, c: 4 }, winVer: 0, hmBlocks: [] };
      window.__GAME.ready(A); });
    await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/menu_${w}x${h}.png` });
    const a = await p.evaluate(() => { const vis = e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden';
      const small = [...document.querySelectorAll('#ui *')].filter(e => vis(e) && [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())).filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.trim().slice(0, 16));
      const clip = [...document.querySelectorAll('#ui *')].filter(e => vis(e) && e.textContent.trim() && !e.children.length && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && getComputedStyle(e).overflow !== 'visible').map(e => e.textContent.trim().slice(0, 20));
      const over = [...document.querySelectorAll('#mplayw button')].filter(e => vis(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.id);  // content spilling out of a menu button
      const rr = document.querySelector('#mrush').getBoundingClientRect(), rf = document.querySelector('#mfree').getBoundingClientRect();
      return { small, clip, over, hscroll: document.querySelector('#menu').scrollWidth > document.querySelector('#menu').clientWidth + 1, rushRow: Math.abs(rr.top - rf.top) < 2 ? 'same row' : 'wrapped', rush: document.querySelector('#mrush').innerText.replace(/\n/g, ' ') }; });
    if (a.small.length || a.clip.length || a.over.length || a.hscroll) bad++;
    console.log(`${w}x${h}${t ? ' touch' : ''}`, JSON.stringify(a)); await ctx.close(); }
  await b.close(); console.log(bad ? `FAIL: ${bad} size(s) with small/clipped text` : 'PASS: no text under 12 px, nothing clipped', '· screenshots in', OUT); process.exit(bad ? 1 : 0); })();
