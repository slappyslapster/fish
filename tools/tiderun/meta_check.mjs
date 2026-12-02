// Pure-Node checks for game/runmeta.js (Tide Gifts, run objectives, Tide Shrine). No browser: the module runs in a vm context with small shims.
// node tools/tiderun/meta_check.mjs   → prints PASS/FAIL lines, an economy table, exits 1 on any failure
import fs from 'fs'; import vm from 'vm'; import { fileURLToPath } from 'url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)), SRC = fs.readFileSync(ROOT + '/game/runmeta.js', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const MOD_DEF = { catchR: 1, lightPerCash: 1, drain: 1, ringMag: 1, ringRad: 1, streakCap: 4, graze2: 0, cutHalf: 0, looseWin: 1, perFish: 1, cdMul: 1, keyRate: 1, nipBlock: 0, currentRide: 1, inkSight: 0, urchinProof: 0, geyserSurf: 0, sandProof: 0 };
function world(seed = 1) {
  let clock = 0; const timers = []; let tid = 0, saves = 0; const listeners = [], byId = {};
  const el = tag => { const e = { tag, id: '', children: [], style: { setProperty() {} }, dataset: {}, _cls: new Set(), innerHTML: '', isConnected: true,
    classList: { add: c => e._cls.add(c), remove: c => e._cls.delete(c), contains: c => e._cls.has(c), toggle: (c, v) => (v ?? !e._cls.has(c)) ? e._cls.add(c) : e._cls.delete(c) },
    setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], appendChild(c) { e.children.push(c); if (c.id) byId[c.id] = c; return c; }, remove() { if (e.id && byId[e.id] === e) delete byId[e.id]; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) }; return e; };
  const ctx = { console, Math: Object.create(Math), JSON, Object, Array, String, Number, Set, Map,
    Date: { now: () => clock }, setTimeout: (f, ms) => { timers.push({ id: ++tid, at: clock + ms, f }); return tid; }, clearTimeout: id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); },
    setInterval: (f, ms) => { const t = { id: ++tid, at: clock + ms, f, every: ms }; timers.push(t); return tid; }, clearInterval: id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); },
    addEventListener: (t, f, c) => listeners.push({ t, f }), removeEventListener: (t, f) => { const i = listeners.findIndex(l => l.t === t && l.f === f); if (i >= 0) listeners.splice(i, 1); },
    document: { hidden: false, getElementById: id => byId[id] || null, createElement: el, body: el('body'), pointerLockElement: null },
    META: { sd: 0 }, metaSave: () => saves++, sdAdd: (n) => { ctx.META.sd += n; }, toast() {}, pop() {}, burst() {}, tone() {}, metaUI() {}, SFX: { pearl() {}, click() {} }, glyph: s => s,
    IC: { sd: '◎', check: '✓', fish: '<f>', ring: '<r>', bulb: '<b>', star: '<s>', map: '<m>', trophy: '<t>', wave: '<w>', shell: '<sh>', bolt: '<bo>', scissors: '<sc>', pearl: '<p>', swap: '<sw>', key: '<k>', dive: '<d>' },
    G: { st: 'play', score: 0 }, RUN: null, MOD: Object.assign({}, MOD_DEF), SWI: 0, swim: () => ({ per: .25 }), HAZ: {}, TOUCH: false };
  ctx.Math.random = seeded(seed); ctx.ui = el('div'); ctx.RUN = { on: 1, light: 70, lightMax: 120, zone: 1, dist: 0, t: 0, gifts: [] };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const advance = ms => { const end = clock + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; clock = t.at; if (t.every) t.at += t.every; else timers.shift(); t.f(); } clock = end; };
  const key = code => { for (const l of listeners.slice()) if (l.t === 'keydown') l.f({ code, repeat: false, preventDefault() {}, stopPropagation() {} }); };
  const startRun = () => { ctx.RUN = Object.assign(ctx.RUN, { light: 70, zone: 1, dist: 0, t: 0, gifts: [] }); ctx.G.score = 0; ctx.G.st = 'play'; ctx.RUNMETA.reset(); };
  return { ctx, RM: ctx.RUNMETA, advance, key, startRun, saves: () => saves, byId, get clock() { return clock; } };
}
const W0 = world(7), RM = W0.RM;
ok(typeof RM === 'object' && ['reset', 'onEvent', 'wantOffer', 'offer', 'hudHTML', 'endHTML', 'shrineHTML', 'shrineBind', 'pending', 'visual', 'affordablePerk'].every(k => typeof RM[k] === 'function') && typeof RM.css === 'string', 'RUNMETA has the contract API (+ pending, visual, affordablePerk)');
ok(RM.gifts.length >= 16 && RM.objs.length >= 20 && RM.perks.length === 5, `pools: ${RM.gifts.length} gifts, ${RM.objs.length} objectives, ${RM.perks.length} perks`);
ok(RM.endHTML() === '' && RM.hudHTML() === '' && !RM.wantOffer(), 'inert before the first reset');
// ---- 1. offer cadence over a simulated first run, then a second run
{ const W = world(3), { ctx } = W; W.startRun(); const R = ctx.RUNMETA, log = [];
  for (let i = 1; i <= 3; i++) { ctx.RUN.t = i * 12; R.onEvent('cash', 6); } log.push(R.pending());  // 36 s, 3 cash-ins in zone 1 → 1 earned by cadence
  ctx.RUN.t = 41; log.push(R.pending());  // the run-1 gift after 40 s of play
  for (let i = 0; i < 3; i++) R.onEvent('cash', 6); log.push(R.pending());  // 3 more in zone 1 → 3
  ctx.RUN.zone = 2; R.onEvent('zone', 2); for (let i = 0; i < 4; i++) R.onEvent('cash', 8); log.push(R.pending());  // 4 in zone 2 → 4
  ctx.RUN.zone = 3; for (let i = 0; i < 4; i++) R.onEvent('cash', 9); const b4 = R.pending(); R.onEvent('cash', 9); log.push(b4, R.pending());  // zone 3: every 5th
  ok(log.join() === '1,2,3,4,4,5', `cadence 3/4/5 + run-1 gift at 40 s: pending ${log.join(',')} (want 1,2,3,4,4,5)`);
  R.onEvent('cash', 0); ok(R.pending() === 5, 'an empty ring pass earns nothing');
  R.onEvent('cash', 5); R.onEvent('cashGold', 5); ok(ctx.RUNMETA._S().r.cash === 16 && ctx.RUNMETA._S().r.gold === 1, `cash then cashGold counts one cash-in: cash ${ctx.RUNMETA._S().r.cash}, gold ${ctx.RUNMETA._S().r.gold}`);
  W.startRun(); ctx.RUN.t = 60; ok(R.pending() === 0, 'run 2 has no free 40 s gift'); for (let i = 0; i < 3; i++) R.onEvent('cash', 6); ok(R.pending() === 1 && R.wantOffer(), 'run 2: first gift after the 3rd cash-in'); }
