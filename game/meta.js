// ------------------------------------------------------------------ meta: swimmers, skins, Sand Dollars, daily objectives, achievements, best dives
// (inserted into the game script before the menu starts; everything here is hoisted with `var`/function so the hooks above can call it)
var SWIM = [
  { id: 'manta', n: 'Manta', price: 0, base: 15, per: .25, scale: .7, d: 'Balanced and graceful. HOVER slows you right down for tight turns.' },
  { id: 'turtle', n: 'Shellback', price: 300, base: 13, per: .22, scale: .9, d: 'Slower but sturdy. Its shell blocks one cut, then recharges for 25 s (a blocked cut never counts as a cut). HOVER stops almost dead and turns on the spot.' },
  { id: 'sail', n: 'Sailfin', price: 500, base: 17, per: .25, scale: .95, d: 'Fast. DASH bursts to 1.8× speed for half a second (5 s recharge); a ring passed during a Dash pays ×1.5, and ×3 on gold. Turns 20% wider above 25 m/s.' }];
var SKINS = [['Classic', 'Abyss Lantern', 'Reef Coral'], ['Loggerhead', 'Jade Shell', 'Midnight Lantern'], ['Blue Marlin', 'Sunset Chrome', 'Electric Stripe']];
var SKIN_PRICE = [0, 100, 200], INK_PRICE = 400;  // retention pass (2026-12-02): the first skin is in reach after the first dive (was 150 / 250)
var SKIN_CSS = [['linear-gradient(135deg,#0b0f16,#5c6670)', 'radial-gradient(circle at 30% 40%,#3af 0 8%,#020409 9%) 0 0/14px 14px,#020409', 'repeating-linear-gradient(60deg,#b8402f 0 8px,#f29530 8px 14px)'],
  ['repeating-linear-gradient(45deg,#5b4420 0 9px,#2a1c08 9px 11px)', 'repeating-linear-gradient(45deg,#1e7a5c 0 9px,#c8f0d8 9px 11px)', 'repeating-linear-gradient(45deg,#070b14 0 9px,#33c8ff 9px 11px)'],
  ['linear-gradient(90deg,#0c1f4a,#2a5fb0 60%,#c7ccd2)', 'linear-gradient(90deg,#f28a2e,#b4307f)', 'repeating-linear-gradient(90deg,#060607 0 10px,#c8ff3a 10px 13px)']];
var INK_CSS = 'repeating-linear-gradient(20deg,#f2efe6 0 7px,#141414 7px 8px)';
var META, CGNAME = null, INP_T = 0;
var ACH = [
  ['first_light', 'First Light', 'Catch your first glowfish', 10], ['tail10', 'Tail of Ten', 'Carry 10 fish at once', 10], ['tail40', 'Living Comet', 'Carry 40 fish at once', 25], ['tail80', 'Star River', 'Carry 80 fish at once', 50],
  ['first_cash', 'First Cash', 'Fly a tail of fish through a ring', 10], ['cash500', 'Big Spender', 'One cash-in worth 500 points', 25], ['cash2000', 'Jackpot', 'One cash-in worth 2,000 points', 50], ['gold', 'Gold Standard', 'Cash in at a gold ring', 10],
  ['streak', 'Clean Streak', 'Three cash-ins of 10+ fish in a row with no cut', 25], ['graze10', 'Close Shave', '10 grazes in one dive', 25], ['untouch', 'Untouchable', 'Finish a dive with a pearl and no cuts', 50],
  ['pearl1', 'First Pearl', 'Earn a score pearl', 10], ['pearl3', 'Pearl Diver', 'Earn all three pearls in a dive', 50], ['secret', 'Treasure Hunter', 'Find a secret pearl', 25], ['key', 'Cartographer', 'Find every secret pearl in one dive', 25],
  ['rings', 'Ring Collector', 'Fill every ring in a dive', 50], ['c0', 'Kelp Plains Complete', 'All pearls, rings and secrets in Kelp Plains', 50], ['c1', 'Wreck Canyons Complete', 'All pearls, rings and secrets in Wreck Canyons', 50],
  ['c2', 'Night of the Isles Complete', 'All pearls, rings and secrets in Night of the Isles', 50], ['whale', 'Whale Song', 'Hear a whale sing in Endless', 25], ['mantas', 'Not Alone', 'Meet a group of wild mantas in Endless', 25],
  ['slip', 'Slipstream', 'Dash through a ring carrying 30+ fish (Sailfin)', 25], ['cave', 'Spelunker', 'Swim through a cave in Endless', 25], ['haul', 'Long Haul', 'Swim 5 km in one Endless session', 50],
  ['daily3', 'Daily Diver', 'Complete all three daily objectives in a day', 25], ['regular', 'Regular', 'Complete daily objectives on 7 different days', 50], ['friend', 'New Friend', 'Unlock a second swimmer', 10],
  ['pod', 'Full Pod', 'Unlock every swimmer', 25], ['shell5', 'Shell Game', 'The shell blocks 5 cuts in one dive (Shellback)', 25], ['inkmaster', 'Ink Master', 'Complete any dive: unlocks the Boiling Ink skin', 50]];
