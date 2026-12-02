# Tide Run: interface contract between workers

Read `lt_features/tiderun_plan.md` (the approved plan) and `CLAUDE.md` first. This file fixes the names and shapes that the four workers share. **Don't rename or change a shape without telling the overseer.** If you need something extra, add an optional field and say so in your report.

## How the code is assembled
- `build/build_ls.mjs` inlines into the single game IIFE in `game/ls.js`, in this order at the bottom of the file: `/*ROAD*/` ← `game/road.js`, `/*HAZ*/` ← `game/hazards.js`, `/*RUNMETA*/` ← `game/runmeta.js`, `/*META*/` ← `game/meta.js`. Then `scr('#menu')` runs.
- All files share one scope. Everything in `ls.js` is visible to the modules: `G`, `D`, `DIVES`, `RINGS`, `WF/WS/nW`, `addFish`, `ringClear`, `sdf`, `hardDist`, `gy`, `topY`, `cut`, `addLoose`, `pop`, `hint`, `SFX`, `tone`, `rnd/rr/cellRng/cellSpot`, `prim`, `PRM`, `CSYS`, `JEL`, `MNT`, `swim()`, `SWI`, `META`, `sdAdd`, `toast`, `IC`, `$`, and so on.
- **The modules run before `ls.js` reaches its own bottom.** Declare your top-level object with `var NAME = {...}` (assigned at load). Never call into `ls.js` at load time, only inside functions that `ls.js` calls later.
- `ls.js` treats a module as missing if it is `null`. The stubs in the repo are `var ROAD = null;` and so on, and `ls.js` must work with any of them null: a plain Endless-style run with no road, hazards or gifts.
- Syntax checks: `node --check game/<file>.js`. Full build: `node build/build_ls.mjs` (and `--dev` for unminified, `--test` for the debug/autopilot build).

## Mode flags
- Tide Run is a new `DIVES` entry (Worker 1) with `free: 1, run: 1`. `free` keeps every Endless path: `buildEndless`, `endlessUpdate`, streamed terrain, whales and mantas. `run` switches on: fish/ring content, light meter, harmful jellies, hazards, gifts, the Retry overlay.
- In code: `D.run` is truthy only in Tide Run. Free Swim stays `free: 1` with no `run`, and must behave exactly as now.

## Shared state (owned by Worker 1, in `ls.js`)
```js
var RUN = { on: 0, light: 75, lightMax: 120, zone: 1, beat: 'rest', biome: 'open', dist: 0, s: 0, t: 0,
            gifts: [], second: 0, cashN: 0, cause: '', best: 0, runs: 0 };   // reset in startRun()
var MOD = { catchR: 1, lightPerCash: 1, drain: 1, ringMag: 1, ringRad: 1, streakCap: 4, graze2: 0, cutHalf: 0,
            looseWin: 1, perFish: 1, cdMul: 1, keyRate: 1, nipBlock: 0, currentRide: 1, inkSight: 0,
            urchinProof: 0, geyserSurf: 0 };   // multipliers (1 = no change) or counts/flags (0 = off); reset per run
```
- `RUN.light` counts down in seconds while `G.st === 'play'`. The run ends when it reaches 0, after second wind.
- `MOD` is read by `ls.js` at the existing knob sites:
  - `catchR` scales the 3.3 catch radius in `after()`
  - `ringMag` scales the ring pull in `step()`
  - `ringRad` scales ring radius at placement
  - `streakCap` replaces the 4 in `cashIn`
  - `perFish` scales `swim().per`
  - `cdMul` scales the shell and dash cooldowns
  - `looseWin` scales the 2.5 s loose-fish window
  - `graze2` gives +1 extra fish per graze
  - `cutHalf` makes `cut()` drop only half the cut fish
- Worker 4 writes into `MOD`. Worker 3 reads the hazard counters: `nipBlock`, `currentRide`, `inkSight`, `urchinProof`, `geyserSurf`.