// ---- 2. offer UI flow: key pick, auto-pick after 10 s idle, input cancels auto-pick, reroll
{ const W = world(5), { ctx } = W, R = ctx.RUNMETA; W.startRun(); for (let i = 0; i < 3; i++) R.onEvent('cash', 6);
  let done = 0; R.offer(() => done++); ok(ctx.G.st === 'gift' && W.byId.rmg, 'offer() pauses (G.st = gift) and mounts #rmg'); const S = R._S(), ids = S.cur.map(g => g.id).join();
  W.key('Digit2'); ok(S.open && !done, 'a key within 0.45 s of opening is ignored (no accidental pick)');
  W.advance(500); W.key('KeyR'); const ids2 = R._S().cur.map(g => g.id); ok(ids2.join() !== ids && new Set(ids2).size === ids2.length && R._S().rr === 0, 'R rerolls once to a different, duplicate-free set');
  W.key('KeyR'); ok(R._S().cur.map(g => g.id).join() === ids2.join(), 'no second reroll without the shrine perk');
  const want = R._S().cur[1].id; W.key('Digit2'); W.advance(600); ok(done === 1 && ctx.G.st === 'play' && !W.byId.rmg && ctx.RUN.gifts.includes(want), `key 2 picks the middle gift (${want}), restores play, calls done() once`);
  ok(R.pending() === 0, 'the offer consumed the earned gift');
  R.offer(() => done++); const left = R._S().cur[0].id; W.advance(9900); ok(R._S().open, 'still open at 9.9 s'); W.advance(800); ok(done === 2 && ctx.RUN.gifts.includes(left) && ctx.G.st === 'play', `auto-picks the leftmost (${left}) after 10 s without input`);
  R.offer(() => done++); W.advance(300); W.key('ShiftLeft'); W.advance(30000); ok(R._S().open && done === 2, 'any key cancels the auto-pick (still open after 30 s)'); W.key('Digit3'); W.advance(600); ok(done === 3 && ctx.G.st === 'play', 'then a manual pick closes it'); }