// daily objectives: one from each tier; k = event kind, g = goal, sw = only offered when that swimmer is owned
var DPOOL = [
  [{ k: 'fish', g: 30, t: 'Catch 30 glowfish' }, { k: 'cash', g: 3, t: 'Cash in 3 times' }, { k: 'graze', g: 3, t: 'Graze rock or a jelly 3 times' }, { k: 'endm', g: 800, t: 'Swim 800 m in Endless' }, { k: 'pearl', g: 1, t: 'Earn a pearl in any dive' }, { k: 'tail', g: 15, t: 'Carry 15 fish at once' }],
  [{ k: 'cashN', g: 20, t: 'Cash in a 20-fish tail' }, { k: 'rings', g: 6, t: 'Fly through 6 rings in one dive' }, { k: 'secret', g: 1, t: 'Find a secret pearl' }, { k: 'score', g: 3000, t: 'Score 3,000 in one dive' }, { k: 'endm', g: 2000, t: 'Swim 2 km in Endless' },
   { k: 'whale', g: 1, t: 'Watch a whale sing in Endless' }, { k: 'mantas', g: 1, t: 'Meet a group of wild mantas in Endless' }, { k: 'cavering', g: 1, t: 'Fly through the gold ring in a cave' }, { k: 'shell', g: 2, t: 'Block 2 cuts with the Shellback shell', sw: 1 }, { k: 'dashring', g: 2, t: 'Dash through 2 rings with the Sailfin', sw: 2 }],
  [{ k: 'pearl', g: 2, t: 'Earn 2 pearls in one dive' }, { k: 'cashN', g: 40, t: 'Cash in a 40-fish tail' }, { k: 'clean', g: 1, t: 'Finish a dive with a pearl and no cuts' }, { k: 'score', g: 6000, t: 'Score 6,000 in one dive' }, { k: 'streak', g: 1, t: 'Three cash-ins of 10+ fish in a row, no cut' }]];
var DREW = [30, 40, 60], DBONUS = 50, ENDSD_CAP = 150, ENDSD_STEP = 5, FIRST_BONUS = 100;  // Endless pays ENDSD_STEP per 500 m up to ENDSD_CAP a day (was 2 and 40)
// daily gift: claimed from the menu once a day; the streak grows on consecutive days and resets after a missed day
var GIFT = [20, 30, 40, 50, 60, 80, 100];
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function hstr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function metaDefault() { return { v: 1, sd: 0, own: [1, 0, 0], skins: [[1, 0, 0], [1, 0, 0], [1, 0, 0]], ink: 0, sel: 0, skin: [0, 0, 0], ach: {}, days: [], daily: { date: '', ids: [], prog: [0, 0, 0], done: [0, 0, 0], rr: 0, bonus: 0 }, hs: [[], [], [], [], [], []], endSD: { date: '', n: 0 }, tot: { shell: 0 }, gift: { d: '', n: 0 }, fdb: 0 }; }
function metaLoad() { const m = Object.assign(metaDefault(), LS.get('meta', {})); for (const k of ['own', 'skin']) if (!Array.isArray(m[k]) || m[k].length < 3) m[k] = metaDefault()[k]; if (!Array.isArray(m.hs) || m.hs.length < 4) m.hs = metaDefault().hs; while (m.hs.length < 6) m.hs.push([]); return m; }  // hs[4]: Tide Run (score, metres, zone); hs[5]: Riptide (metres, score)
META = metaLoad();
function metaSave() { LS.set('meta', META); try { if (CG.sdk && CG.sdk.data) CG.sdk.data.setItem('lt_meta', JSON.stringify(META)); } catch (e) {} }
// CrazyGames cloud save: unlocks, achievements and score lists merge as a union; the balance takes the larger of the two, never the sum
function metaCloud() { try { const S = CG.sdk; if (!S) return; if (S.data) { const raw = S.data.getItem('lt_meta'); if (raw) { const c = Object.assign(metaDefault(), JSON.parse(raw)), m = META;
      for (let i = 0; i < 3; i++) { m.own[i] = m.own[i] || c.own[i] ? 1 : 0; for (let j = 0; j < 3; j++) m.skins[i][j] = m.skins[i][j] || (c.skins[i] && c.skins[i][j]) ? 1 : 0; }
      m.ink = m.ink || c.ink ? 1 : 0; m.sd = Math.max(m.sd, c.sd); for (const k in c.ach) if (!m.ach[k]) m.ach[k] = c.ach[k]; m.days = [...new Set([...m.days, ...(c.days || [])])];
      if (RUNMETA && RUNMETA.merge) m.run = RUNMETA.merge(m.run, c.run);  // run objectives, perks and bests (runmeta.js owns the rule)
      if (m.run && c.run && c.run.hzSeen) m.run.hzSeen = Object.assign({}, c.run.hzSeen, m.run.hzSeen);  // hazards.js first-sight flags: OR'd
      for (let i = 0; i < 6; i++) { m.hs[i] = m.hs[i] || []; const key = e => (e.s || e.m) + '|' + e.d + '|' + e.w; const seen = new Set(m.hs[i].map(key)); for (const e of c.hs[i] || []) if (!seen.has(key(e))) m.hs[i].push(e); m.hs[i].sort((a, b) => (b.s || b.m) - (a.s || a.m)); m.hs[i].length = Math.min(m.hs[i].length, 10); }
      if (c.daily && c.daily.date > m.daily.date) m.daily = c.daily; else if (c.daily && c.daily.date === m.daily.date) for (let i = 0; i < 3; i++) { m.daily.prog[i] = Math.max(m.daily.prog[i], c.daily.prog[i] || 0); m.daily.done[i] = m.daily.done[i] || c.daily.done[i] ? 1 : 0; }
      if (c.gift && c.gift.d > (m.gift.d || '')) m.gift = c.gift; m.fdb = m.fdb || c.fdb ? 1 : 0;
      metaSave(); } else metaSave(); }
    if (S.user && S.user.isUserAccountAvailable) { S.user.getUser().then(u => { CGNAME = u && u.username || null; }).catch(() => {}); if (S.user.addAuthListener) S.user.addAuthListener(u => { CGNAME = u && u.username || null; }); }
    metaUI(); } catch (e) {} }
