// ------------------------------------------------------------------ meta: swimmers, skins, Sand Dollars, daily objectives, achievements, best dives
// (inserted into the game script before the menu starts; everything here is hoisted with `var`/function so the hooks above can call it)
var SWIM = [
  { id: 'manta', n: 'Manta', price: 0, base: 15, per: .25, scale: .7, d: 'Balanced and graceful. HOVER slows you right down for tight turns.' },
  { id: 'turtle', n: 'Shellback', price: 300, base: 13, per: .22, scale: .9, d: 'Slower but sturdy. Its shell blocks one cut, then recharges for 25 s (a blocked cut never counts as a cut). HOVER stops almost dead and turns on the spot.' },
  { id: 'sail', n: 'Sailfin', price: 500, base: 17, per: .25, scale: .95, d: 'Fast. DASH bursts to 1.8× speed for half a second (5 s recharge); a ring passed during a Dash pays ×1.5, and ×3 on gold. Turns 20% wider above 25 m/s.' }];
var SKINS = [['Classic', 'Abyss Lantern', 'Reef Coral'], ['Loggerhead', 'Jade Shell', 'Midnight Lantern'], ['Blue Marlin', 'Sunset Chrome', 'Electric Stripe']];
var SKIN_PRICE = [0, 150, 250], INK_PRICE = 400;
var SKIN_CSS = [['linear-gradient(135deg,#0b0f16,#5c6670)', 'radial-gradient(circle at 30% 40%,#3af 0 8%,#020409 9%) 0 0/14px 14px,#020409', 'repeating-linear-gradient(60deg,#b8402f 0 8px,#f29530 8px 14px)'],
  ['repeating-linear-gradient(45deg,#5b4420 0 9px,#2a1c08 9px 11px)', 'repeating-linear-gradient(45deg,#1e7a5c 0 9px,#c8f0d8 9px 11px)', 'repeating-linear-gradient(45deg,#070b14 0 9px,#33c8ff 9px 11px)'],
  ['linear-gradient(90deg,#0c1f4a,#2a5fb0 60%,#c7ccd2)', 'linear-gradient(90deg,#f28a2e,#b4307f)', 'repeating-linear-gradient(90deg,#060607 0 10px,#c8ff3a 10px 13px)']];
var INK_CSS = 'repeating-linear-gradient(20deg,#f2efe6 0 7px,#141414 7px 8px)';
var META, CGNAME = null, INP_T = 0;
var ACH = [
  ['first_light', 'First Light', 'Catch your first glowfish', 10], ['tail10', 'Tail of Ten', 'Carry 10 fish at once', 10], ['tail40', 'Living Comet', 'Carry 40 fish at once', 25], ['tail80', 'Star River', 'Carry 80 fish at once', 50],
  ['first_cash', 'First Cash', 'Fly a tail of fish through a ring', 10], ['cash500', 'Big Spender', 'One cash-in worth 500 points', 25], ['cash2000', 'Jackpot', 'One cash-in worth 2,000 points', 50], ['gold', 'Gold Standard', 'Cash in at a gold ring', 10],
  ['streak', 'Clean Streak', 'Three cash-ins of 10+ fish in a row with no cut', 25], ['graze10', 'Close Shave', '10 grazes in one dive', 25], ['untouch', 'Untouchable', 'Finish a dive with a pearl and no cuts', 50],
  ['pearl1', 'First Pearl', 'Earn a score pearl', 10], ['pearl3', 'Pearl Diver', 'Earn all three pearls in a dive', 50], ['secret', 'Treasure Hunter', 'Find a secret pearl', 25], ['key', 'Keymaster', 'Open a locked grotto', 25],
  ['rings', 'Ring Collector', 'Fill every ring in a dive', 50], ['c0', 'Kelp Plains Complete', 'All pearls, rings and secrets in Kelp Plains', 50], ['c1', 'Wreck Canyons Complete', 'All pearls, rings and secrets in Wreck Canyons', 50],
  ['c2', 'Night of the Isles Complete', 'All pearls, rings and secrets in Night of the Isles', 50], ['whale', 'Whale Song', 'Hear a whale sing in Endless', 25], ['mantas', 'Not Alone', 'Meet a group of wild mantas in Endless', 25],
  ['slip', 'Slipstream', 'Dash through a ring carrying 30+ fish (Sailfin)', 25], ['cave', 'Spelunker', 'Swim through a cave in Endless', 25], ['haul', 'Long Haul', 'Swim 5 km in one Endless session', 50],
  ['daily3', 'Daily Diver', 'Complete all three daily objectives in a day', 25], ['regular', 'Regular', 'Complete daily objectives on 7 different days', 50], ['friend', 'New Friend', 'Unlock a second swimmer', 10],
  ['pod', 'Full Pod', 'Unlock every swimmer', 25], ['shell5', 'Shell Game', 'The shell blocks 5 cuts in one dive (Shellback)', 25], ['inkmaster', 'Ink Master', 'Complete any dive: unlocks the Boiling Ink skin', 50]];