// ---- 3. no duplicates, swimmer and hazard filters, stack caps and MOD bounds
{ let dup = 0, swBad = 0, hzBad = 0, capBad = 0, n = 0; const W = world(11), { ctx } = W, R = ctx.RUNMETA;
  for (let run = 0; run < 300; run++) { ctx.SWI = run % 3; W.startRun(); if (run === 150) { R.onEvent('haz', 'ink'); R.onEvent('haz', 'dusk front'); R.onEvent('hazSeen', 'sandfall'); R.onEvent('hazSeen', 'rip current'); }
    for (let k = 0; k < 40; k++) { const L = R._draw([]); if (!L.length) break; n++; if (new Set(L.map(g => g.id)).size !== L.length) dup++;
      for (const g of L) { if (g.sw && g.sw !== ctx.SWI) swBad++; if (g.hz && run < 150) hzBad++; } R._take(L[(Math.random() * L.length) | 0].id); }
    const S = R._S(); for (const g of R.gifts) if ((S.stk[g.id] || 0) > g.cap) capBad++;
    const M = ctx.MOD, B = { catchR: [1, 2], lightPerCash: [1, 1.2], drain: [.85, 1], ringMag: [1, 2.6], ringRad: [1, 1.85], streakCap: [4, 6], graze2: [0, 2], cutHalf: [0, 1], looseWin: [1, 2.6], perFish: [1, 1.15], cdMul: [.5, 1], keyRate: [1, 1], nipBlock: [0, 1], currentRide: [1, 2], inkSight: [0, 1], urchinProof: [0, 1], geyserSurf: [0, 1], sandProof: [0, 1] };
    for (const k in B) if (!(M[k] >= B[k][0] - 1e-9 && M[k] <= B[k][1] + 1e-9)) { capBad++; if (run < 3) console.log('  bound', k, M[k]); } }
  ok(!dup, `no offer shows the same gift twice (${n} offers)`); ok(!swBad, 'swimmer gifts only for their swimmer'); ok(!hzBad, 'hazard gifts only after that hazard was met'); ok(!capBad, 'stack caps hold; every MOD knob stays in range after pool exhaustion (300 runs): lightPerCash ≤ 1.2, drain ≥ 0.85, perFish ≤ 1.15');
  W.startRun(); ok(Object.keys(MOD_DEF).every(k => ctx.MOD[k] === MOD_DEF[k]) && ctx.MOD.sandProof === 0 && ctx.MOD.windTail === 5 && ctx.MOD.restLight === 1, 'reset() restores MOD to the contract defaults');
  const weak = R.gifts.filter(g => g.k !== 'light' && /\+10%|\b10% /.test(g.d(ctx.MOD))); ok(!weak.length, 'no weak "+10%" lines outside the capped light gifts');
  const T = R.GIFTS; ok(Array.isArray(T) && T.length === R.gifts.length && T.every(g => g.id && g.key && typeof g.delta === 'number' && g.cap >= 1 && /common|rare|radiant/.test(g.rarity)), `RUNMETA.GIFTS data table (${T.length} rows: id, key, delta, cap, rarity)`);
  const big = { lightPerCash: 0, drain: 0, perFish: 0 }; for (const g of T) for (const [k, d] of [[g.key, g.delta], ...g.also]) if (k in big) big[k] += d * g.cap; ok(big.lightPerCash <= .2 + 1e-9 && big.drain >= -.15 - 1e-9 && big.perFish <= .15 + 1e-9, 'even taking every light/speed gift to its cap stays inside the caps: ' + JSON.stringify(big)); }