// ---- swimmer in use (only for this run; the menu shows the selection)
var SWI = 0;
function swim() { return SWIM[SWI]; }
function swimStart() { SWI = META.own[META.sel] ? META.sel : 0; G.shellCd = 0; G.shellFx = 0; G.shellBlocks = 0; G.dashT = 0; G.dashCd = 0; G.dashWin = 0; G.diveRings = 0; G.cleanRun = 0; G.sessM = 0; G.endBest = Math.max(0, ...META.hs[3].map(e => e.m || 0)); G.bestTold = 0; G.dstK = -1; G.whaleM = 0; G.mantaM = 0; G.caveT = 0; G.gzId = -1; GZ.clear(); G.sdRun = 0;
  const b = $('#bflare'); if (b) { b.querySelector('b').textContent = SWI === 2 ? 'DASH' : 'HOVER'; b.querySelector('.aico').innerHTML = SWI === 2 ? IC.bolt : IC.wing; } }
var GZ = new Map();
function skinCode() { return META.inkSel && META.ink ? 3 : META.skin[SWI] || 0; }
// ---- Sand Dollars
function sdAdd(n, why) { if (!n) return; META.sd += n; metaSave(); toast('+' + n + ' ◎  ' + why); metaUI(); }
// ---- toasts (achievements, dailies): queued, small, at the top edge, never over the play area
var TQ = [], tqT = 0;
function toast(t) { TQ.push(t); }
function toastTick(dt) { CV.t += dt; CV.fs += (CV.dir - CV.fs) * Math.min(1, dt * 14); CV.sp = Math.max(0, CV.sp - dt * 2.5); const e = $('#toast'); if (!e) return; if (!$('#card').classList.contains('hide')) { if (tqT > 0) { tqT = 0; e.classList.remove('on'); } return; } if (tqT > 0) { tqT -= dt; if (tqT <= 0) e.classList.remove('on'); return; } if (tqT > -.4) { tqT -= dt; return; } if (!TQ.length) return; let t = TQ.shift(); if (!/^🏆/.test(t)) t = t.replace(/^\+(\d+) ◎\s+/, '◎ +$1  '); e.innerHTML = glyph(t.replace(/^✔ /, IC.check + ' ')); e.classList.add('on'); tqT = 2.6; }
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
    if (o.k === kind) { if (kind === 'fish' || kind === 'cash' || kind === 'graze' || kind === 'endm' || kind === 'secret' || kind === 'whale' || kind === 'mantas' || kind === 'grotto' || kind === 'cavering' || kind === 'shell' || kind === 'dashring' || kind === 'clean' || kind === 'streak') p += v; else p = Math.max(p, v); }
    else if (o.k === 'cashN' && kind === 'cashn' && v >= o.g) p = o.g;
    if (p !== d.prog[k]) { d.prog[k] = Math.min(p, o.g); ch = 1; if (d.prog[k] >= o.g) { d.done[k] = 1; toast('✔ Daily: ' + o.t); sdAdd(DREW[k], 'daily objective'); } } }
  if (ch) { if (d.done[0] && d.done[1] && d.done[2] && !d.bonus) { d.bonus = 1; sdAdd(DBONUS, 'all three dailies'); achGive('daily3'); }
    if (d.done.some(x => x) && !META.days.includes(d.date)) { META.days.push(d.date); if (META.days.length >= 7) achGive('regular'); } metaSave(); } }
// ---- gameplay hooks
function onFish() { DE('fish'); achGive('first_light'); onTail(); }
function onTail() { const n = G.n; DE('tail', n); if (n >= 10) achGive('tail10'); if (n >= 40) achGive('tail40'); if (n >= 80) achGive('tail80'); }
function onCash(n, val, m, dash) { DE('cash'); DE('cashn', n); achGive('first_cash'); if (val >= 500) achGive('cash500'); if (val >= 2000) achGive('cash2000'); if (m === 2) achGive('gold');
  if (!D.free || D.run) { G.diveRings = (G.diveRings || 0) + 1; DE('rings', G.diveRings); }
  if (dash) { DE('dashring'); if (n >= 30) achGive('slip'); }
  if (n >= 10) { G.cleanRun = (G.cleanRun || 0) + 1; if (G.cleanRun >= 3) { achGive('streak'); DE('streak'); G.cleanRun = 0; } } else G.cleanRun = 0; }