// daily objectives: one from each tier; k = event kind, g = goal, sw = only offered when that swimmer is owned
var DPOOL = [
  [{ k: 'fish', g: 30, t: 'Catch 30 glowfish' }, { k: 'cash', g: 3, t: 'Cash in 3 times' }, { k: 'graze', g: 3, t: 'Graze rock or a jelly 3 times' }, { k: 'endm', g: 800, t: 'Swim 800 m in Endless' }, { k: 'pearl', g: 1, t: 'Earn a pearl in any dive' }, { k: 'tail', g: 15, t: 'Carry 15 fish at once' }],
  [{ k: 'cashN', g: 20, t: 'Cash in a 20-fish tail' }, { k: 'rings', g: 6, t: 'Fly through 6 rings in one dive' }, { k: 'secret', g: 1, t: 'Find a secret pearl' }, { k: 'score', g: 3000, t: 'Score 3,000 in one dive' }, { k: 'endm', g: 2000, t: 'Swim 2 km in Endless' },
   { k: 'whale', g: 1, t: 'Watch a whale sing in Endless' }, { k: 'mantas', g: 1, t: 'Meet a group of wild mantas in Endless' }, { k: 'grotto', g: 1, t: 'Open a locked grotto' }, { k: 'shell', g: 2, t: 'Block 2 cuts with the Shellback shell', sw: 1 }, { k: 'dashring', g: 2, t: 'Dash through 2 rings with the Sailfin', sw: 2 }],
  [{ k: 'pearl', g: 2, t: 'Earn 2 pearls in one dive' }, { k: 'cashN', g: 40, t: 'Cash in a 40-fish tail' }, { k: 'clean', g: 1, t: 'Finish a dive with a pearl and no cuts' }, { k: 'score', g: 6000, t: 'Score 6,000 in one dive' }, { k: 'streak', g: 1, t: 'Three cash-ins of 10+ fish in a row, no cut' }]];
