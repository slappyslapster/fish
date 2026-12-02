// ------------------------------------------------------------------ run meta (Worker 4): Tide Gifts (pick 1 of 3, written into MOD), run objectives (endowed, carried over between runs), Tide Shrine perks. Contract: lt_features/tiderun_contract.md
// Persistent: META.run = { v, n: runs started, obj: [{ id, g: goal, p: progress, rw: Sand Dollars, d: done (replaced next run), a: runs active, st: runs without progress, lp }] (an objective idle for 3 runs, or a one-run one active for 6, is swapped for a fresh one), perks: { light, gift, reroll, wind, ring }, seen: { hazard: 1 }, best: { per-run bests }, zseed: zone-3 objective seeded once, avg: { running average of each per-run stat }, done, sdObj, gifts }
// Cloud merge (metaCloud): RUNMETA.merge(m.run, c.run) — n/done/sdObj/gifts max, perks per key max, seen union, best/avg per key max; obj: the side with more runs wins, same run count merges per id (max p, done if either).
// Gift flow: a gift is EARNED at a cash-in (every 3rd in zone 1, 4th in zone 2, then every 5th; run 1 also earns one after 40 s of play); wantOffer()/pending() report it and ls.js calls offer(done) when the next rest beat starts.
// Hazard counters for hazards.js: nipBlock = 1: Dusk Lantern, inside the Dusk Front the light drains ×1 instead of ×2, sandProof = 1: sandfalls scatter no fish (new key), currentRide = push multiplier when swimming WITH a current (1..2), inkSight = 1: fish stay visible in the murk and it dims the light half as fast,
//   urchinProof = 1: urchins graze, never take fish, geyserSurf = 1: a vent pulse lifts you without shaking fish loose. Extra MOD keys (optional, contract additions): windTail (Last light needs a tail of this many, 5 or 3), restLight (light multiplier for rest-beat rings).
var RUNMETA = (() => {
  const MOD0 = { catchR: 1, lightPerCash: 1, drain: 1, ringMag: 1, ringRad: 1, streakCap: 4, graze2: 0, cutHalf: 0, looseWin: 1, perFish: 1, cdMul: 1, keyRate: 1, nipBlock: 0, currentRide: 1, inkSight: 0, urchinProof: 0, geyserSurf: 0, sandProof: 0, windTail: 5, restLight: 1 };
  const SV = d => `<svg class=ic viewBox="0 0 24 24" aria-hidden=true>${d}</svg>`;
  const RI = { flame: SV('<path d="M12 2.5c1 3.5 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.4.2 1.8.9 3 2.1 3.6-.6-3.4.3-6.4.8-9.2z" fill="currentColor"/>'),
    magnet: SV('<path d="M5 3.5h4.5v8a2.5 2.5 0 0 0 5 0v-8H19v8a7 7 0 0 1-14 0z" fill="currentColor"/><path d="M5 7.5h4.5M14.5 7.5H19" stroke="#08303f" stroke-width=1.6 />'),
    eye: SV('<path d="M1.8 12C4.5 7 8 5 12 5s7.5 2 10.2 7c-2.7 5-6.2 7-10.2 7S4.5 17 1.8 12z" fill="currentColor"/><circle cx=12 cy=12 r=3.6 fill="#08303f"/><circle cx=13.2 cy=10.8 r=1.1 fill="#fff"/>'),
    gift: SV('<rect x=3.5 y=10 width=17 height=10.5 rx=2 fill="currentColor"/><rect x=2.5 y=6.5 width=19 height=4 rx=1.2 fill="currentColor"/><path d="M12 6.5v14" stroke="#08303f" stroke-width=2 /><path d="M12 6.5C10 2.5 6.5 3 7.5 5.5c.7 1.3 4.5 1 4.5 1zM12 6.5c2-4 5.5-3.5 4.5-1-.7 1.3-4.5 1-4.5 1z" fill=none stroke="currentColor" stroke-width=1.8 />'),
    up: SV('<path d="M12 3l7 8h-4.5v9.5h-5V11H5z" fill="currentColor"/>') };
  const ic = k => RI[k] || (typeof IC === 'object' && IC[k]) || '';
  const f1 = v => String(+v.toFixed(1)), pct = v => Math.round(v * 100) + '%', per = () => typeof swim === 'function' ? swim().per : .25, swi = () => typeof SWI === 'number' ? SWI : 0, now = () => Date.now();
  const RAR = [{ n: 'Common', c: '#5ce8ff', w: 62 }, { n: 'Rare', c: '#c99bff', w: 30 }, { n: 'Radiant', c: '#ffcf4a', w: 8 }];
  const KIND = { light: 'Light', tail: 'Tail', ring: 'Ring', swim: 'Swim', guard: 'Guard' };
  // gifts: r rarity, k kind, cap max stacks per run, sw only for that swimmer, hz only once that hazard has been met; m = [[MOD key, delta per stack], …], all ADDITIVE ('RUN.light' = seconds added at once);
  // d(M) is the effect line for the NEXT stack, in felt terms. Hard caps on the totals (CAPS) hold whatever is picked: light per cash-in ≤ ×1.2, drain ≥ ×0.85, speed per fish ≤ ×1.15 (cave envelope)
  const CAPS = { lightPerCash: [1, 1.2], drain: [.85, 1], perFish: [1, 1.15], cdMul: [.5, 1], catchR: [1, 2], ringMag: [1, 2.6], ringRad: [1, 1.85], looseWin: [1, 2.6], streakCap: [4, 6], graze2: [0, 2], currentRide: [1, 2] };
  const GIFTS = [
    { id: 'net', n: 'Wide Net', r: 0, k: 'tail', ic: 'fish', cap: 2, m: [['catchR', .35]], d: M => `Catch fish from 35% farther: your glow ring widens from ${f1(3.3 * M.catchR)} to ${f1(3.3 * (M.catchR + .35))} m` },
    { id: 'lantern', n: 'Lantern Heart', r: 0, k: 'light', ic: 'bulb', cap: 2, m: [['lightPerCash', .1]], d: M => M.lightPerCash > 1 ? 'Every cash-in lifts your sun another 10% higher' : 'Every cash-in lifts your sun 10% higher' },
    { id: 'ember', n: 'Slow Ember', r: 1, k: 'light', ic: 'flame', cap: 2, m: [['drain', -.075]], d: M => M.drain < 1 ? 'Your sun sinks another 7.5% more slowly' : 'Your sun sinks 7.5% more slowly' },
    { id: 'sun', n: 'Sun Pearl', r: 1, k: 'light', ic: 'pearl', cap: 2, m: [['RUN.light', 15]], d: () => '+15 s of light, right now: your sun jumps up' },
    { id: 'magnet', n: 'Ring Magnet', r: 0, k: 'ring', ic: 'magnet', cap: 2, m: [['ringMag', .6]], d: M => `Rings tug you in ${M.ringMag > 1 ? 'even ' : ''}harder: line up from farther out and they pull you through` },
    { id: 'wide', n: 'Wide Rings', r: 0, k: 'ring', ic: 'ring', cap: 2, m: [['ringRad', .3]], d: M => `New rings open ${M.ringRad > 1 ? 'wider still' : '30% wider'}: easier to thread with a long tail` },
    { id: 'streak', n: 'Hot Streak', r: 1, k: 'ring', ic: 'star', cap: 1, m: [['streakCap', 2]], d: M => `Clean streaks keep climbing, to a ×${f1(1 + .5 * (M.streakCap + 2))} bonus instead of ×${f1(1 + .5 * M.streakCap)}` },
    { id: 'bloom', n: 'Ring Bloom', r: 2, k: 'ring', ic: 'ring', cap: 1, m: [['ringMag', .4], ['ringRad', .25]], d: () => 'Rings open 25% wider AND tug you in harder' },
    { id: 'graze', n: 'Rock Kisser', r: 1, k: 'tail', ic: 'wave', cap: 2, m: [['graze2', 1]], d: M => `Every graze hands you ${2 + M.graze2} fish instead of ${1 + M.graze2}` },
    { id: 'thick', n: 'Thick Tail', r: 2, k: 'tail', ic: 'scissors', cap: 1, m: [['cutHalf', 1]], d: () => 'A cut shakes loose only half the fish behind it' },
    { id: 'scatter', n: 'Slow Scatter', r: 0, k: 'tail', ic: 'fish', cap: 2, m: [['looseWin', .6]], d: M => `Loose fish linger and blink for ${f1(2.5 * (M.looseWin + .6))} s instead of ${f1(2.5 * M.looseWin)} s: sweep them back` },
    { id: 'comet', n: 'Comet Tail', r: 2, k: 'tail', ic: 'star', cap: 1, m: [['catchR', .25], ['looseWin', .4]], d: () => 'Catch fish from 25% farther AND loose fish blink 1 s longer' },
    { id: 'shell', n: 'Quick Shell', r: 1, k: 'swim', ic: 'shell', cap: 2, sw: 1, m: [['cdMul', -.25]], d: M => `Your shell recharges in ${f1(25 * (M.cdMul - .25))} s instead of ${f1(25 * M.cdMul)} s` },
    { id: 'fins', n: 'Quick Fins', r: 1, k: 'swim', ic: 'bolt', cap: 2, sw: 2, m: [['cdMul', -.25]], d: M => `DASH recharges in ${f1(5 * (M.cdMul - .25))} s instead of ${f1(5 * M.cdMul)} s` },
    { id: 'dusk', n: 'Dusk Lantern', r: 1, k: 'guard', ic: 'bulb', cap: 1, hz: 'dusk', m: [['nipBlock', 1]], d: () => 'Your lantern holds back the Dusk Front: inside it your sun sinks no faster than in open water' },
    { id: 'rider', n: 'Tide Rider', r: 0, k: 'guard', ic: 'wave', cap: 2, hz: 'current', m: [['currentRide', .5]], d: M => M.currentRide > 1 ? 'Currents fling you along even faster when you swim with them' : 'Currents carry you 50% faster when you swim with them' },
    { id: 'murk', n: 'Murk Lantern', r: 1, k: 'guard', ic: 'eye', cap: 1, hz: 'ink', m: [['inkSight', 1]], d: () => 'Your glow lights the murk: fish inside stay visible, and it dims you half as fast' },
    { id: 'spine', n: 'Spine Skimmer', r: 1, k: 'guard', ic: 'shell', cap: 1, hz: 'urchin', m: [['urchinProof', 1]], d: () => 'Urchin spines slide off: urchins graze you for a free fish instead of taking any' },
    { id: 'updraft', n: 'Updraft Rider', r: 0, k: 'guard', ic: 'up', cap: 1, hz: 'geyser', m: [['geyserSurf', 1]], d: () => 'Vent pulses lift you high without shaking a single fish loose' },
    { id: 'sand', n: 'Sand Skimmer', r: 0, k: 'guard', ic: 'wave', cap: 1, hz: 'sand', m: [['sandProof', 1]], d: () => 'Sandfall curtains slide off your back: they shake no fish loose' }];
  for (const g of GIFTS) g.a = M => { for (const [k, v] of g.m) { if (k === 'RUN.light') { if (typeof RUN === 'object' && RUN) RUN.light = Math.min(RUN.lightMax || 1e9, RUN.light + v); continue; } M[k] = (M[k] || 0) + v; const c = CAPS[k]; if (c) M[k] = Math.max(c[0], Math.min(c[1], +M[k].toFixed(4))); } };
  const GTAB = GIFTS.map(g => ({ id: g.id, name: g.n, key: g.m[0][0], delta: g.m[0][1], also: g.m.slice(1), cap: g.cap, rarity: ['common', 'rare', 'radiant'][g.r], w: [62, 30, 8][g.r], sw: g.sw || 0, hz: g.hz || '' }));
  const GD = {}; for (const g of GIFTS) GD[g.id] = g;
  // objectives: m 's' = summed over runs (starts with a 10–20% head start), 'r' = one run: the goal sits ~15% above your usual run (avg) and the bar starts at your usual run; g base goal; rw Sand Dollars; # in t = the goal
  const OBJS = [
    { id: 'fish', k: 'fish', m: 's', g: 50, rw: 30, t: 'Catch # glowfish', ic: 'fish' }, { id: 'cash', k: 'cash', m: 's', g: 8, rw: 30, t: 'Cash in # times', ic: 'ring' },
    { id: 'graze', k: 'graze', m: 's', g: 6, rw: 30, t: 'Graze rock # times', ic: 'wave' }, { id: 'gold', k: 'gold', m: 's', g: 3, rw: 35, t: 'Cash in at # gold rings', ic: 'ring' },
    { id: 'gift', k: 'gift', m: 's', g: 4, rw: 30, t: 'Take # Tide Gifts', ic: 'gift' }, { id: 'km', k: 'm', m: 's', g: 2500, rw: 35, t: 'Swim # in all', ic: 'map', u: 'm' },
    { id: 'wind', k: 'second', m: 's', g: 3, rw: 35, t: 'Get # Last lights', ic: 'bulb' },
    { id: 'hzj', k: 'h_jelly', m: 's', g: 4, rw: 40, t: 'Slip through # jelly blooms', ic: 'wave', hz: 'jelly' }, { id: 'hzc', k: 'h_current', m: 's', g: 4, rw: 35, t: 'Ride out # rip currents', ic: 'wave', hz: 'current' },
    { id: 'hzg', k: 'h_geyser', m: 's', g: 5, rw: 35, t: 'Pass # vent geysers', ic: 'up', hz: 'geyser' }, { id: 'hzn', k: 'h_dusk', m: 's', g: 3, rw: 45, t: 'Outswim # Dusk Fronts', ic: 'bulb', hz: 'dusk' }, { id: 'hzs', k: 'h_sand', m: 's', g: 4, rw: 35, t: 'Slip through # sandfalls', ic: 'wave', hz: 'sand' },
    { id: 'hzi', k: 'h_ink', m: 's', g: 4, rw: 35, t: 'Cross # murk clouds', ic: 'eye', hz: 'ink' }, { id: 'hzu', k: 'h_urchin', m: 's', g: 5, rw: 35, t: 'Skim past # urchin beds', ic: 'shell', hz: 'urchin' },
    { id: 'tail', k: 'tail', m: 'r', g: 15, rw: 40, t: 'Cash in a #-fish tail', ic: 'fish' }, { id: 'zone', k: 'zone', m: 'r', g: 2, rw: 40, t: 'Reach zone #', ic: 'map' },
    { id: 'score', k: 'score', m: 'r', g: 2000, rw: 40, t: 'Score # in one run', ic: 'trophy' }, { id: 'dist', k: 'm', m: 'r', g: 800, rw: 35, t: 'Swim # in one run', ic: 'map', u: 'm' },
    { id: 'grz1', k: 'graze', m: 'r', g: 5, rw: 35, t: 'Graze # times in one run', ic: 'wave' }, { id: 'kind', k: 'kind', m: 'r', g: 2, rw: 35, t: 'Pick # gifts of one kind in a run', ic: 'gift', top: 3 },
    { id: 'clean', k: 'streak', m: 'r', g: 4, rw: 40, t: 'Cash in # times in a row, no cuts', ic: 'star' }, { id: 'time', k: 't', m: 'r', g: 180, rw: 40, t: 'Keep your light alive for #', ic: 'bulb', u: 's' },
    { id: 'gold1', k: 'gold', m: 'r', g: 2, rw: 40, t: 'Cash in at # gold rings in one run', ic: 'ring' }];
  const OD = {}; for (const o of OBJS) OD[o.id] = o;
  const BK = ['score', 'm', 'zone', 'tail', 'graze', 'gold', 't', 'kind', 'streak'];
  // shrine perks: c = cost per level (530 ◎ in all; a typical player buys a perk or skin every 1–2 runs, see tools/tiderun/meta_check.mjs)
  const PERKS = [
    { id: 'light', n: 'Deep Glow', s: '+10 s light', ic: 'bulb', c: [30, 60, 100], d: l => `Start every run with ${10 * (l + 1)} s more light` },
    { id: 'ring', n: 'Rest Rings', s: '+10% rest-ring light', ic: 'ring', c: [40, 80], d: l => `Rings on calm stretches give ${10 * (l + 1)}% more light` },
    { id: 'wind', n: 'Last Ember', s: 'Last light at 3 fish', ic: 'flame', c: [60], d: () => 'Last light saves you with a tail of 3 or more (not 5)' },
    { id: 'reroll', n: 'Second Look', s: '+1 gift reroll', ic: 'swap', c: [70], d: () => 'One more reroll on every Tide Gift' },
    { id: 'gift', n: 'Tide Blessing', s: 'a free gift each run', ic: 'gift', c: [90], d: () => 'Start every run with a random common Tide Gift' }];
  const PD = {}; for (const p of PERKS) PD[p.id] = p;
  const nice = x => { const s = x < 20 ? 1 : x < 100 ? 5 : x < 1000 ? 25 : x < 5000 ? 100 : 250; return Math.max(s, Math.ceil(x / s - 1e-9) * s); }, r5 = x => Math.max(5, Math.round(x / 5) * 5);
  const um = (v, u) => u === 'm' ? (v < 1000 ? Math.floor(v) + ' m' : f1(v / 1000) + ' km') : u === 's' ? Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0') : String(Math.floor(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const otxt = o => { const d = OD[o.id]; return d ? d.t.replace('#', um(o.g, d.u)) : ''; }, opv = o => { const d = OD[o.id]; return um(Math.min(o.p, o.g), d && d.u) + ' / ' + um(o.g, d && d.u); };
  let Rc = null; function R() { const M = META; let r = M.run; if (r && r === Rc) return r; if (!r || typeof r !== 'object') r = M.run = {};
    r.v = 1; r.n = r.n || 0; if (!Array.isArray(r.obj)) r.obj = []; r.perks = Object.assign({ light: 0, gift: 0, reroll: 0, wind: 0, ring: 0 }, r.perks); r.seen = r.seen || {}; r.best = r.best || {}; r.avg = r.avg || {}; r.cool = r.cool || {}; r.done = r.done || 0; r.sdObj = r.sdObj || 0; r.gifts = r.gifts || 0; return Rc = r; }
  const MODr = () => typeof MOD === 'object' && MOD ? MOD : MOD0, hasHaz = () => typeof HAZ === 'object' && !!HAZ;
  const fresh = () => ({ on: 0, open: 0, busy: 0, first: 0, freeGot: 0, offers: 0, earned: 0, cashSince: 0, ev: 0, lastCash: -9, sk: 0, stk: {}, kinds: {}, hz: {}, cur: [], rr: 0, left: 0, auto: 1, iv: 0, t0: 0, done: null, last: null,
    r: { fish: 0, cash: 0, graze: 0, gold: 0, gift: 0, m: 0, second: 0, tail: 0, zone: 1, score: 0, streak: 0, t: 0, kind: 0 }, p0: [], f0: [], comp: [], sd: 0, fl: 0, flo: null, hk: '', hh: '' });
  let S = fresh();
  const hzn = t => { t = String(t || '').toLowerCase(); return /jel|bloom/.test(t) ? 'jelly' : /curr|rip/.test(t) ? 'current' : /ink|murk/.test(t) ? 'ink' : /urch|spine/.test(t) ? 'urchin' : /dusk|front|nip|shadow/.test(t) ? 'dusk' : /sand/.test(t) ? 'sand' : /gey|vent|updraft/.test(t) ? 'geyser' : /rock|bould/.test(t) ? 'rock' : t; };
  // ---- gifts
  function pool() { const r = R(); return GIFTS.filter(g => (S.stk[g.id] || 0) < g.cap && (!g.sw || g.sw === swi()) && (!g.hz || (r.seen[g.hz] && hasHaz()))); }
  function drawG(excl) { const z = zone(), L = pool(), out = [], take = (A, n) => { A = A.slice(); while (out.length < n && A.length) { let tw = 0; const w = A.map(g => { const x = RAR[g.r].w * (g.r === 2 ? 1 + .4 * (z - 1) : 1) * (g.hz && S.hz[g.hz] ? 2 : 1); tw += x; return x; }); let q = Math.random() * tw, i = 0; while (i < A.length - 1 && (q -= w[i]) > 0) i++; out.push(A[i]); A.splice(i, 1); } };
    take(L.filter(g => !excl.includes(g.id)), 3); if (excl.length && !out.length) return []; take(L.filter(g => !out.includes(g)), 3); return out; }
  function zone() { return Math.max(1, typeof RUN === 'object' && RUN && RUN.zone || S.r.zone || 1); }
  function take(g, pre) { const M = MODr(); g.a(M); S.stk[g.id] = (S.stk[g.id] || 0) + 1; S.last = { id: g.id, t: now() }; if (typeof RUN === 'object' && RUN && Array.isArray(RUN.gifts)) RUN.gifts.push(g.id); if (pre) return;
    S.kinds[g.k] = (S.kinds[g.k] || 0) + 1; S.r.gift++; S.r.kind = Math.max(S.r.kind, S.kinds[g.k]); R().gifts++; upd(); }
  function earn() { S.earned++; }
  function firstGift() { if (S.first && !S.freeGot && S.on && (typeof RUN === 'object' && RUN ? RUN.t : S.r.t) >= 40) { S.freeGot = 1; earn(); } }
  function ovl() { let e = document.getElementById('rmg'); if (!e) { e = document.createElement('div'); e.id = 'rmg'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Tide Gift: pick one');
      const stop = () => { if (S.open && S.auto) { S.auto = 0; const b = e.querySelector('.rmgt'); if (b) b.classList.add('off'); } }; e.addEventListener('pointermove', ev => { if (ev.target.closest && ev.target.closest('.rmgk,.rmrr')) stop(); }); e.addEventListener('pointerdown', stop);
      (typeof ui === 'object' && ui ? ui : document.body).appendChild(e); } return e; }
  const tch = () => typeof TOUCH !== 'undefined' && TOUCH;
  function cardH(g, k) { const s = S.stk[g.id] || 0, Q = RAR[g.r];
    return `<button class="rmgk r${g.r}" data-k=${k} style="--k:${k};--rc:${Q.c};--rg:${Q.c}66" aria-label="${g.n}: ${g.d(MODr())}">${tch() ? '' : `<kbd>${k + 1}</kbd>`}<span class=rmgi>${ic(g.ic)}</span><b>${g.n}</b><em>${g.d(MODr())}</em><span class=rmst>${Array.from({ length: g.cap }, (_, j) => `<i class="${j < s ? 'on' : j === s ? 'nx' : ''}"></i>`).join('')}<small>${s ? 'stack ' + (s + 1) + ' of ' + g.cap : g.cap > 1 ? 'new · stacks ×' + g.cap : 'new'}</small></span><small class=rmrt>${Q.n} · ${KIND[g.k]}</small></button>`; }
  function render() { const e = ovl(), x = S.rr; e.innerHTML = `<div class=rmgw><h3>${ic('gift')}<span>TIDE GIFT</span><small>pick one</small></h3><div class=rmgc>${S.cur.map(cardH).join('')}</div><div class=rmgf><button class="ghost rmrr"${x > 0 ? '' : ' disabled'}>${ic('swap')} Reroll${tch() ? '' : ' <kbd>R</kbd>'}<small>${x > 0 ? x + ' left' : 'none left'}</small></button><div class="bar rmgt${S.auto ? '' : ' off'}" style="--f:100%"><i></i></div></div></div>`;
    for (const b of e.querySelectorAll('.rmgk')) b.onclick = () => pick(+b.dataset.k); const rb = e.querySelector('.rmrr'); if (rb) rb.onclick = () => reroll(); }
  function kh(e) { if (!S.open) return; const c = e.code, k = c === 'Digit1' || c === 'Numpad1' ? 0 : c === 'Digit2' || c === 'Numpad2' ? 1 : c === 'Digit3' || c === 'Numpad3' ? 2 : -1;
    if (S.auto) { S.auto = 0; const b = document.getElementById('rmg'), t = b && b.querySelector('.rmgt'); if (t) t.classList.add('off'); }
    if (e.repeat) return; if (k >= 0) { e.preventDefault(); e.stopPropagation(); pick(k); } else if (c === 'KeyR') { e.preventDefault(); e.stopPropagation(); reroll(); } }
  function reroll() { if (!S.open || S.busy || S.rr <= 0) return; const L = drawG(S.cur.map(g => g.id)); if (!L.length) return; S.rr--; S.cur = L; try { tone(330, 660, .16, .1, 'triangle'); } catch (e) {} render(); }
  function pick(k, auto) { if (!S.open || S.busy) return; if (!auto && now() - S.t0 < 450) return; const g = S.cur[k]; if (!g) return; S.busy = 1; clearInterval(S.iv); take(g); try { SFX.pearl(g.r); } catch (e) {}
    const e = document.getElementById('rmg'); if (e) { const bs = e.querySelectorAll('.rmgk'); for (let j = 0; j < bs.length; j++) bs[j].classList.add(j === k ? 'pk' : 'fd'); if (bs[k] && typeof burst === 'function') burst(bs[k]); }
    try { pop(g.n.toUpperCase(), RAR[g.r].c, 1); } catch (e) {} setTimeout(() => close(!auto), auto ? 300 : 460); }
  function close(gesture) { const e = document.getElementById('rmg'); if (e) e.remove(); removeEventListener('keydown', kh, true); S.open = 0; S.busy = 0; if (typeof G === 'object' && G.st === 'gift') G.st = 'play';
    try { if (gesture) lockPointer(); curStyle(); } catch (e) {} const f = S.done; S.done = null; if (f) f(); }
  function open(L, done) { S.cur = L; S.done = done; S.open = 1; S.busy = 0; S.auto = 1; S.left = 10; S.t0 = now(); S.rr = 1 + R().perks.reroll; if (typeof G === 'object') G.st = 'gift';
    try { if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); } catch (e) {} render(); addEventListener('keydown', kh, true); try { tone(520, 1040, .22, .12, 'triangle'); } catch (e) {}
    S.iv = setInterval(() => { if (!S.open || S.busy || !S.auto || document.hidden) return; S.left -= .1; const e = document.getElementById('rmg'), b = e && e.querySelector('.rmgt'); if (b) b.style.setProperty('--f', Math.max(0, S.left * 10) + '%'); if (S.left <= 0) pick(0, 1); }, 100); }
  // ---- objectives
  function okObj(d, act, gone) { const r = R(), b = r.avg[d.k] || 0; if (gone.includes(d.id) || (r.cool[d.id] || 0) > r.n || act.some(o => o.id === d.id || (OD[o.id] && OD[o.id].k === d.k))) return false;
    if (d.hz && (!r.seen[d.hz] || act.some(o => OD[o.id] && OD[o.id].hz))) return false; if (d.m === 'r' && !(b > 0)) return false; if (d.top && b >= d.top) return false; return true; }
  function mkObj(d) { const r = R(), lv = Math.min(8, r.done / 3 | 0), b = r.avg[d.k] || 0; let g, p;
    if (d.m === 's') { g = nice(d.g * (1 + .25 * lv)); p = Math.min(g - 1, Math.max(1, Math.round(g * (.1 + .1 * Math.random())))); } else { g = d.g < 10 ? Math.max(d.g, Math.floor(b) + 1) : Math.max(d.g, nice(b * 1.15)); p = Math.min(Math.round(b), g - 1); }
    return { id: d.id, g, p, rw: r5(d.rw * (1 + .1 * lv)), d: 0, a: 0, st: 0, lp: p }; }
  function fillObj(gone) { const r = R(); r.obj = r.obj.filter(o => OD[o.id] && !o.d && !(o.st >= 3 || (OD[o.id].m === 'r' && o.a >= 6) ? (r.cool[o.id] = r.n + 5, gone.push(o.id)) : 0)).slice(0, 3); while (r.obj.length < 3) { let C = OBJS.filter(d => okObj(d, r.obj, gone)); if (!C.length) C = OBJS.filter(d => okObj(d, r.obj, [])); if (!C.length) break; r.obj.push(mkObj(C[Math.random() * C.length | 0])); } }
  function upd() { if (!S.on) return; const r = R(); for (const k of BK) if ((S.r[k] || 0) > (r.best[k] || 0)) r.best[k] = S.r[k];
    r.obj.forEach((o, i) => { if (o.d) return; const d = OD[o.id]; if (!d) return; const v = S.r[d.k] || 0; o.p = d.m === 's' ? Math.min(o.g, (S.p0[i] || 0) + v) : Math.max(o.p, Math.min(o.g, v)); if (o.p >= o.g) fin(o); }); }
  function fin(o) { const r = R(); o.d = 1; o.p = o.g; r.done++; r.sdObj += o.rw; S.comp.push(o.id); S.sd += o.rw; S.fl = now() + 3500; S.flo = o;
    try { pop('✔ ' + otxt(o), '#7fffe0', 1); SFX.pearl(2); } catch (e) {} if (typeof sdAdd === 'function') sdAdd(o.rw, 'objective'); }
  function sync() { if (!S.on) return; const u = typeof RUN === 'object' && RUN; if (u) { if (u.dist > S.r.m) S.r.m = u.dist; if (u.t > S.r.t) S.r.t = u.t; if (u.zone > S.r.zone) S.r.zone = u.zone; } if (typeof G === 'object' && G.score > S.r.score) S.r.score = G.score; firstGift(); upd(); }
  function bank() { sync(); if (typeof metaSave === 'function') metaSave(); }
  function rowH(o, i, end) { const d = OD[o.id], f = Math.round(100 * Math.min(o.p, o.g) / o.g), f0 = end ? Math.min(f, Math.round(100 * Math.min(S.f0[i] == null ? o.p : S.f0[i], o.g) / o.g)) : f, gain = end && S.p0[i] != null && d.m === 's' ? Math.min(o.p, o.g) - S.p0[i] : 0;
    return `<div class="dob rmo${o.d ? ' done' : ''}"><span>${ic(d.ic)}${otxt(o)}</span><div class=bar style="--f:${f}%;--f0:${f0}%"><i></i></div><small>${o.d ? (typeof IC === 'object' ? IC.check : '') + ' done · +' + o.rw + ' ◎' + (end && S.comp.includes(o.id) ? ' · new one next run' : '') : opv(o) + (gain > 0 ? ' · +' + um(gain, d.u) + ' this run' : d.m === 'r' && end ? ' · your usual run' : '') + ' · ◎ ' + o.rw}</small></div>`; }
  function hudHTML() { if (!S.on) return ''; sync(); let h, k; if (S.flo && now() < S.fl) { k = 'f' + S.flo.id; h = `<div class="rmhud ok">${typeof IC === 'object' ? IC.check : ''}<span class=rmht>${otxt(S.flo)}</span><b>+${S.flo.rw} ◎</b></div>`; }
    else { let o = null, q = -1; for (const x of R().obj) if (!x.d && x.p / x.g > q) { q = x.p / x.g; o = x; } if (!o) return ''; const f = Math.round(100 * Math.min(o.p, o.g) / o.g); k = o.id + f + o.p;
      if (k === S.hk) return S.hh; h = `<div class=rmhud><span class=rmhi>${ic(OD[o.id].ic)}</span><span class=rmht>${otxt(o)}</span><div class=bar style="--f:${f}%"><i></i></div><b>${opv(o).replace(' / ', '/')}</b></div>`; }
    if (k === S.hk) return S.hh; S.hk = k; return S.hh = typeof glyph === 'function' ? glyph(h) : h; }
  function objHTML(end) { const r = R(); if (!r.obj.length) fillObj([]); const h = r.obj.map((o, i) => rowH(o, i, end)).join(''); return typeof glyph === 'function' ? glyph(h) : h; }
  function giftsHTML() { const L = typeof RUN === 'object' && RUN && Array.isArray(RUN.gifts) ? RUN.gifts : []; if (!L.length) return ''; const c = {}; for (const id of L) c[id] = (c[id] || 0) + 1;
    return `<div class=rmgl>${Object.keys(c).filter(id => GD[id]).map(id => `<span style="--rc:${RAR[GD[id].r].c}">${ic(GD[id].ic)}${GD[id].n}${c[id] > 1 ? ' ×' + c[id] : ''}</span>`).join('')}</div>`; }
  // after the first run that reaches zone 2: seed 'Reach zone 3' at 2/3 (the zone-3 hazards get a pull); it takes a free slot, else replaces the unfinished objective with the least progress
  function zseed() { const r = R(), z = Math.max(r.best.zone || 0, S.r.zone || 0); if (r.zseed || z < 2 || z >= 3) return; r.zseed = 1; if (r.obj.some(o => o.id === 'zone' && !o.d)) return; const lv = Math.min(8, r.done / 3 | 0), o = { id: 'zone', g: 3, p: 2, rw: r5(OD.zone.rw * (1 + .1 * lv)), d: 0, a: 0, st: 0, lp: 2 };
    let i = r.obj.length < 3 ? r.obj.length : -1; if (i < 0) { let q = 2; r.obj.forEach((x, j) => { if (!x.d && x.p / x.g < q) { q = x.p / x.g; i = j; } }); } if (i < 0) { r.zseed = 0; return; } r.obj[i] = o; S.p0[i] = 2; S.f0[i] = 0; if (typeof metaSave === 'function') metaSave(); }
  function endHTML() { if (!S.on && !S.comp.length && !S.p0.length) return ''; zseed(); bank(); const n = S.comp.length;
    return `<div class=rmend><h4>${ic('star')}Kept from this run<small>${n ? n + ' objective' + (n > 1 ? 's' : '') + ' done · +' + S.sd + ' ◎' : 'progress carries to your next run'}</small></h4>${objHTML(1)}${giftsHTML()}</div>`.replace(/◎/g, typeof IC === 'object' ? IC.sd : '◎'); }
  // ---- shrine
  const SH = { conf: '', ct: 0 };
  const lvl = id => R().perks[id] || 0, cost = id => { const p = PD[id], l = lvl(id); return p && l < p.c.length ? p.c[l] : 0; };
  function buy(id) { const p = PD[id], c = cost(id); if (!p || !c || META.sd < c) return false; META.sd -= c; R().perks[id] = lvl(id) + 1; if (typeof metaSave === 'function') metaSave(); try { SFX.pearl(1); toast('Tide Shrine: ' + p.n + (p.c.length > 1 ? ' ' + lvl(id) : '')); metaUI(); } catch (e) {} return true; }
  function shrineHTML() { const sd = META.sd, sdi = typeof IC === 'object' ? IC.sd : '◎';
    return `<div class="pan rmsh"><h3>${ic('pearl')}Tide Shrine<small>${sdi} ${sd}</small></h3><p class=rmsp>Small blessings that stay with you for every run.</p>` + PERKS.map(p => { const l = lvl(p.id), mx = l >= p.c.length, c = mx ? 0 : p.c[l], can = !mx && sd >= c, cf = SH.conf === p.id;
      return `<div class="rmpk${mx ? ' mx' : ''}"><span class=rmpi>${ic(p.ic)}</span><span class=rmpt><b>${p.n}</b><small>${mx ? p.d(l - 1) : p.d(l)}</small>${p.c.length > 1 ? `<span class=rmpp>${p.c.map((_, j) => `<i${j < l ? ' class=on' : ''}></i>`).join('')}</span>` : ''}</span><button class="rmb${can ? ' gold' : ''}${cf ? ' conf' : ''}" data-id=${p.id}${can ? '' : ' disabled'} aria-label="${p.n}${mx ? ', owned' : ', ' + c + ' Sand Dollars'}">${mx ? (typeof IC === 'object' ? IC.check : '') + ' OWNED' : (cf ? 'CONFIRM · ' : '') + sdi + ' ' + c}</button></div>`; }).join('') + `<small class=rmsn>${SH.conf ? 'Tap again to buy' : 'Tap a price twice to buy'}</small></div>`; }
  function shrineBind(el) { if (!el) return; const box = el.classList && el.classList.contains('rmsh') ? el : el.querySelector('.rmsh'); if (!box) return;
    for (const b of box.querySelectorAll('.rmb')) b.onclick = () => { const id = b.dataset.id; if (b.disabled) return;
      if (SH.conf !== id) { SH.conf = id; clearTimeout(SH.ct); SH.ct = setTimeout(() => { SH.conf = ''; redraw(box); }, 3000); try { SFX.click(); } catch (e) {} redraw(box); return; }
      clearTimeout(SH.ct); SH.conf = ''; if (buy(id)) { const nb = redraw(box), x = nb && nb.querySelector(`.rmb[data-id=${id}]`); if (x && typeof burst === 'function') burst(x); } else redraw(box); }; }
  function redraw(box) { if (!box.isConnected) return null; const t = document.createElement('div'); t.innerHTML = shrineHTML(); const nb = t.firstChild; box.replaceWith(nb); shrineBind(nb); return nb; }
  function affordablePerk() { let best = null; for (const p of PERKS) { const c = cost(p.id); if (c && META.sd >= c && (!best || c < best.cost)) best = { id: p.id, name: p.s, cost: c }; } return best; }
  function nextPerk() { let best = null; for (const p of PERKS) { const c = cost(p.id); if (c && (!best || c < best.p)) best = { n: p.n, p: c, id: p.id }; } return best; }
  const cl = v => Math.max(0, Math.min(1, v));
  return {
    reset() { const r = R(), M = MODr(), gone = r.obj.filter(o => o.d).map(o => o.id); if (S.open) { clearInterval(S.iv); const e = typeof document === 'object' && document.getElementById('rmg'); if (e) e.remove(); removeEventListener('keydown', kh, true); }
      Object.assign(M, MOD0); if (S.on) for (const k of BK) r.avg[k] = r.avg[k] ? +(r.avg[k] * .6 + (S.r[k] || 0) * .4).toFixed(1) : S.r[k] || 0; if (S.on) for (const o of r.obj) { o.a = (o.a || 0) + 1; o.st = o.p > (o.lp == null ? -1 : o.lp) ? 0 : (o.st || 0) + 1; o.lp = o.p; } r.n++; S = fresh(); S.on = 1; S.first = r.n === 1; fillObj(gone); zseed(); S.p0 = r.obj.map(o => o.p); S.f0 = S.p0.slice();
      const P = r.perks; if (typeof RUN === 'object' && RUN) RUN.light += 10 * P.light; M.windTail = P.wind ? 3 : 5; M.restLight = 1 + .1 * P.ring;
      if (P.gift) { const L = pool().filter(g => g.r === 0 && !g.hz); if (L.length) { const g = L[Math.random() * L.length | 0]; take(g, 1); try { pop('TIDE BLESSING: ' + g.n.toUpperCase(), RAR[0].c, 1); } catch (e) {} } }
      if (typeof metaSave === 'function') metaSave(); },
    onEvent(kind, v) { if (!S.on) return; S.ev++; const x = S.r;
      if (kind === 'fish') x.fish += v == null ? 1 : v;
      else if (kind === 'cash' || (kind === 'cashGold' && S.lastCash !== S.ev - 1)) { if (v != null && v < 1) return; x.cash++; x.tail = Math.max(x.tail, v || 0); S.sk++; x.streak = Math.max(x.streak, S.sk); S.lastCash = S.ev;
        if (++S.cashSince >= (zone() <= 1 ? 3 : zone() === 2 ? 4 : 5)) { S.cashSince = 0; earn(); } if (kind === 'cashGold') x.gold++; }
      else if (kind === 'cashGold') x.gold++;
      else if (kind === 'graze') x.graze++;
      else if (kind === 'cut') S.sk = 0;
      else if (kind === 'zone') x.zone = Math.max(x.zone, v | 0);
      else if (kind === 'beat') S.beat = v;
      else if (kind === 'haz' || kind === 'hazSeen') { const t = hzn(v); R().seen[t] = 1; S.hz[t] = 1; if (kind === 'haz') x['h_' + t] = (x['h_' + t] || 0) + 1; }
      else if (kind === 'second') x.second++;
      else if (kind === 'light0') { bank(); return; }
      sync(); },
    wantOffer() { firstGift(); return S.on && !S.open && S.earned > 0 && pool().length > 0; },
    pending() { firstGift(); return S.on ? S.earned : 0; },
    offer(done) { if (S.open) return; if (S.earned > 0) S.earned--; S.offers++; const L = drawG([]); if (!L.length || typeof document !== 'object') { if (done) done(); return; } open(L, done); },
    visual() { const M = MODr(), l = S.last; return { catchGlow: cl((M.catchR - 1) / .95), ringPull: cl((M.ringMag - 1) / 1.6), ringSize: cl((M.ringRad - 1) / .85), speed: cl((M.perFish - 1) / .15), loose: cl((M.looseWin - 1) / 1.6), streak: cl((M.streakCap - 4) / 2),
      lightFlow: cl((M.lightPerCash - 1) / .2), ember: cl((1 - M.drain) / .15), cool: cl((1 - M.cdMul) / .5), graze: cl(M.graze2 / 2), thick: M.cutHalf ? 1 : 0, dusk: M.nipBlock ? 1 : 0, sand: M.sandProof ? 1 : 0, tide: cl((M.currentRide - 1) / 1), murk: M.inkSight ? 1 : 0, spine: M.urchinProof ? 1 : 0, updraft: M.geyserSurf ? 1 : 0,
      last: l && now() - l.t < 3000 ? l.id : '', lastK: l ? cl(1 - (now() - l.t) / 3000) : 0 }; },
    hudHTML, endHTML, bestZone: () => Math.max(1, R().best.zone || 0, S.r.zone || 0), objHTML: () => objHTML(0), shrineHTML, shrineBind, affordablePerk, buy, nextPerk,
    merge(a, b) { if (!b || typeof b !== 'object') return a; if (!a || typeof a !== 'object') return JSON.parse(JSON.stringify(b)); const mx = k => { a[k] = Math.max(a[k] || 0, b[k] || 0); };
      if ((b.n || 0) > (a.n || 0) && Array.isArray(b.obj)) a.obj = JSON.parse(JSON.stringify(b.obj)); else if (b.n === a.n && Array.isArray(b.obj) && Array.isArray(a.obj)) for (const o of a.obj) { const c = b.obj.find(q => q.id === o.id); if (c) { o.p = Math.max(o.p, c.p || 0); o.d = o.d || c.d ? 1 : 0; } }
      for (const k of ['n', 'done', 'sdObj', 'gifts']) mx(k); for (const s of ['perks', 'best', 'avg']) { a[s] = a[s] || {}; for (const k in b[s] || {}) a[s][k] = Math.max(a[s][k] || 0, b[s][k] || 0); } a.seen = Object.assign({}, b.seen, a.seen); Rc = null; return a; },
    GIFTS: GTAB, CAPS, gifts: GIFTS, objs: OBJS, perks: PERKS, MOD0, _S: () => S, _R: R, _draw: drawG, _take: id => take(GD[id]), _pool: pool, _render: render,
    css: `#rmg{position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 55%,#02202c99,#010c12dd);animation:rmF .2s ease-out}
.rmgw{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:100%;max-height:100%}
#rmg .rmgw h3{margin:0;text-transform:none;opacity:1;display:flex;align-items:center;gap:10px;font:400 32px/1 Lil,system-ui;letter-spacing:.06em;color:var(--gold);text-shadow:0 3px 0 #5a2a00,0 0 18px #ffb43a88}#rmg .rmgw h3 .ic{width:30px;height:30px;filter:drop-shadow(0 0 8px #ffb43a)}#rmg .rmgw h3 small{font:800 14px Nun,system-ui;color:var(--mut);letter-spacing:.02em;text-shadow:none}
.rmgc{display:flex;gap:16px;justify-content:center;align-items:stretch}
#ui .rmgk{flex-direction:column;justify-content:flex-start;gap:6px;width:212px;min-height:268px;padding:18px 14px 12px;border-radius:20px;border:3px solid var(--rc);background:linear-gradient(180deg,#145f78,#08304a 72%);box-shadow:inset 0 2px 0 #ffffff38,0 5px 0 #02202c,0 0 26px var(--rg);text-align:center;text-shadow:none;font:700 14px/1.3 Nun,system-ui;overflow:hidden;animation:rmP .44s cubic-bezier(.2,1.5,.4,1) both;animation-delay:calc(var(--k)*90ms)}
#ui .rmgk.r1{background:linear-gradient(180deg,#45307e,#1b1140 74%)}#ui .rmgk.r2{background:linear-gradient(180deg,#7a5c14,#33270a 74%)}
#ui .rmgk.r2:after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,#0000 35%,#fff3c055 50%,#0000 65%) 0 0/250% 100%;animation:rmS 2.4s linear infinite}
#ui .rmgk:hover:not(:disabled){transform:translateY(-4px);filter:brightness(1.15)}
.rmgk kbd{position:absolute;top:9px;left:9px;margin:0}
.rmgi{width:66px;height:66px;border-radius:50%;display:grid;place-items:center;margin:2px auto;color:var(--rc);background:radial-gradient(var(--rg),#0000 70%)}#rmg .rmgi .ic{width:42px;height:42px;filter:drop-shadow(0 0 8px var(--rc))}
#ui .rmgk b{font:400 22px/1.1 Lil,system-ui;color:#fff;letter-spacing:.03em;text-shadow:0 2px 0 #0008}
.rmgk em{font:800 14px/1.32 Nun,system-ui;font-style:normal;color:var(--txt);flex:1}
.rmst{display:flex;align-items:center;justify-content:center;gap:4px}.rmst i{width:16px;height:6px;border-radius:3px;background:#0008}.rmst i.on{background:var(--rc)}.rmst i.nx{background:var(--rc);animation:rmB .8s ease-in-out infinite alternate}#ui .rmst small{margin:0 0 0 4px;font:800 12px Nun;color:var(--mut);opacity:1}
#ui .rmgk .rmrt{font:900 12px Nun;letter-spacing:.08em;text-transform:uppercase;color:var(--rc);opacity:1;margin:0}
#ui .rmgk.pk{animation:rmK .45s ease-out both;z-index:1}#ui .rmgk.fd{opacity:.2;transform:scale(.9);transition:opacity .25s,transform .25s;animation:none}
.rmgf{display:flex;align-items:center;gap:14px;width:min(560px,100%)}#ui .rmrr{height:44px;padding:0 14px;flex:none;gap:6px}#ui .rmrr .ic{width:20px;height:20px}#ui .rmrr small{margin:0 0 0 4px;display:inline}.rmgf .bar{flex:1;height:6px;transition:opacity .3s}.rmgf .bar>i{transition:width .1s linear}.rmgf .bar.off{opacity:0}
@keyframes rmF{from{opacity:0}}@keyframes rmP{from{opacity:0;transform:translateY(34px) scale(.7)}to{opacity:1;transform:none}}@keyframes rmK{0%{transform:none}45%{transform:scale(1.14)}to{transform:scale(1.06)}}@keyframes rmS{from{background-position:150% 0}to{background-position:-150% 0}}@keyframes rmB{to{opacity:.35}}
@media (orientation:landscape) and (max-height:540px){#rmg{padding:8px}.rmgw{gap:8px}#rmg .rmgw h3{font-size:22px}#rmg .rmgw h3 .ic{width:22px;height:22px}.rmgc{gap:10px}#ui .rmgk{width:min(30vw,200px);min-height:0;padding:10px 10px 8px;gap:4px}.rmgi{width:42px;height:42px;margin:0 auto}#rmg .rmgi .ic{width:28px;height:28px}#ui .rmgk b{font-size:17px}.rmgk em{font-size:13px}#ui .rmrr{height:36px}}
@media (orientation:portrait) and (max-width:620px){.rmgc{flex-direction:column;width:min(440px,100%);gap:10px}#ui .rmgk{width:auto;min-height:0;display:grid;grid-template-columns:52px 1fr;grid-template-areas:"i b" "i e" "i s" "i r";align-items:center;column-gap:12px;row-gap:3px;text-align:left;padding:10px 12px}.rmgi{grid-area:i;width:52px;height:52px;margin:0}#rmg .rmgi .ic{width:34px;height:34px}#ui .rmgk b{grid-area:b;font-size:18px}.rmgk em{grid-area:e;font-size:13px}.rmst{grid-area:s;justify-content:flex-start}#ui .rmgk .rmrt{grid-area:r}.rmgk kbd{display:none}#rmg .rmgw h3{font-size:24px}}
.rmhud{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:12px;background:#021820b8;border:1px solid var(--edge);font:800 12px/1.2 Nun,system-ui;color:var(--txt);max-width:300px;box-sizing:border-box}#ui .rmhud .ic{width:16px;height:16px;flex:none}.rmhi{color:var(--cy);display:flex}.rmht{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.rmhud .bar{width:48px;height:6px;flex:none}.rmhud b{color:#ffe7a0;font-weight:900;white-space:nowrap;display:inline-flex;align-items:center;gap:3px}.rmhud.ok{border-color:#7fffe0;color:#7fffe0;animation:rmK .5s ease-out}
.rmend{margin:8px auto 4px;max-width:440px;text-align:left}#ui .rmend h4{text-transform:none;letter-spacing:.02em;display:flex;align-items:center;gap:6px;margin:0 0 2px;font:400 17px Lil,system-ui;color:#ffe7a0}#ui .rmend h4 small{margin-left:auto;font:800 12px Nun,system-ui;color:var(--mut);display:inline-flex;align-items:center;gap:4px}#ui .rmend .ic,#ui .rmo .ic{width:18px;height:18px;vertical-align:-3px;margin-right:4px}#ui .rmo small .ic{width:14px;height:14px;margin:0}
.rmend .bar>i{animation:rmFill 1.1s .35s cubic-bezier(.3,.7,.3,1) both}@keyframes rmFill{from{width:var(--f0)}to{width:var(--f)}}
.rmgl{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.rmgl span{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:10px;border:1px solid var(--rc);color:var(--rc);font:800 12px Nun,system-ui;background:#021820aa}#ui .rmgl .ic{width:14px;height:14px}
.rmsh{padding:14px 18px 14px;width:min(560px,94vw);box-sizing:border-box;text-align:left}#ui .rmsh h3{text-transform:none;opacity:1;letter-spacing:.03em;display:flex;align-items:center;gap:8px;margin:0;font:400 22px Lil,system-ui;color:#ffe7a0}#ui .rmsh h3 .ic{width:24px;height:24px}#ui .rmsh h3 small{margin-left:auto;display:inline-flex;align-items:center;gap:5px;font:400 18px Lil}.rmsp{margin:4px 0 6px;font-size:13px;color:var(--mut)}
.rmpk{display:grid;grid-template-columns:40px 1fr auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #7ff3ff1c}.rmpi{color:var(--cy);display:grid;place-items:center}#ui .rmpi .ic{width:28px;height:28px}.rmpt{display:flex;flex-direction:column;gap:2px;min-width:0}.rmpt b{font-size:15px}.rmpt small{font-size:12px;color:var(--mut)}.rmpp{display:flex;gap:3px}.rmpp i{width:16px;height:6px;border-radius:3px;background:#021620}.rmpp i.on{background:var(--gold)}.rmpk.mx .rmpi{color:#7fffe0}
#ui .rmsh .rmb{height:42px;min-width:100px;padding:0 12px;font-size:16px}#ui .rmsh .rmb .ic{width:18px;height:18px}#ui .rmsh .rmb.conf{animation:gft .5s ease-in-out infinite alternate}.rmsn{display:block;margin-top:4px;font-size:12px;color:var(--mut)}
@media (orientation:landscape) and (max-height:540px){.rmend{margin:4px auto 0}.rmend .dob{padding:4px 0}.rmend .dob span{font-size:13px}.rmpk{padding:5px 0}#ui .rmsh .rmb{height:36px}.rmsp{display:none}}` };
})();