function onCut() { G.cleanRun = 0; }
function onGraze() { DE('graze'); if (G.grazes >= 10) achGive('graze10'); }
function onSecret() { DE('secret'); achGive('secret'); if (!D.free && G.secrets >= GROT.length) achGive('key'); }
function onGrotto(lock) { if (lock > 0) { DE('grotto'); achGive('key'); } }
function onPearl(p) { if (p >= 1) achGive('pearl1'); if (p >= 3) achGive('pearl3'); DE('pearl', p); }
function onShell() { G.shellBlocks++; META.tot.shell = (META.tot.shell || 0) + 1; DE('shell'); if (G.shellBlocks >= 5) achGive('shell5'); }
function onWhaleSing() { DE('whale'); achGive('whale'); G.whaleM = G.sessM; }
function onMantas() { DE('mantas'); achGive('mantas'); G.mantaM = G.sessM; }
// the shell: absorbs one cut, then a 25 s recharge. Returns true when the cut was blocked
function shellBlock() { if (SWI !== 1 || G.shellCd > 0 || G.n <= 0) return false; G.shellCd = 25 * cdm(); G.shellFx = 1; pop('SHELL BLOCK', '#8ff', 1); tone(520, 260, .5, .18, 'triangle'); onShell(); return true; }
// per frame: swimmer abilities, Endless distance (only while the player has steered in the last 10 s), guaranteed encounters, caves
function metaTick(dt) { toastTick(dt); if (G.st !== 'play') return;
  G.shellCd = Math.max(0, (G.shellCd || 0) - dt); G.shellFx = Math.max(0, (G.shellFx || 0) - dt * 1.6);
  const was = G.dashT > 0; G.dashT = Math.max(0, (G.dashT || 0) - dt); G.dashCd = Math.max(0, (G.dashCd || 0) - dt); G.dashWin = G.dashT > 0 || was ? 1 : 0;  // "during a Dash" includes the frame it ends
  if (SWI === 2) { const b = $('#bflare'); if (b) b.classList.toggle('cool', G.dashCd > 0); }
  if (!D.free) return;
  // Free Swim only: Tide Run pays by score and zone at the end of the run
  if (performance.now() - INP_T < 10000 && !D.run) { const m0 = G.sessM; G.sessM += G.v * dt; DE('endm', G.sessM - m0); if (G.sessM >= 5000) achGive('haul');
    const k0 = Math.floor(m0 / 500), k1 = Math.floor(G.sessM / 500); if (k1 > k0) { const got = endSD(ENDSD_STEP * (k1 - k0)); pop(fmtM(k1 * 500) + ' swum' + (got ? '  +' + got + ' ◎' : ''), '#ffe9c0', 1); }
    if (G.endBest > 0 && !G.bestTold && G.sessM > G.endBest) { G.bestTold = 1; pop('NEW LONGEST SWIM', '#7fffe0', 1); SFX.pearl(1); } }
  { const k = Math.floor(G.sessM / 10); if (k !== G.dstK) { G.dstK = k; $('#dstv').textContent = fmtM(G.sessM); $('#dstb').textContent = G.endBest > 0 ? (G.sessM > G.endBest ? 'new best!' : 'best ' + fmtM(G.endBest)) : 'your first long swim'; } }
  // a whale or a manta group is guaranteed while that daily is active (after ~300 m), and for everyone after 2 km without one
  const wNeed = (dailyWants('whale') && G.sessM > 300) || G.sessM - (G.whaleM || 0) > 2000; if (wNeed && !WHL[0].on && !WHL[1].on) { whaleSpawn(WHL[0], true); const w = WHL[0], a = G.yaw + .25; w.x = G.x + Math.sin(a) * 140; w.z = G.z + Math.cos(a) * 140; w.h = G.yaw + Math.PI + .5; w.nx = 0; G.whaleM = G.sessM - 1500; }
  const mNeed = (dailyWants('mantas') && G.sessM > 400) || G.sessM - (G.mantaM || 0) > 2000; if (mNeed && !MG.on) { mantaSpawn(true); MG.by = Math.max(-24, Math.min(-10, G.y)); MG.y = MG.by; MNT.forEach(m => { if (!m.dark) m.y = MG.y; }); G.mantaM = G.sessM - 1500; }
  if (MG.on && !MG.met && Math.hypot(MG.x - G.x, MG.z - G.z) < 60) { MG.met = 1; onMantas(); }
  // caves: inside a tunnel or chamber for 3 s
  let inC = false; for (const C of CSYS) { if (Math.hypot(G.x - C.x, G.y - C.y, G.z - C.z) > C.R + 40) continue; for (const q of C.segs) { const ax = q[0], ay = q[1], az = q[2], ex = q[4] - ax, ey = q[5] - ay, ez = q[6] - az, l2 = ex * ex + ey * ey + ez * ez || 1, t = clamp(((G.x - ax) * ex + (G.y - ay) * ey + (G.z - az) * ez) / l2, 0, 1), r = Math.abs(q[3] < 0 ? -q[3] : q[3] + (q[7] - q[3]) * t); if (Math.hypot(G.x - ax - ex * t, G.y - ay - ey * t, G.z - az - ez * t) < r * .8) { inC = true; break; } } if (inC) break; }
  G.caveT = inC ? (G.caveT || 0) + dt : 0; if (G.caveT > 3) achGive('cave'); }