var DREW = [30, 40, 60], DBONUS = 50, ENDSD_CAP = 40;
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function hstr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function metaDefault() { return { v: 1, sd: 0, own: [1, 0, 0], skins: [[1, 0, 0], [1, 0, 0], [1, 0, 0]], ink: 0, sel: 0, skin: [0, 0, 0], ach: {}, days: [], daily: { date: '', ids: [], prog: [0, 0, 0], done: [0, 0, 0], rr: 0, bonus: 0 }, hs: [[], [], [], []], endSD: { date: '', n: 0 }, tot: { shell: 0 } }; }
function metaLoad() { const m = Object.assign(metaDefault(), LS.get('meta', {})); for (const k of ['own', 'skin']) if (!Array.isArray(m[k]) || m[k].length < 3) m[k] = metaDefault()[k]; if (!Array.isArray(m.hs) || m.hs.length < 4) m.hs = metaDefault().hs; return m; }
META = metaLoad();
function metaSave() { LS.set('meta', META); try { if (CG.sdk && CG.sdk.data) CG.sdk.data.setItem('lt_meta', JSON.stringify(META)); } catch (e) {} }
// CrazyGames cloud save: unlocks, achievements and score lists merge as a union; the balance takes the larger of the two, never the sum
function metaCloud() { try { const S = CG.sdk; if (!S) return; if (S.data) { const raw = S.data.getItem('lt_meta'); if (raw) { const c = Object.assign(metaDefault(), JSON.parse(raw)), m = META;
      for (let i = 0; i < 3; i++) { m.own[i] = m.own[i] || c.own[i] ? 1 : 0; for (let j = 0; j < 3; j++) m.skins[i][j] = m.skins[i][j] || (c.skins[i] && c.skins[i][j]) ? 1 : 0; }
      m.ink = m.ink || c.ink ? 1 : 0; m.sd = Math.max(m.sd, c.sd); for (const k in c.ach) if (!m.ach[k]) m.ach[k] = c.ach[k]; m.days = [...new Set([...m.days, ...(c.days || [])])];
      for (let i = 0; i < 4; i++) { const key = e => (e.s || e.m) + '|' + e.d + '|' + e.w; const seen = new Set(m.hs[i].map(key)); for (const e of c.hs[i] || []) if (!seen.has(key(e))) m.hs[i].push(e); m.hs[i].sort((a, b) => (b.s || b.m) - (a.s || a.m)); m.hs[i].length = Math.min(m.hs[i].length, 10); }
      if (c.daily && c.daily.date > m.daily.date) m.daily = c.daily; else if (c.daily && c.daily.date === m.daily.date) for (let i = 0; i < 3; i++) { m.daily.prog[i] = Math.max(m.daily.prog[i], c.daily.prog[i] || 0); m.daily.done[i] = m.daily.done[i] || c.daily.done[i] ? 1 : 0; }
      metaSave(); } else metaSave(); }
    if (S.user && S.user.isUserAccountAvailable) { S.user.getUser().then(u => { CGNAME = u && u.username || null; }).catch(() => {}); if (S.user.addAuthListener) S.user.addAuthListener(u => { CGNAME = u && u.username || null; }); }
    metaUI(); } catch (e) {} }
// ---- swimmer in use (only for this run; the menu shows the selection)
var SWI = 0;
function swim() { return SWIM[SWI]; }
function swimStart() { SWI = META.own[META.sel] ? META.sel : 0; G.shellCd = 0; G.shellFx = 0; G.shellBlocks = 0; G.dashT = 0; G.dashCd = 0; G.dashWin = 0; G.diveRings = 0; G.cleanRun = 0; G.sessM = 0; G.whaleM = 0; G.mantaM = 0; G.caveT = 0; G.gzId = -1; GZ.clear(); G.sdRun = 0;
  const b = $('#bflare'); if (b) b.textContent = SWI === 2 ? 'DASH' : 'HOVER'; }
var GZ = new Map();
function skinCode() { return META.inkSel && META.ink ? 3 : META.skin[SWI] || 0; }
// ---- Sand Dollars
function sdAdd(n, why) { if (!n) return; META.sd += n; metaSave(); toast('+' + n + ' ◎  ' + why); metaUI(); }
// ---- toasts (achievements, dailies): queued, small, at the top edge, never over the play area
var TQ = [], tqT = 0;
function toast(t) { TQ.push(t); }
function toastTick(dt) { const e = $('#toast'); if (!e) return; if (tqT > 0) { tqT -= dt; if (tqT <= 0) e.style.opacity = 0; return; } if (!TQ.length) return; e.textContent = TQ.shift(); e.style.opacity = 1; tqT = 2.6; }
// ---- achievements
function achGive(id) { if (META.ach[id]) return; const a = ACH.find(x => x[0] === id); if (!a) return; META.ach[id] = Date.now();
  toast('🏆 ' + a[1]); let r = a[3]; if (id === 'inkmaster') { if (META.ink) r += 150; else { META.ink = 1; toast('Unlocked: Boiling Ink skin'); } } sdAdd(r, a[1]); }