## ROAD (Worker 2, `game/road.js`)
```js
var ROAD = {
  reset(seed),               // a new run: seeded route from (0,0) heading +z (meander); called by startRun()
  build(px, pz),             // called inside buildEndless() when D.run, AFTER the generic cell content is cleared.
                             // Pushes the road's set pieces: PRM primitives (spires, arches, isles, boulders), MESAS,
                             // and envelope-sized cave systems into CSYS (same CSYS entry shape as caveSystem()).
                             // It replaces the random landmark/mesa/cave fill near the road; may keep some far off it.
  seg(x, z),                 // -> { beat: 'rest'|'build'|'peakA'|'rest2'|'peakB', biome: 'open'|'kelp'|'spires'|'arches'|'isles'|'canyon'|'islands'|'cave',
                             //      zone: 1.., nExp: int (design tail), s: metres along road, d: metres from centreline, dir: [x,z] unit, i: segment index }
  spots(ci, cj),             // content for one 600 m cell, deterministic per run seed. Array of
                             //  { k: 'fish', pts: [[x,y,z],...] }            fish string (Worker 1 calls addFish per point)
                             //  { k: 'ring', x,y,z, nx,nz, rad, m: 1|2|4 }   ring (Worker 1 still checks ringClear and drops it if blocked)
                             //  { k: 'haz', type: string, x,y,z, ...params } hazard site (Worker 3 consumes these)
  ahead(x, z, dist),         // -> {x, y, z}: a point on the road `dist` metres ahead of the nearest road point (HUD arrow, idle assist)
  gmap(g),                   // mutate the renderer content object from buildGMAP before A.content(g): add g.road (Float32Array segment table)
  rtExp(n),                  // turn radius for tail n (Worker 2 owns the envelope maths)
};
```
- **Renderer (Worker 2 owns `src/stream.src.html`).** When `g.road` is present, `colG` takes canyon/ridge/hills/terrace weights from the segment table: within ~120 m of the road, with 60 m blends at segment ends. Cave beats raise a reef plateau with a known minimum top height. When `g.road` is absent, output must be identical to today (Free Swim and the three dives).
- **Envelope rules** (from the plan): tunnel radius ≥ max(7, 0.55·Rt + 3); bend radius ≥ Rt + 4; chambers with horizontal radius ≥ Rt + 5 and half-height ≥ 10; ramps ≤ 28°; roofs ≥ 4 m under the plateau minimum; everything within y ∈ [−58, −10]. Here `Rt = 6 + 14·clamp((v−13)/14, 0, 1)` and `v = swim().base + 0.25·min(n, 40)`, with n = `nExp` of the zone. Size against the widest swimmer (Sailfin: base 17, ×1.2 above 25 m/s).
- **Capacity:** ≤ 96 cave segments in total across CSYS, ≤ 8 systems, ≤ 2 caves along the road at once.

## HAZ (Worker 3, `game/hazards.js`)
```js
var HAZ = {
  reset(),                   // new run
  build(sites),              // called after ROAD.build with all 'haz' spots of the 3×3 cells; (re)creates hazard instances (keep ones still in range)
  step(dt),                  // every sim step while G.st === 'play' && D.run, after movement and before after(); may call cut(k), addLoose(...),
                             // pop(), hint(), tone(); return value ignored
  push(),                    // -> [vx, vy, vz] extra velocity this step (currents, geysers); ls.js adds it to the position update
  dist(x, y, z),             // -> distance to the nearest HARD hazard surface (urchins, boulders, harmful jellies are already in hardDist);
                             // ls.js mins it into hardDist() when D.run, and sets HDI = 9000 + id for graze bookkeeping
  lightMul(),                // -> light drain multiplier at the swimmer's position (ink = 3)
  fill(put, max),            // write up to `max` sprites with put(x,y,z,size,dx,dy,dz,kind); returns the count
  near(x, z, r),             // -> true if an active hazard is within r (idle assist avoids it)
};
```
- **Sprite kinds** (Worker 1 adds shader branches; Worker 3 only writes entries):
  - `10` bubble: dx,dy,dz = drift direction, size = radius
  - `11` ink blob: a dark, soft, alpha-blended sprite
  - `12` warning tell: pulsing amber glow
  - `13` urchin glint: a small violet sparkle
  - `14` current streak: an elongated line along dx,dy,dz
  - Worker 1 reserves `MAXH = 320` extra sprite slots in the fish sprite range.
- **Jellies:** in runs, `G.violet` must not be forced on (that's Worker 1's change), so jellies cut. Worker 3 adds drift by moving `j.cx`/`j.cz` in `step`.
- **Tail-nipper:** uses `MNT[4]` (the last manta slot) with a dark skin flag `m.dark = 1`. Worker 1 makes the renderer skin dark via the existing manta uniform `UF[o+5]` (currently 0) as a skin value.
- **Rockfall:** boulders are `prim(2, …)` entries in `PRM` whose `y` animates. Worker 1 exposes `hardDirty()`, which refreshes anything cached.
- **Rule:** no hazard ends a run directly, and every hazard has a tell ≥ 1.5 s ahead.