const fmtM = m => m < 1000 ? Math.floor(m) + ' m' : (m / 1000).toFixed(1) + ' km';
function endSD(n) { const t = today(), e = META.endSD; if (e.date !== t) { e.date = t; e.n = 0; } const k = Math.min(n, ENDSD_CAP - e.n); if (k > 0) { e.n += k; G.sdRun = (G.sdRun || 0) + k; META.sd += k; metaSave(); metaUI(); return k; } return 0; }
// ---- best dives (top 10 per dive, CrazyGames username or "You"; Endless keeps the longest swims)
function hsAdd(i, e) { const L = META.hs[i]; L.push(e); L.sort((a, b) => (b.s || b.m || 0) - (a.s || a.m || 0)); L.length = Math.min(L.length, 10); metaSave(); return L.indexOf(e) + 1; }
function hsEntry(v) { return Object.assign({ n: CGNAME || 'You', w: SWI, d: today() }, v); }
function endlessSubmit() { if (!D || !D.free || D.run || !(G.sessM > 50) || G.hsDone) return; G.hsDone = 1; hsAdd(3, hsEntry({ m: Math.round(G.sessM) })); }
// dive end: pearls, clean run, score, rings, Sand Dollars, best-dives rank; returns extra end-card html
function metaFinish(pearls) { const i = G.di; onPearl(pearls); DE('score', G.score); if (pearls >= 1 && G.cuts === 0) { DE('clean'); achGive('untouch'); }
  if (G.rTot && G.rDone >= G.rTot) achGive('rings'); if (diveDone(i)) { achGive('c' + i); achGive('inkmaster'); }
  const sd = Math.floor(G.score / 100) + 5 * pearls, fb = META.fdb ? 0 : FIRST_BONUS; META.fdb = 1; META.sd += sd + fb; const rank = G.score > 0 ? hsAdd(i, hsEntry({ s: G.score, p: pearls })) : 0; metaSave(); metaUI();
  return `<div class=earn><span>+${sd} ${IC.sd}</span>${fb ? `<span>+${fb} ${IC.sd} first-dive bonus</span>` : ''}${rank ? `<span class=rk2>#${rank} on your ${DIVES[i].n} table</span>` : ''}</div>` + goalHTML(); }
// the cheapest thing still locked (skins of owned swimmers, the next swimmer, Boiling Ink): shown as a progress bar on the end card and the pause card
function nextGoal() { const L = []; for (let i = 0; i < 3; i++) { if (!META.own[i]) { L.push({ n: SWIM[i].n, p: SWIM[i].price, sw: 1 }); continue; } for (let j = 1; j < 3; j++) if (!META.skins[i][j]) L.push({ n: SKINS[i][j] + ' skin', p: SKIN_PRICE[j] }); }
  if (!META.ink) L.push({ n: 'Boiling Ink skin', p: INK_PRICE }); if (RUNMETA && RUNMETA.nextPerk) { const q = RUNMETA.nextPerk(); if (q && q.p) L.push({ n: q.n, p: q.p }); } L.sort((a, b) => a.p - b.p); return L[0] || null; }
function goalHTML() { const g = nextGoal(); if (!g) return ''; const f = Math.min(100, Math.round(100 * META.sd / g.p));
  return `<div class="goal${META.sd >= g.p ? ' ok' : ''}"><span>${META.sd >= g.p ? `${IC.check} You can unlock the <b>${esc(g.n)}</b> on the main menu` : `${IC.sd} ${META.sd} / ${g.p} to the <b>${esc(g.n)}</b>`}</span><div class=bar style="--f:${f}%"><i></i></div></div>`; }
// ---- daily gift with a streak (Tier 3 retention): one claim a day from the menu; consecutive days climb the GIFT table
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function giftDay() { const g = META.gift || (META.gift = { d: '', n: 0 }), y = new Date(); y.setDate(y.getDate() - 1); return g.d === ymd(y) ? g.n + 1 : 1; }  // the streak day a claim today would be
function giftReady() { const g = META.gift || {}; return g.d !== today() && !(g.d && today() < g.d); }
function giftAmt(n) { return GIFT[Math.min(n, GIFT.length) - 1]; }
function giftClaim() { if (!giftReady()) return; const n = giftDay(), a = giftAmt(n); META.gift = { d: today(), n }; sdAdd(a, 'daily gift · day ' + n); SFX.pearl(1); burst($('#mgift')); giftUI(); }
function giftUI() { const b = $('#mgift'); if (!b) return; const on = giftReady(); b.classList.toggle('hide', !on); if (on) { const n = giftDay(); b.innerHTML = `${IC.star}<span>DAILY GIFT<small>Day ${n}${n > 1 ? ' streak' : ''} · +${giftAmt(n)} ${IC.sd}</small></span>`; } }
// the end-card line that gives a reason to come back tomorrow
function tomorrowHTML() { const g = META.gift || {}, n = g.d === today() ? g.n + 1 : giftDay() + 1; return `<p class=tmr2>${IC.cal} Tomorrow: a brand-new Endless sea, fresh daily tides and day ${n} of your gift streak (+${giftAmt(n)} ${IC.sd}).</p>`; }
// ---- menus: balance, daily panel, the swimmer carousel (which is also the shop), best dives, achievements
var SWST = [[3, 4, 'HOVER', 'tight turns', 'wing'], [2, 5, 'SHELL', 'blocks a cut', 'shell'], [5, 2, 'DASH', 'burst · rings ×1.5', 'bolt']];
const esc = t => String(t).replace(/[<>&"]/g, c => '&#' + c.charCodeAt(0) + ';');
function metaUI() { const b = $('#sdb'); if (b && b.dataset.v !== String(META.sd)) { if (b.dataset.v != null) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } b.dataset.v = META.sd; b.innerHTML = IC.sd + '<span>' + META.sd + '</span>'; }
  const an = $('#machn'); if (an) { const sn = META.achSeen || {}, n = ACH.filter(a => META.ach[a[0]] && !sn[a[0]]).length; an.textContent = n || ''; }
  dailyUI(); giftUI(); if (CV.vis) carDraw(); }
function untilMidnight() { const d = new Date(), m = new Date(d); m.setHours(24, 0, 0, 0); const s = (m - d) / 1000 | 0; return Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm'; }
function dailyUI() { const dc = $('#dly'); if (!dc) return; dailyFresh(); const d = META.daily, nd = d.done.filter(x => x).length; $('#mdlyn').textContent = nd + '/3'; $('#mdly').classList.toggle('all', nd === 3);
  dc.innerHTML = `<button class="ib x" aria-label=Close>${IC.close}</button><h4>${IC.cal}Daily tides<small>new in ${untilMidnight()}</small></h4>` + [0, 1, 2].map(k => { const o = dObj(k); if (!o) return ''; const p = Math.min(d.prog[k], o.g), f = Math.round(100 * p / o.g);
    return `<div class="dob${d.done[k] ? ' done' : ''}"><span><i class="tier t${k}"></i>${o.t}</span><div class=bar style="--f:${f}%"><i></i></div><small>${d.done[k] ? IC.check + ' done' : o.k === 'endm' ? Math.round(p) + ' / ' + o.g + ' m' : Math.round(p) + ' / ' + o.g} · ${IC.sd} ${DREW[k]}</small><div class=rw>${!d.rr && !d.done[k] ? `<button class="ib rr" data-k=${k} aria-label="Swap this objective (once a day)" title="Swap this objective (once a day)">${IC.swap}</button>` : ''}</div></div>`; }).join('')
    + `<small class=swl>${d.rr ? 'Free swap used today' : '1 free swap a day: tap ' + IC.swap + ' on an objective'}</small><div class="dbon${d.bonus ? ' got' : ''}">${d.bonus ? IC.check + ' All three done: +' + DBONUS : 'Finish all three for +' + DBONUS} ${IC.sd}</div>`;
  for (const e of dc.querySelectorAll('.rr')) e.onclick = ev => { ev.stopPropagation(); SFX.click(); dailyReroll(+e.dataset.k); };
  dc.querySelector('.x').onclick = () => { SFX.click(); $('#dlyw').classList.remove('open'); }; }
// the carousel: what you see is what you play. Owned swimmers and skins equip as you flick to them; locked ones can be previewed, and the button under them buys them (tap twice to confirm)
var CV = { i: 0, s: 0, ci: 0, cs: 0, vis: false, conf: 0, t: 9, dir: 1, sp: 0, ct: 0, fs: 1 };  // fs: facing, 1 = right, -1 = left (eased)
function skOwned(i, s) { return s === 3 ? !!META.ink : !!META.skins[i][s]; }
function skName(i, s) { return s === 3 ? 'Boiling Ink' : SKINS[i][s]; }
function eqName() { return SWIM[META.sel].n + ' · ' + skName(META.sel, META.inkSel && META.ink ? 3 : META.skin[META.sel] || 0); }
function carShow() { CV.i = CV.ci = META.sel; CV.s = CV.cs = META.inkSel && META.ink ? 3 : META.skin[META.sel] || 0; CV.conf = 0; CV.t = 9; carDraw(); }
function carEquip() { const i = CV.i, s = CV.s; if (!META.own[i] || !skOwned(i, s)) return false; META.sel = i; META.inkSel = s === 3 ? 1 : 0; if (s < 3) META.skin[i] = s; metaSave(); return true; }
function carGo(di) { const n = SWIM.length; CV.i = (CV.i + di + n) % n; CV.s = META.own[CV.i] && META.inkSel && META.ink ? 3 : META.skin[CV.i] || 0; CV.dir = di; CV.t = 0; CV.conf = 0; carEquip(); SFX.click(); carDraw(); }
function carSkin(s) { if (s === CV.s) return; CV.s = CV.cs = s; CV.sp = 1; CV.conf = 0; carEquip(); SFX.click(); carDraw(); }
function carPrice() { return !META.own[CV.i] ? SWIM[CV.i].price : CV.s === 3 ? INK_PRICE : SKIN_PRICE[CV.s]; }
function carBuy() { const i = CV.i, sw = !META.own[i], price = carPrice(); if (META.sd < price) return;
  if (!CV.conf) { CV.conf = 1; carDraw(); clearTimeout(CV.ct); CV.ct = setTimeout(() => { CV.conf = 0; carDraw(); }, 3000); SFX.click(); return; }
  clearTimeout(CV.ct); CV.conf = 0; META.sd -= price;
  if (sw) { META.own[i] = 1; achGive('friend'); if (META.own.every(x => x)) achGive('pod'); if (!skOwned(i, CV.s)) CV.s = CV.cs = 0; } else if (CV.s === 3) META.ink = 1; else META.skins[i][CV.s] = 1;
  carEquip(); metaSave(); SFX.pearl(1); CV.sp = 1.6; burst($('#cact')); toast('Unlocked: ' + (sw ? SWIM[i].n : skName(i, CV.s))); metaUI(); carDraw(); }
function burst(el) { if (!el) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; for (let k = 0; k < 16; k++) { const b = document.createElement('i'), a = k / 16 * 6.283 + Math.random() * .3, d = 60 + Math.random() * 70; b.className = 'burst'; b.style.left = x - 6 + 'px'; b.style.top = y - 6 + 'px'; ui.appendChild(b);
    b.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) scale(.3)`, opacity: 0 }], { duration: 650 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => b.remove(); } }
function carDraw() { if (!$('#cinfo')) return; const i = CV.i, s = CV.s, S = SWIM[i], st = SWST[i], ownS = !!META.own[i], ownK = skOwned(i, s), eq = ownS && ownK, pips = n => Array.from({ length: 5 }, (_, k) => `<i${k < n ? ' class=on' : ''}></i>`).join('');
  $('#cname').innerHTML = `<b>${S.n}</b>` + (eq ? `<span class="tag eq">${IC.check} Equipped</span>` : `<span class="tag lk">${IC.lock} ${ownS ? 'Skin locked' : 'Locked'}</span>`);
  $('#cstat').innerHTML = `<div class=strow><span class=st>Speed <span class=pp>${pips(st[0])}</span></span><span class=st>Turning <span class=pp>${pips(st[1])}</span></span></div><span class="st ab">${IC[st[4]]}${st[2]}: ${st[3]}</span>`;
  $('#cskins').innerHTML = [0, 1, 2, 3].map(j => { const has = skOwned(i, j), on = j === s, price = j === 3 ? INK_PRICE : SKIN_PRICE[j];
    return `<button class="sk${on ? ' on' : ''}${has ? '' : ' lk'}" data-j=${j} style="background:${j === 3 ? INK_CSS : SKIN_CSS[i][j]}" aria-label="${skName(i, j)}${has ? '' : ', locked, ' + price + ' Sand Dollars'}" title="${skName(i, j)}${j === 3 ? ' (works on every swimmer)' : ''}">${has ? on && ownS ? `<span class=eqi>${IC.check}</span>` : '' : `<span class=lki>${IC.lock}</span>`}<small>${has ? skName(i, j).replace(/^(\w{4,})(\w{4,})$/, (m, a, b) => m.length > 8 ? a + '\u00ad' + b : m) : IC.sd + ' ' + price}</small></button>`; }).join('');
  for (const e of $('#cskins').querySelectorAll('.sk')) e.onclick = () => carSkin(+e.dataset.j);
  const a = $('#cact'), price = carPrice(), can = META.sd >= price; a.className = ''; a.disabled = false; $('#menu').classList.toggle('buying', !!CV.conf);
  if (eq) { a.className = 'eq'; a.innerHTML = IC.check + ' EQUIPPED'; a.disabled = true; $('#cnote').textContent = TOUCH ? 'Swipe or tap the arrows to browse' : 'Browse with ← → or the arrows'; }
  else { a.innerHTML = CV.conf ? 'CONFIRM · ' + IC.sd + ' ' + price : 'UNLOCK · ' + IC.sd + ' ' + price; if (can) a.className = 'buy' + (CV.conf ? ' conf' : ''); else a.disabled = true;
    $('#cnote').innerHTML = CV.conf ? (TOUCH ? 'Tap' : 'Click') + ' again to buy · browse away to cancel' : (can ? '' : 'Need ' + IC.sd + ' ' + (price - META.sd) + ' more · ') + 'you play as ' + eqName(); }
  $('#cdots').innerHTML = SWIM.map((_, k) => `<i class="${k === i ? 'on' : ''}${META.own[k] ? '' : ' lk'}"></i>`).join(''); }
{ const gb = $('#mgift'); if (gb) gb.onclick = () => { auInit(); giftClaim(); }; }
$('#cprev').onclick = () => carGo(-1); $('#cnext').onclick = () => carGo(1); $('#cact').onclick = () => carBuy();
{ let sx = null; const st = $('#stage'); st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; sx = e.clientX; }); addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 36 && CV.vis) carGo(dx < 0 ? 1 : -1); }); }
addEventListener('keydown', e => { if (!CV.vis || e.repeat || (e.target && e.target.closest && e.target.closest('select,input'))) return; if (e.code === 'ArrowLeft') carGo(-1); else if (e.code === 'ArrowRight') carGo(1); });
$('#dlyw').addEventListener('click', e => { if (e.target.id === 'dlyw') $('#dlyw').classList.remove('open'); });
// the 3D swimmer on the menu: placed in the scene so it sits in the middle of the #stage box, three-quarter view, gently swimming in place
var MPV = { k: 1, a: .8, p: -.08, b: -.5, off: 1, y: .46, w: 1 };
function menuPreview(UF) { if (!CV.vis) { UF[123] = 0; return; } const r = $('#stage').getBoundingClientRect(), W = innerWidth, H = innerHeight; if (r.width < 20 || r.height < 20) { UF[123] = 0; return; }
  const TYv = Math.tan(Math.PI / 6), TXv = TYv * W / H, e = x => x * x * (3 - 2 * x), t = CV.t; let ox = 0;
  if (t < .18) ox = CV.dir * e(t / .18) * 1.6; else if (t < .44) { if (CV.ci !== CV.i || CV.cs !== CV.s) { CV.ci = CV.i; CV.cs = CV.s; } ox = -CV.dir * (1 - e((t - .18) / .26)) * 1.6; }  // the swimmer turns toward the arrow you pressed, swims out that way, and the next one swims in from the other side else if (CV.ci !== CV.i) { CV.ci = CV.i; CV.cs = CV.s; }
  const tall = r.height > r.width * .75, sx = (r.left + r.width / 2) / W * 2 - 1 + ox * r.width / W, sy = 1 - (r.top + r.height * (tall ? .56 : MPV.y)) / H * 2, cy = cam.yaw, cpi = Math.cos(cam.pitch), fx = Math.sin(cy) * cpi, fy = Math.sin(cam.pitch), fz = Math.cos(cy) * cpi;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl; const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const px = Math.min((r.width - 130) * (tall ? .95 : .8), r.height * 1.1), d = 4.6 * MPV.k * H / (2 * TYv * px), dx = fx + rx * sx * TXv + ux * sy * TYv, dy = fy + uy * sy * TYv, dz = fz + rz * sx * TXv + uz * sy * TYv;
  const a = MPV.a + MPV.w * .22 * Math.sin(G.wt * .35), hx = Math.sin(cy), hz = Math.cos(cy); const be = a + (Math.PI - 2 * a) * (1 - CV.fs) / 2;  // turning from right to left passes through facing the camera
  let Fx = rx * Math.cos(be) - hx * Math.sin(be), Fz = rz * Math.cos(be) - hz * Math.sin(be), Fy = MPV.p + .05 * Math.sin(G.wt * .5); const Fl = Math.hypot(Fx, Fy, Fz); Fx /= Fl; Fy /= Fl; Fz /= Fl;
  const sc = SWIM[CV.ci].scale * (1 + .08 * CV.sp), bob = .12 * Math.sin(G.wt * .9);
  UF[116] = cam.p[0] + dx * d + Fx * MPV.off * sc; UF[117] = cam.p[1] + dy * d + Fy * MPV.off * sc + bob; UF[118] = cam.p[2] + dz * d + Fz * MPV.off * sc; UF[119] = -CV.fs * (MPV.b + .06 * Math.sin(G.wt * .7));
  UF[120] = Fx; UF[121] = Fy; UF[122] = Fz; UF[123] = sc; UF[186] = CV.ci; UF[187] = CV.cs; UF[188] = CV.ci === 1 ? 1 : 0; UF[189] = CV.sp * .5; UF[190] = [12, 4, 0][ST.inkm] || 0; UF[191] = 1.9; }  // 1 + rim .9; the shader reads > 1.5 as 'menu hero: draw in front of the landscape'
function bestScreen() { scr('#best'); let tab = 0, flt = -1; const draw = () => {
    $('#bstt').innerHTML = [...DIVES.slice(0, 3).map(d => d.n), 'Free Swim', 'Tide Run', 'Riptide'].map((n, i) => `<button class="${i === tab ? 'on' : ''}" data-i=${i}>${n}</button>`).join('');
    for (const e of $('#bstt').querySelectorAll('button')) e.onclick = () => { SFX.click(); tab = +e.dataset.i; draw(); };
    const L = (META.hs[tab] || []).filter(e => flt < 0 || e.w === flt), end = tab === 3 || tab === 5, run = tab === 4;  // Free Swim and Riptide rank by distance
    $('#bstl').innerHTML = L.length ? '<div class=lb>' + L.map((e, k) => `<div class=lbr><span class="rk r${k + 1}">${k + 1}</span><span class=nm>${esc(e.n)}<small>${SWIM[e.w] ? SWIM[e.w].n : ''} · ${e.d}${run && e.z ? ' · zone ' + e.z + ' · ' + fmtM(e.m || 0) : ''}</small></span>${end || run ? '' : pearlRow(e.p || 0)}<span class=vl>${end ? (e.m / 1000).toFixed(2) + ' km' : e.s}</span></div>`).join('') + '</div>'
      : `<div class=empty>No ${end ? 'swims' : 'scores'} here yet. ${tab === 5 ? 'Swim Riptide' : end ? 'Swim in Free Swim' : run ? 'Play a Tide Run' : 'Finish a dive'} to set one.</div>`; };
  $('#bsf').value = '-1'; $('#bsf').onchange = () => { flt = +$('#bsf').value; draw(); }; draw(); }
function achScreen() { scr('#achs'); const got = a => !!META.ach[a[0]], n = ACH.filter(got).length, earned = ACH.filter(got).reduce((s, a) => s + a[3], 0); META.achSeen = META.achSeen || {}; for (const a of ACH) if (got(a)) META.achSeen[a[0]] = 1; metaSave(); metaUI();
  $('#achn').innerHTML = `<span>${n} / ${ACH.length}</span><div class=bar style="--f:${100 * n / ACH.length}%"><i></i></div><span>${IC.sd} ${earned} earned</span>`;
  $('#achl').innerHTML = [...ACH].sort((a, b) => got(b) - got(a)).map(a => `<div class="ach${got(a) ? ' got' : ''}"><span class=bd>${got(a) ? IC.trophy : IC.lock}</span><b>${a[1]}</b><small>${a[2]} <span class=rwp>${IC.sd} ${a[3]}</span></small></div>`).join(''); }
addEventListener('pointermove', () => { INP_T = performance.now(); }, { passive: true }); addEventListener('pointerdown', () => { INP_T = performance.now(); }, { passive: true }); addEventListener('keydown', () => { INP_T = performance.now(); });
addEventListener('visibilitychange', () => { if (document.hidden) { try { endlessSubmit(); } catch (e) {} } });
dailyFresh(); metaUI();
carShow(); if (Q.has('debug')) { window.__MPV = MPV; window.__CV = CV; window.__mprev = menuPreview; window.__cam = cam; window.__carGo = carGo; }