// ---- 4. objectives: endowed progress, carry-over, completion pays and is replaced, best-run scaling
{ const W = world(21), { ctx } = W, R = ctx.RUNMETA; W.startRun(); const r = ctx.META.run, D = Object.fromEntries(R.objs.map(o => [o.id, o]));
  ok(r.obj.length === 3 && r.obj.every(o => D[o.id].m === 's' && !D[o.id].hz && o.p >= 1 && o.p < o.g && o.p / o.g <= .34), 'first run: 3 summed objectives, each with a head start: ' + r.obj.map(o => `${o.id} ${o.p}/${o.g}`).join(', '));
  ok(new Set(r.obj.map(o => D[o.id].k)).size === 3, 'no two objectives on the same stat');
  const before = r.obj.map(o => o.id + ':' + o.p).join(); ctx.RUN.dist = 50; R.onEvent('fish'); R.onEvent('graze'); R.onEvent('cash', 1);
  const mid = JSON.parse(JSON.stringify(r.obj)); ok(R.hudHTML().includes('rmhud'), 'hudHTML gives a chip'); ok(R.endHTML().includes('rmend') && R.endHTML().includes('--f0'), 'endHTML has the bars with a from/to fill for the animation');
  W.startRun(); ok(r.obj.map(o => o.id).join() === mid.map(o => o.id).join() && r.obj.every((o, i) => o.p === mid[i].p), 'unfinished objectives carry over with their progress (' + before + ' → ' + r.obj.map(o => o.id + ':' + o.p).join() + ')');
  const sd0 = ctx.META.sd, ids0 = r.obj.map(o => o.id); for (let i = 0; i < 400; i++) { R.onEvent('fish'); R.onEvent('graze'); R.onEvent('cash', 20); R.onEvent('cashGold'); R.onEvent('second'); } ctx.RUN.dist = 9000; ctx.RUN.t = 900; ctx.G.score = 50000; R.onEvent('light0');
  for (let i = 0; i < 6; i++) { const L = R._draw([]); if (L.length) R._take(L[0].id); }
  const paid = ctx.META.sd - sd0, sum = r.obj.reduce((a, o) => a + o.rw, 0); ok(r.obj.every(o => o.d) && paid === sum, `completing pays Sand Dollars (${paid} ◎ for ${r.obj.length})`);
  ok(/done/.test(R.endHTML()) && /Kept from this run/.test(R.endHTML()) && !/lost|lose|only \d+%|\bin \d+ ?s\b/i.test(R.endHTML()), 'end block shows what was kept, no loss framing or countdowns');
  W.startRun(); ok(r.obj.length === 3 && r.obj.every(o => !o.d && !ids0.includes(o.id)), 'completed ones are replaced next run by different objectives: ' + r.obj.map(o => `${o.id} ${o.p}/${o.g}`).join(', '));
  let rOK = true, rN = 0; for (let k = 0; k < 60; k++) { r.obj = []; W.startRun(); for (const o of r.obj) if (D[o.id].m === 'r') { rN++; if (!(o.p >= 0 && o.p < o.g && o.g > (r.avg[D[o.id].k] || 0) && Math.abs(o.p - Math.min(Math.round(r.avg[D[o.id].k]), o.g - 1)) < 1e-9)) rOK = false; } }
  ok(rN > 0 && rOK, `one-run objectives start at your best and sit above it (${rN} drawn)`); }
{ const W = world(23), { ctx } = W, R = ctx.RUNMETA; W.startRun(); const r = ctx.META.run; r.obj = []; W.startRun(); const id0 = r.obj[0].id; for (let k = 0; k < 4; k++) W.startRun(); ok(!r.obj.some(o => o.id === id0) && r.obj.length === 3, `an objective with no progress for 3 runs is swapped out (${id0})`); }
{ const W = world(29), { ctx } = W, R = ctx.RUNMETA; W.startRun(); const r = ctx.META.run; ok(R.bestZone() === 1, 'bestZone() starts at 1'); ctx.RUN.zone = 2; R.onEvent('zone', 2); R.onEvent('light0'); const eh = R.endHTML(), z = r.obj.find(o => o.id === 'zone');
  ok(R.bestZone() === 2 && z && z.g === 3 && z.p === 2 && r.obj.length === 3 && /Reach zone 3/.test(eh), 'first run reaching zone 2 seeds "Reach zone 3" at 2/3, shown on the end overlay: ' + r.obj.map(o => `${o.id} ${o.p}/${o.g}`).join(', '));
  W.startRun(); ok(r.obj.filter(o => o.id === 'zone').length === 1, 'the seed carries over once, no duplicate'); ctx.RUN.zone = 3; R.onEvent('zone', 3); ok(r.obj.find(o => o.id === 'zone').d === 1, 'reaching zone 3 completes it'); W.startRun(); ok(!r.obj.some(o => o.id === 'zone' && o.g === 3), 'not seeded again'); }