// ---- daily objectives
function dailyFresh() { const t = today(), d = META.daily; if (d.date && t < d.date) return; if (d.date === t && d.ids.length === 3) return;  // the clock going backwards never rerolls
  const h = hstr('lt' + t); d.date = t; d.ids = [0, 1, 2].map(k => dPick(k, h, -1)); d.prog = [0, 0, 0]; d.done = [0, 0, 0]; d.rr = 0; d.bonus = 0; metaSave(); }
function dAvail(k) { return DPOOL[k].map((o, i) => i).filter(i => !DPOOL[k][i].sw || META.own[DPOOL[k][i].sw]); }
function dPick(k, h, not) { const a = dAvail(k).filter(i => i !== not); return a[(h >>> (k * 5)) % a.length]; }
function dObj(k) { return DPOOL[k][META.daily.ids[k]]; }
function dailyReroll(k) { const d = META.daily; if (d.rr || d.done[k]) return; d.rr = 1; d.ids[k] = dPick(k, hstr('rr' + d.date + k), d.ids[k]); d.prog[k] = 0; metaSave(); metaUI(); }
function dailyWants(kind) { const d = META.daily; for (let k = 0; k < 3; k++) if (!d.done[k] && dObj(k) && dObj(k).k === kind) return true; return false; }
// DE: one gameplay event; `v` is an amount (count events) or a value (best-of events)
function DE(kind, v = 1) { const d = META.daily; if (!d.ids.length) return; let ch = 0;
  for (let k = 0; k < 3; k++) { if (d.done[k]) continue; const o = dObj(k); if (!o) continue; let p = d.prog[k];
    if (o.k === kind) { if (kind === 'fish' || kind === 'cash' || kind === 'graze' || kind === 'endm' || kind === 'secret' || kind === 'whale' || kind === 'mantas' || kind === 'grotto' || kind === 'shell' || kind === 'dashring' || kind === 'clean' || kind === 'streak') p += v; else p = Math.max(p, v); }
    else if (o.k === 'cashN' && kind === 'cashn' && v >= o.g) p = o.g;
    if (p !== d.prog[k]) { d.prog[k] = Math.min(p, o.g); ch = 1; if (d.prog[k] >= o.g) { d.done[k] = 1; toast('✔ Daily: ' + o.t); sdAdd(DREW[k], 'daily objective'); } } }
  if (ch) { if (d.done[0] && d.done[1] && d.done[2] && !d.bonus) { d.bonus = 1; sdAdd(DBONUS, 'all three dailies'); achGive('daily3'); }
    if (d.done.some(x => x) && !META.days.includes(d.date)) { META.days.push(d.date); if (META.days.length >= 7) achGive('regular'); } metaSave(); } }
// ---- gameplay hooks
function onFish() { DE('fish'); achGive('first_light'); onTail(); }
function onTail() { const n = G.n; DE('tail', n); if (n >= 10) achGive('tail10'); if (n >= 40) achGive('tail40'); if (n >= 80) achGive('tail80'); }
function onCash(n, val, m, dash) { DE('cash'); DE('cashn', n); achGive('first_cash'); if (val >= 500) achGive('cash500'); if (val >= 2000) achGive('cash2000'); if (m === 2) achGive('gold');
  if (!D.free) { G.diveRings = (G.diveRings || 0) + 1; DE('rings', G.diveRings); }
  if (dash) { DE('dashring'); if (n >= 30) achGive('slip'); }
  if (n >= 10) { G.cleanRun = (G.cleanRun || 0) + 1; if (G.cleanRun >= 3) { achGive('streak'); DE('streak'); G.cleanRun = 0; } } else G.cleanRun = 0; }