## RUNMETA (Worker 4, `game/runmeta.js`)
```js
var RUNMETA = {
  reset(),                   // new run: clear MOD to defaults, apply shrine perks (e.g. +5 s starting light → RUN.light)
  onEvent(kind, v),          // 'fish','cash'(n),'cashGold','graze','cut','zone'(z),'beat'(name),'haz'(type survived),'light0','second'
  wantOffer(),               // -> true when a gift offer is due (every 3rd/4th/5th cash-in; first run: after the 2nd)
  offer(done),               // show the pick-1-of-3 card (pauses play: G.st = 'gift'); calls done() after the pick; keys 1/2/3, R reroll, 8 s auto-pick
  hudHTML(),                 // small objectives chip text for the HUD (or '')
  endHTML(),                 // Retry overlay section: objective progress + completions this run
  shrineHTML(), shrineBind(el),   // Tide Shrine panel for the menu (Worker 1 mounts it)
  css: '',                   // extra CSS that Worker 1 appends to the UI stylesheet
};
```
- Persistent data goes in `META.run = { obj: [...], perks: {...}, best: {...} }`. Save with `metaSave()`, and merge in `metaCloud` (tell Worker 1 the merge rule).
- Sand Dollar payouts go through `sdAdd(n, why)`.

## Game states (Worker 1)
- `G.st`:
  - `'play'`
  - `'pause'`
  - `'gift'`: the gift card is up; the sim is frozen; CrazyGames gameplay stays ON
  - `'runover'`: the Retry overlay; CrazyGames gameplay stays ON
  - `'menu'`
- `cgTick` sends `gameplayStop` only for `menu`/`pause`/`load`, and never for `runover` or `gift`.

## Reporting
- When done, reply with:
  - the files changed
  - what works
  - what is stubbed
  - any contract additions
  - how you checked it: `node --check`, the build, and any harness
- Commit on your worktree branch with a clear message. Don't push. The overseer merges.

## Verification rules (owner's direction)
- Two verifiers report to the overseer: A (design feel and vibe) and B (mechanics). The overseer relays their findings to the workers.
- **Cuts are negotiated.** A verifier that wants a feature cut can't cut it alone. It presents the other verifier with alternatives: at least 3, plus "cut" as one option, each with its experience, tell, cost, counter, reused systems and the goal it serves. The two verifiers settle on one option through the overseer. Until then, the feature stays in the build behind a switch.

## Contract additions (round 1)
- **`MOD`** adds `windTail` (the tail needed for second wind, 3 or 5), `restLight` (extra light from rest-beat rings) and `sandProof` (no scatter from sandfalls).
  - Totals are clamped where `ls.js` reads them: `lightPerCash` ≤ 1.2, `drain` ≥ 0.85, `perFish` ≤ 1.15.
  - Light gifts are additive.
- **`RUNMETA`** adds:
  - `pending()`
  - `visual()`
  - `objHTML()`
  - `affordablePerk()` → `{id,name,cost}`
  - `buy(id)`
  - `nextPerk()` → `{n,p}`
  - `merge(mRun, cRun)`
  - the `GIFTS` data table
  - events `'cashGold'` and `'hazSeen'`
  - Offers happen at the start of a rest beat, never straight after a cash-in.
- **Light constants** (verifier B): start 90 s, refill `clamp(2+0.6n,4,25)` (×2 gold), drain +0.2 per zone, first run ×0.8. Also:
  - no drain in run 1 until the first cash-in
  - dusk (<15 s) ×0.7
  - rest beats ×0.5
  - no light loss on cuts
  - All of these sit in one `LIGHT` table.
- **Zone** = one full beat cycle. Beat lengths are set in seconds: zone 1 is rest 15, build 20, peakA 22, rest2 13, cave 25.
- **Chambers:** V ≥ 0.6·R (anisotropic SDF). Hazard tells ≥ 2 s and ≥ 50 m. Prims are baked into terrain chunks: never mutate `PRM` of a built cell, ≤ 256 prims, no moving prims.
- **Hazards:** jelly bloom, rip current, murk (formerly ink), urchin beds, geysers (they lift). Two more are under verifier negotiation:
  - **Dusk Front:** advances along the road at 0.75·base, zone 3+ peak beats.
  - **Sandfalls:** canyon, zone 3+.
  - Rockfall and shelf slides are infeasible. The wrasse is a fallback, off by default.