// ---- 5. perks: application, shrine buying (tap twice in the UI; buy() direct), affordable perk
{ const W = world(31), { ctx } = W, R = ctx.RUNMETA; W.startRun(); ok(!R.buy('light') && R.affordablePerk() === null, 'cannot buy with 0 ◎');
  ctx.META.sd = 1000; const ap = R.affordablePerk(); ok(ap && ap.id === 'light' && ap.cost === 30 && /light/.test(ap.name), 'affordablePerk → the cheapest: ' + JSON.stringify(ap));
  let k = 0; while (R.buy('light')) k++; ok(k === 3 && ctx.META.sd === 1000 - 190, `Deep Glow buys 3 levels for 190 ◎ (bought ${k})`);
  for (const id of ['wind', 'ring', 'ring', 'reroll', 'gift']) R.buy(id); const P = ctx.META.run.perks; ok(P.wind === 1 && P.ring === 2 && P.reroll === 1 && P.gift === 1, 'other perks buy to their max');
  W.startRun(); ok(ctx.RUN.light === 100 && ctx.MOD.windTail === 3 && Math.abs(ctx.MOD.restLight - 1.2) < 1e-9, `reset applies perks: light ${ctx.RUN.light}, windTail ${ctx.MOD.windTail}, restLight ${ctx.MOD.restLight}`);
  ok(ctx.RUN.gifts.length === 1 && R.gifts.find(g => g.id === ctx.RUN.gifts[0]).r === 0, 'Tide Blessing starts the run with a common gift: ' + ctx.RUN.gifts[0]);
  for (let i = 0; i < 3; i++) R.onEvent('cash', 4); R.offer(() => {}); ok(R._S().rr === 2, 'Second Look: 2 rerolls per offer'); W.advance(11000);
  ok(/OWNED/.test(R.shrineHTML()) && R.nextPerk() === null, 'shrine shows owned perks; nothing left to buy'); }
// ---- 6. cloud merge
{ const W = world(41), R = W.RM; const a = { n: 4, obj: [{ id: 'fish', g: 60, p: 20, rw: 20, d: 0 }], perks: { light: 1, gift: 0 }, seen: { ink: 1 }, best: { score: 900 }, done: 2, sdObj: 50, gifts: 3 }, b = { n: 4, obj: [{ id: 'fish', g: 60, p: 35, rw: 20, d: 0 }], perks: { light: 2, reroll: 1 }, seen: { jelly: 1 }, best: { score: 700, m: 1200 }, done: 1, sdObj: 20, gifts: 5 };
  R.merge(a, b); ok(a.obj[0].p === 35 && a.perks.light === 2 && a.perks.reroll === 1 && a.seen.ink && a.seen.jelly && a.best.score === 900 && a.best.m === 1200 && a.done === 2 && a.gifts === 5, 'merge: max / union per field');
  const c = { n: 6, obj: [{ id: 'cash', g: 10, p: 3, rw: 20, d: 0 }] }; R.merge(a, c); ok(a.obj[0].id === 'cash' && a.n === 6, 'merge: the side with more runs brings its objective list'); }