function onCut() { G.cleanRun = 0; }
function onGraze() { DE('graze'); if (G.grazes >= 10) achGive('graze10'); }
function onSecret() { DE('secret'); achGive('secret'); }
function onGrotto(lock) { if (lock > 0) { DE('grotto'); achGive('key'); } }
function onPearl(p) { if (p >= 1) achGive('pearl1'); if (p >= 3) achGive('pearl3'); DE('pearl', p); }
function onShell() { G.shellBlocks++; META.tot.shell = (META.tot.shell || 0) + 1; DE('shell'); if (G.shellBlocks >= 5) achGive('shell5'); }
function onWhaleSing() { DE('whale'); achGive('whale'); G.whaleM = G.sessM; }
function onMantas() { DE('mantas'); achGive('mantas'); G.mantaM = G.sessM; }
// the shell: absorbs one cut, then a 25 s recharge. Returns true when the cut was blocked
function shellBlock() { if (SWI !== 1 || G.shellCd > 0 || G.n <= 0) return false; G.shellCd = 25; G.shellFx = 1; pop('SHELL BLOCK', '#8ff', 1); tone(520, 260, .5, .18, 'triangle'); onShell(); return true; }
// per frame: swimmer abilities, Endless distance (only while the player has steered in the last 10 s), guaranteed encounters, caves
function metaTick(dt) { toastTick(dt); if (G.st !== 'play') return;
  G.shellCd = Math.max(0, (G.shellCd || 0) - dt); G.shellFx = Math.max(0, (G.shellFx || 0) - dt * 1.6);
  const was = G.dashT > 0; G.dashT = Math.max(0, (G.dashT || 0) - dt); G.dashCd = Math.max(0, (G.dashCd || 0) - dt); G.dashWin = G.dashT > 0 || was ? 1 : 0;  // "during a Dash" includes the frame it ends
  if (SWI === 2) { const b = $('#bflare'); if (b) b.classList.toggle('cool', G.dashCd > 0); }
  if (!D.free) return;
  if (performance.now() - INP_T < 10000) { const m0 = G.sessM; G.sessM += G.v * dt; DE('endm', G.sessM - m0); if (G.sessM >= 5000) achGive('haul');
    const k0 = Math.floor(m0 / 500), k1 = Math.floor(G.sessM / 500); if (k1 > k0) endSD(2 * (k1 - k0)); }
  // a whale or a manta group is guaranteed while that daily is active (after ~300 m), and for everyone after 2 km without one
  const wNeed = (dailyWants('whale') && G.sessM > 300) || G.sessM - (G.whaleM || 0) > 2000; if (wNeed && !WHL[0].on && !WHL[1].on) { whaleSpawn(WHL[0], true); const w = WHL[0], a = G.yaw + .25; w.x = G.x + Math.sin(a) * 140; w.z = G.z + Math.cos(a) * 140; w.h = G.yaw + Math.PI + .5; w.nx = 0; G.whaleM = G.sessM - 1500; }
  const mNeed = (dailyWants('mantas') && G.sessM > 400) || G.sessM - (G.mantaM || 0) > 2000; if (mNeed && !MG.on) { mantaSpawn(true); MG.by = Math.max(-24, Math.min(-10, G.y)); MG.y = MG.by; MNT.forEach(m => m.y = MG.y); G.mantaM = G.sessM - 1500; }
  if (MG.on && !MG.met && Math.hypot(MG.x - G.x, MG.z - G.z) < 60) { MG.met = 1; onMantas(); }
  // caves: inside a tunnel or chamber for 3 s
  let inC = false; for (const C of CSYS) { if (Math.hypot(G.x - C.x, G.y - C.y, G.z - C.z) > C.R + 40) continue; for (const q of C.segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, l2 = ex * ex + ey * ey + ez * ez || 1, t = clamp(((G.x - ax) * ex + (G.y - ay) * ey + (G.z - az) * ez) / l2, 0, 1), r = Math.abs(q[3] < 0 ? -q[3] : q[3] + (q[7] - q[3]) * t); if (Math.hypot(G.x - ax - ex * t, G.y - ay - ey * t, G.z - az - ez * t) < r * .8) { inC = true; break; } } if (inC) break; }
  G.caveT = inC ? (G.caveT || 0) + dt : 0; if (G.caveT > 3) achGive('cave'); }