// ---- 7. economy: SD per run for three profiles vs. shrine and skin costs (run payout floor(score/100) + objectives)
{ const PROF = [['novice', { score: 1200, cash: 6, tail: 7, fish: 45, graze: 3, gold: 1, dist: 900, t: 150, zone: 1, haz: 0 }], ['typical', { score: 3200, cash: 10, tail: 12, fish: 110, graze: 8, gold: 2, dist: 1900, t: 230, zone: 2, haz: 2 }], ['skilled', { score: 8500, cash: 17, tail: 22, fish: 260, graze: 16, gold: 4, dist: 3800, t: 380, zone: 3, haz: 5 }]];
  const SHOP = [100, 200, 100, 200, 100, 200, 300, 400, 500], SHR = [30, 60, 100, 40, 80, 60, 70, 90];  // skins of all three swimmers, Shellback, Boiling Ink, Sailfin; shrine levels
  console.log('\nprofile   SD/run (score + objectives)  obj done/run  runs per shrine perk (avg 66)  runs per skin/swimmer (avg 233)  runs to first purchase  runs per purchase (greedy, 30 runs)');
  const rows = [];
  for (const [name, p] of PROF) { const W = world(55), { ctx } = W, R = ctx.RUNMETA; let tot = 0, obj = 0, sdObjs = 0, first = 0, buys = 0, cart = [...SHOP, ...SHR].sort((a, b) => a - b), wallet = 0; const N = 30, jit = seeded(9);
    for (let run = 1; run <= N; run++) { W.startRun(); const sd0 = ctx.META.sd, j = .75 + .5 * jit(), sc = Math.round(p.score * j);
      for (let i = 0; i < Math.round(p.cash * j); i++) { const n = Math.max(1, Math.round(p.tail * (0.6 + 0.8 * jit()))); for (let f = 0; f < n; f++) R.onEvent('fish'); R.onEvent('cash', n); if (i < p.gold) R.onEvent('cashGold', n); if (R.wantOffer()) { R.offer(() => {}); W.advance(11000); } }
      for (let i = 0; i < Math.round(p.graze * j); i++) R.onEvent('graze'); for (let z = 2; z <= p.zone; z++) { ctx.RUN.zone = z; R.onEvent('zone', z); } for (let h = 0; h < p.haz; h++) R.onEvent('haz', ['jelly', 'current', 'ink', 'urchin', 'dusk', 'geyser', 'sand'][h % 7]);
      ctx.RUN.dist = p.dist * j; ctx.RUN.t = p.t * j; ctx.G.score = sc; if (run % 4 === 0) R.onEvent('second'); R.onEvent('light0'); R.endHTML();
      const got = ctx.META.sd - sd0, runSD = Math.floor(sc / 100); sdObjs += got; tot += got + runSD; obj += R._S().comp.length; wallet += got + runSD; while (cart.length && wallet >= cart[0]) { wallet -= cart.shift(); buys++; if (!first) first = run; } }
    const per = tot / N; rows.push([name, per]); console.log(`${name.padEnd(9)} ${per.toFixed(0).padStart(5)} (${(per - sdObjs / N).toFixed(0)} + ${(sdObjs / N).toFixed(0)})`.padEnd(40) + `${(obj / N).toFixed(2).padStart(6)}        ${(66 / per).toFixed(1).padStart(5)}                          ${(233 / per).toFixed(1).padStart(5)}                            ${String(first).padStart(3)}                  ${(N / Math.max(1, buys)).toFixed(1)}`); }
  console.log('assumed run payout = floor(score/100); dailies, the daily gift and the first-dive bonus are extra\n');
  const typ = rows[1][1]; ok(66 / typ >= 1 && 66 / typ <= 2.2, `typical player: a shrine perk every ${(66 / typ).toFixed(1)} runs (target 1–2)`); ok(rows[0][1] >= 20, `novice still earns ${rows[0][1].toFixed(0)} ◎/run`); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