function endSD(n) { const t = today(), e = META.endSD; if (e.date !== t) { e.date = t; e.n = 0; } const k = Math.min(n, ENDSD_CAP - e.n); if (k > 0) { e.n += k; G.sdRun = (G.sdRun || 0) + k; META.sd += k; metaSave(); } }
// ---- best dives (top 10 per dive, CrazyGames username or "You"; Endless keeps the longest swims)
function hsAdd(i, e) { const L = META.hs[i]; L.push(e); L.sort((a, b) => (b.s || b.m || 0) - (a.s || a.m || 0)); L.length = Math.min(L.length, 10); metaSave(); return L.indexOf(e) + 1; }
function hsEntry(v) { return Object.assign({ n: CGNAME || 'You', w: SWI, d: today() }, v); }
function endlessSubmit() { if (!D || !D.free || !(G.sessM > 50) || G.hsDone) return; G.hsDone = 1; hsAdd(3, hsEntry({ m: Math.round(G.sessM) })); }
// dive end: pearls, clean run, score, rings, Sand Dollars, best-dives rank; returns extra end-card html
function metaFinish(pearls) { const i = G.di; onPearl(pearls); DE('score', G.score); if (pearls >= 1 && G.cuts === 0) { DE('clean'); achGive('untouch'); }
  if (RINGS.length && G.rDone >= RINGS.length) achGive('rings'); if (diveDone(i)) { achGive('c' + i); achGive('inkmaster'); }
  const sd = Math.floor(G.score / 250) + 5 * pearls; META.sd += sd; const rank = G.score > 0 ? hsAdd(i, hsEntry({ s: G.score, p: pearls })) : 0; metaSave(); metaUI();
  return `<p class=small style="color:#ffe9a0">+${sd} ◎ Sand Dollars${rank ? ' · <b>#' + rank + '</b> on your ' + DIVES[i].n + ' table' : ''}</p>`; }
// ---- menus: balance, daily card, swimmers and skins, best dives, achievements
function metaUI() { const b = $('#sdb'); if (b) b.textContent = META.sd + ' ◎'; const dc = $('#dly'); if (!dc) return; dailyFresh(); const d = META.daily;
  dc.innerHTML = '<b>Today\'s objectives</b>' + [0, 1, 2].map(k => { const o = dObj(k); if (!o) return ''; const p = Math.min(d.prog[k], o.g), f = Math.round(100 * p / o.g);
    return `<div class=dob${d.done[k] ? ' done' : ''}><span>${d.done[k] ? '✔ ' : ''}${o.t}</span><i style="--f:${f}%"></i><small>${o.g > 1 ? (o.k === 'endm' ? Math.round(p) + '/' + o.g + ' m' : Math.round(p) + '/' + o.g) : ''} · ${DREW[k]} ◎</small>${!d.rr && !d.done[k] ? `<button class=rr data-k=${k} title="Swap this objective (once a day)">↻</button>` : ''}</div>`; }).join('') + `<small>${d.bonus ? '✔ all three: +' + DBONUS + ' ◎' : 'All three: +' + DBONUS + ' ◎ more'}</small>`;
  for (const e of dc.querySelectorAll('.rr')) e.onclick = ev => { ev.stopPropagation(); SFX.click(); dailyReroll(+e.dataset.k); }; }
function swimScreen(back) { scr('#swim'); const el = $('#swl'); const draw = () => { el.innerHTML = '';
    SWIM.forEach((s, i) => { const own = META.own[i], b = document.createElement('div'); b.className = 'swc' + (META.sel === i ? ' on' : ''); b.innerHTML = `<b>${s.n}</b><small>${s.d}</small>`;
      const btn = document.createElement('button'); btn.textContent = own ? (META.sel === i ? 'Swimming' : 'Choose') : 'Unlock · ' + s.price + ' ◎'; btn.disabled = own ? META.sel === i : META.sd < s.price;
      btn.onclick = () => { SFX.click(); if (!own) { if (META.sd < s.price) return; META.sd -= s.price; META.own[i] = 1; achGive('friend'); if (META.own.every(x => x)) achGive('pod'); } META.sel = i; metaSave(); metaUI(); draw(); }; b.appendChild(btn);
      if (own) { const sk = document.createElement('div'); sk.className = 'sks';
        for (let j = 0; j < 4; j++) { const isInk = j === 3, has = isInk ? META.ink : META.skins[i][j], on = META.sel === i && (isInk ? META.inkSel && META.ink : !META.inkSel && META.skin[i] === j), price = isInk ? INK_PRICE : SKIN_PRICE[j];
          const t = document.createElement('button'); t.className = 'sk' + (on ? ' on' : ''); t.style.background = isInk ? INK_CSS : SKIN_CSS[i][j]; t.title = (isInk ? 'Boiling Ink (every swimmer)' : SKINS[i][j]) + (has ? '' : ' · ' + price + ' ◎' + (isInk ? ' or Ink Master' : ''));
          t.innerHTML = `<small>${isInk ? 'Boiling Ink' : SKINS[i][j]}${has ? '' : '<br>' + price + ' ◎'}</small>`;
          t.onclick = () => { SFX.click(); if (!has) { if (META.sd < price) { toast('Not enough Sand Dollars'); return; } META.sd -= price; if (isInk) META.ink = 1; else META.skins[i][j] = 1; }
            META.sel = i; if (isInk) META.inkSel = 1; else { META.inkSel = 0; META.skin[i] = j; } metaSave(); metaUI(); draw(); }; sk.appendChild(t); } b.appendChild(sk); }
      el.appendChild(b); }); $('#swsd').textContent = META.sd + ' ◎ Sand Dollars'; };
  draw(); $('#swb').onclick = () => { SFX.click(); back ? back() : scr('#menu'); }; }
function bestScreen() { scr('#best'); let tab = 0, flt = -1; const draw = () => {
    $('#bstt').innerHTML = [...DIVES.slice(0, 3).map(d => d.n), 'Endless'].map((n, i) => `<button class="tab${i === tab ? ' on' : ''}" data-i=${i}>${n}</button>`).join('');
    for (const e of $('#bstt').querySelectorAll('.tab')) e.onclick = () => { SFX.click(); tab = +e.dataset.i; draw(); };
    const L = META.hs[tab].filter(e => flt < 0 || e.w === flt), end = tab === 3;
    $('#bstl').innerHTML = L.length ? `<table><tr><th>#</th><th>Name</th><th>${end ? 'Distance' : 'Score'}</th><th>Swimmer</th>${end ? '' : '<th>Pearls</th>'}<th>Date</th></tr>` + L.map((e, k) => `<tr><td>${k + 1}</td><td>${String(e.n).replace(/[<>&]/g, '')}</td><td>${end ? (e.m / 1000).toFixed(2) + ' km' : e.s}</td><td>${SWIM[e.w] ? SWIM[e.w].n : ''}</td>${end ? '' : '<td>' + '◆'.repeat(e.p || 0) + '</td>'}<td>${e.d}</td></tr>`).join('') + '</table>' : '<p class=small>No scores yet.</p>'; };
  $('#bsf').value = '-1'; $('#bsf').onchange = () => { flt = +$('#bsf').value; draw(); }; draw(); }
function achScreen() { scr('#achs'); const n = ACH.filter(a => META.ach[a[0]]).length; $('#achn').textContent = n + ' of ' + ACH.length + ' unlocked';
  $('#achl').innerHTML = ACH.map(a => `<div class="ach${META.ach[a[0]] ? ' got' : ''}"><b>${META.ach[a[0]] ? '🏆' : '◌'} ${a[1]}</b><small>${a[2]} · ${a[3]} ◎</small></div>`).join(''); }
addEventListener('pointermove', () => { INP_T = performance.now(); }, { passive: true }); addEventListener('pointerdown', () => { INP_T = performance.now(); }, { passive: true }); addEventListener('keydown', () => { INP_T = performance.now(); });
addEventListener('visibilitychange', () => { if (document.hidden) { try { endlessSubmit(); } catch (e) {} } });
dailyFresh(); metaUI();
