# Plan: "Tide Run", a run-based PLAY mode aiming for 10+ minute sessions

## Context
On CrazyGames Basic Launch, Lumen Tide averages **2m09s on desktop and 1m35s on mobile**. Only 2% of visitors reach 10 minutes. The owner wants sessions of **at least 10 minutes on average**. CrazyGames says successful titles often reach 10+ minutes, and its top-20% Arcade line is about 11 minutes. That is top-tier, so treat 10 minutes as the goal and **3m30 → 6 → 10** as the milestones.

Today's structure works against long sessions:
- **Dives:** a fixed 6-minute dive on a walled 440 m map. The run ends at a hard end card, the natural place to quit.
- **Endless:** you can't catch anything (`populate()` returns early when `D.free`, `ls.js` ~l.339), so it has no stakes and no growth.

The earlier retention pass (commit `69c2d32`) fixed the first minute: a starter fish line, point-to-steer, idle assist, auto-continue, a faster economy and a daily gift. This plan reworks the session structure itself.

### What the research says, and how it maps to design
| Finding | Source | Design consequence |
|---|---|---|
| A 15–30 s core loop, 1–4 min runs, and several runs chained into a 5–15 min session is the arcade pattern. | [game-ace](https://game-ace.com/blog/arcade-game-design/), [Yodo1](https://www.yodo1.com/blog/expert-tips-for-simplifying-the-core-loop-in-game-design), [dev.to browser arcade](https://dev.to/toolswithalex/what-running-a-200-game-browser-arcade-taught-me-about-instant-play-ux-1fdp) | 10 minutes comes from **2–4 runs per session**, plus runs that lengthen with skill and meta. One long run is not the goal. Keep the existing loop (catch fish, cash in at a ring, ~20 s). |
| GameAnalytics arcade median session is ~6m42s; the top 10% of mobile titles reach ~8 min. | [GameAnalytics 2025](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks) | 10 minutes average needs a "one more run" pull, not just a longer run. |
| Competence, autonomy and relatedness predict enjoyment **and future play**. | [Ryan, Rigby & Przybylski 2006](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf) | Make runs end through **player error** (competence feedback, a readable cause). Add **pick-1-of-3 choices** (autonomy). |
| Goal gradient: feedback that you're near a goal raises motivation and persistence. Near-miss effects on persistence are contested, but near misses raise the urge to continue. | [Sci Rep 2024 (Wordle)](https://doaj.org/article/cdde8b4e865c4a929ed8887df870cf17), [Pisklak et al. 2019](https://link.springer.com/article/10.1007%2Fs10899-019-09891-8) | Keep progress to the *next* thing always visible: light, next gift, next objective, best score. The end card states the closest miss ("light ran out 38 m from a gold ring"; "212 short of your best"). |
| Endowed progress and Zeigarnik: started-but-unfinished goals pull people back. Too many goals overwhelm. | [Game Developer: endowed progress](https://gamedeveloper.com/game-platforms/the-psychology-of-games-the-endowed-progress-effect-and-game-quests), [Madigan: Zeigarnik](https://www.psychologyofgames.com/2017/01/3613/) | **3 run objectives** (Jetpack Joyride-style), each pre-filled with some progress. Unfinished ones carry over to the next run. |
| Uncertainty and curiosity drive moment-to-moment engagement. | [Kumari et al. CHI PLAY 2019](https://eprints.whiterose.ac.uk/149801/1/fp1369_kumariA.pdf), [Tang & Kirman 2024](https://eprints.whiterose.ac.uk/210197/1/Exploring_Curiosity_in_Games_A_Framework_and_Questionnaire_Study_of_Player_Perspectives.pdf) | Use **random tide events** (whale pass, manta escort, golden shoal, jelly bloom) and random gift offers. Endless's daily seeded world gives a reason to explore. |
| Variable reward schedules are preferred over fixed ones. | [Princeton TR 2012](https://www.cs.princeton.edu/techreports/2012/931.pdf) | Random gift offers and rare gold or ×3 events. Keep it fair: no paid randomness. |
| Pacing should be a sawtooth, with rises, peaks and rest; flat intensity is monotonous. | [Stout: intensity ramps](https://www.gamedeveloper.com/design/trinity-part-6-intensity-ramps), [Lopez: pacing](https://www.gamedeveloper.com/design/gameplay-fundamentals-revisited-part-2-building-a-pacing-structure) | Run **tide phases** of ~75–90 s (calm → surge → hazard → reward), with the base difficulty ramping by zone. |
| DDA can keep players in the flow band, but evidence is mixed and mostly from small studies. | [IntechOpen DDA review](https://www.intechopen.com/chapters/1228576), [Union thesis](https://cs.union.edu/Archives/SeniorProjects/2015/CS.2015/files/mengew/cody_thesis-revised.pdf) | Use a light-touch rubber band: drain slows while the player struggles, plus one "second wind" per run. No hidden heavy scaling. |
| Roguelite meta-progression gives a sense of progress even after failure. Too much of it erodes the sense of mastery. | [Kammonen thesis](https://www.theseus.fi/bitstream/handle/10024/881994/Kammonen_Eino.pdf?sequence=2), [HIS thesis](https://his.diva-portal.org/smash/get/diva2:2072480/FULLTEXT01.pdf), [Vampire Survivors analysis](https://corporate-governance.docstore.port.ac.uk/news-events-and-blogs/blogs/popular-culture/vampire-survivors-how-developers-used-gambling-psychology-to-create-a-bafta-winning-game) | Add **small** permanent perks bought with Sand Dollars (+5 s starting light, and so on), so run 2 is longer than run 1. |
| Faster retry means more "one more run". Early-session behaviour predicts churn. | [Drachen et al. AIIDE 2016](https://arxiv.org/pdf/1607.03202), VS commentary | Restart **without regenerating the world** (Endless is already streamed, so it's instant). Space restarts. Fewer than 2 clicks from the end card back to swimming. |
| Juicy feedback likely helps player experience; evidence is moderate. | [Hicks et al. DiGRA](https://dl.digra.org/index.php/dl/article/view/936) | Each gift pick, zone change and objective completion gets a pop, a sound and a short flash. |
| Extrinsic rewards can crowd out intrinsic interest, mostly where interest is already high. | [Overjustification and achievements](https://www.psychologyofgames.com/2016/10/the-overjustification-effect-and-game-achievements/) | Rewards should feed back into play (gifts change how you swim). Don't add more badge-only achievements. |

## Recommended design: Tide Run (becomes PLAY)
One endless, streamed run on today's seeded sea. The run lasts as long as you keep the **Light** alive.

0. **The Tide Road: a designed course, not open ocean (owner's direction).** Hazards only matter in constrained space, so a run follows a seeded, meandering route through **alternating biome segments**. It works like an endless runner, but the player has free 3D control and can leave the route; content concentrates along it. Biome segments are ~350–600 m long, which is ~20–35 s at the expected speed (`v = base + 0.25·n`, ≈17–24 m/s). They follow the **sawtooth**:

   | Beat | Biome options | Space | Hazards | Reward |
   |---|---|---|---|---|
   | Rest | Open plains, kelp meadow | Wide, nothing hard within 40 m | None | Dense fish fields, a white ring (cash in, refill light) |
   | Build | Spire forest, arch field, isle cluster | Gaps ≥ 2× the turn radius | First-batch hazards, sparse | Fish strings threading the gaps |
   | Peak A | Canyon run, island chain (islands break the surface; existing slide-off code) | A corridor; meander radius ≫ turn radius | Phase hazard: currents, urchins, rockfall in canyons | Gold ring at the exit |
   | Rest | Open | | | |
   | Peak B | **Cave** under a reef plateau | Sized from the swimmer's turning envelope (below) | Urchins, ink, nipper | Gold ring in the big chamber; ×4 grotto rings in side loops |

   Each full cycle (~2–2.5 min) raises the zone tier: denser build sections, more hazard types, faster drain and a higher multiplier.
   - **Route:** a spline of seeded control points, about one per 300 m, with a gentle meander. The HUD arrow (`#nxr`/`nextTarget`) and the minimap show the road ahead. Rings and fish strings sit on or near it.
   - **Terrain:** the generator's biome mix (`colG` in `src/stream.src.html`, ~l.101–110) takes canyon/ridge/hills/terraces weights `b1`/`b2`/`b3` from low-frequency noise. In runs, it instead reads a **segment table** pushed as uniforms: road segment endpoints plus biome weights. Each segment's weights apply within ~120 m of the road and blend over 60 m at segment boundaries; outside, they fade to a neutral plain. The JS side mirrors the same table, so content placement knows the biome. The existing meandering-canyon term (`X4`, l.107) is reused with its axis aligned to each canyon segment.
   - **Streaming:** this replaces purely random 3×3 cell content for runs. Free Swim keeps the old generator.

   **Cave and corridor geometry from the swimmer's turning envelope** (measured from `step()`):
   - **Turn radius:** `Rt = 6 + 14·clamp((v−13)/14, 0, 1)` m. That's ~8 m with an empty tail, ~10.5 m at 10 fish, ~13 m at 20, ~15.5 m at 30 and 18 m at 40; ×1.2 for the Sailfin above 25 m/s. Hover cuts it to ×0.35, or ×0.2 for the Shellback.
   - **Max climb/dive:** ~37°, from `vy = 0.75·v`.
   - **Design tail per zone** (`n_exp`): 12, 20, 28, 36…, used for `Rt_exp`.
   - **Tunnel radius** ≥ max(7, 0.55·Rt_exp + 3) m, so 9.6–13 m. Today's Endless tunnels are 3.6–6.5 m.
   - **Tunnel bend radius** (centreline) ≥ Rt_exp + 4 m. Bends are generated as arcs, not today's ±0.9 rad kinks per 12–24 m.
   - **Turnaround chambers:** horizontal radius ≥ Rt_exp + 5 m (≈15–23 m) and half-height ≥ 10 m. Every cave has at least one, so a full U-turn fits without hover, plus a hover hint.
   - **Entrances and exits are ramps, not shafts.** Slope is ≤ 28° (`tan` 0.53, inside the 37° limit with a margin for steering), funnel radius 14 → tunnel radius. Dropping 25 m takes ≥ 47 m of run. Today's entry shafts drop ~40 m within ±4 m, which no swimmer can follow.
   - **Vertical budget:** the renderer's terrain SDF covers only y −64…0 (`sdf` y-grid), and the swimmer is clamped to −60…−8. To make caves "deeper", the **cave biome raises the seabed into a reef plateau**: top ≈ −12…−16, noise amplitude bounded. Tunnels then run between −22 and −56 with ≥ 4 m of rock above every roof by construction. There's no `CAVE_HT` measurement for streamed content, so roof clearance comes from the plateau's known minimum height.
   - **Capacity:** the renderer allows 96 cave segments and 8 systems. Wider caves need fewer, longer segments; keep ≤ 2 caves streamed at once along the road.
   - **Tail interplay (risk/reward):** cash in at the rest ring before a cave and you turn tight and easy. Carry a long tail in and you turn wide but score a big payout at the chamber's gold ring. The pre-cave rest segment always has a ring, and the hint says so the first time.
   - The same envelope rule sizes spire-forest gaps (≥ 2·Rt_exp between hard objects on the road), canyon width (floor ≥ 2·Rt_exp + 8 m) and island-chain spacing.

1. **Arena.** Reuse the Endless generator (`buildEndless`, `endlessUpdate`, cells of 600 m). It has no edge wall, and its landmarks, caves, whales and mantas already stream.
2. **Content streaming (new `populateCell`).** Endless already builds landmark rings and fish lines (`LMR`/`LMF`), grottos and cave segments, but never turns them into gameplay. On each cell change, *add* content for new cells and *cull* content outside the 3×3 window, instead of resetting everything:
   - fish strings, using the `SCH` pattern code in `populate()`
   - white rings placed with `ringClear`
   - landmark gold rings and fish lines (`LMR`/`LMF`)
   - grotto ×4 rings with tunnel fish strings
   - Stay within capacities: `MAXW` 800 fish, `NR` 39 ring slots, `MAXJ` 40 jellies.
3. **Light meter.** It replaces the fixed sunset; the `#sun` HUD widget is repurposed as a light gauge.
   - Start at 75 s.
   - Each cash-in adds `clamp(3 + 0.6·n, 4, 25)` s, doubled on gold.
   - Grazes add +1 s.
   - Cuts cost 3 s.
   - Drain speeds up by zone.
   - Below 15 s: warning hint, music change, darker scene. The renderer's sun/light uniforms already exist (`UF[74]`, `UF[128]`).
   - **Second wind:** once per run, when the light hits 0 with a tail of 5 or more, you get 6 s to reach a ring (near-miss rescue).
4. **Zones and tide phases (sawtooth).** Item 0 now sets the pacing by *space*: the biome beats along the road. The timed phases below become events layered onto those beats: surge on a rest beat, hazard on a peak, reward at a segment exit. Zone = distance band (0–600 m, 600–1500 m, …).
   - Each zone raises the score multiplier (×1, ×1.25, ×1.5…) and the drain (+10%).
   - Phases cycle every ~80 s:
     - **Calm:** dense fish.
     - **Surge:** a golden shoal plus a gold ring, using the starter-line code `starterRun`.
     - **Hazard:** jellies become harmful in runs (lift the `G.violet = D.free` override), and the jelly fields get denser.
     - **Reward:** a whale bonus ring (reuse the `bonusOn`/whale ring code) or a manta escort (reuse `mantaSpawn`).
   - Phase banners use `pop()`.
4b. **Hazards: avoid, outrun or ride. There is no combat and nothing to attack.**

Each hazard has a readable tell, a cost paid in tail or light (never a "death" on its own), and a skill-based way through. They rotate as the Hazard phase's set piece. Zones decide which hazards can appear and how dense they are.

| Hazard | What the player does | Cost if hit | Reused systems |
|---|---|---|---|
| **Jelly bloom** (now harmful in runs) | Drifting jelly walls cross your path; thread the gaps. | Tail cut at the touch point | `JEL`/`JFIELDS`, `hardDist` jelly term; drop the `G.violet = D.free` override when `D.run`; add drift velocity to `j.cx`/`j.cz` |
| **Rip current** | A band of water flowing in one direction. Going **with** it gives free speed and a +1 s light bonus per second; going across it drags you sideways toward rock. It's a risk/reward lane. | None directly; it pushes you into other hazards | A new `CURR[]` list of capsule zones that add velocity in `step()`. Shown as streaming bubble sprites in the fish sprite buffer, using a spare sprite kind in `fillEnt`/WGSL `k`, drifting along the flow |
| **Ink cloud (dark water)** | Patches of black water. Inside, light drains 3× and fish are hidden. Go round, or Dash/hover-turn through. | Light | Dark sprite clusters (same sprite path, dark tint). Check is a sphere test in `step()` |
| **Urchin beds** | Spine fields on the seabed and cave floors. Skim above them; grazing nearby still pays a free fish. | Tail cut | Existing `spikeDist` (cave spikes, `ls.js` ~l.552) extended to seabed patches seeded per cell. It already goes through `hardDist`, so grazes work for free |
| **Tail-nipper (shadow ray)** | A dark wild ray shadows you and drifts toward your tail. If it reaches you it nips the last 3 fish, which scatter as re-catchable loose fish. Outrun it (tail speed), break line of sight through an arch or cave, or cash in. Never attackable. | Up to 3 fish | One `MNT` manta slot with a dark skin and its own pursuit steering (based on `mantasFree`). Loose-fish code `addLoose(...,0)` |
| **Vent geysers** | Bubble columns from seabed vents that pulse every few seconds. A pulse throws you upward and scatters 30% of the tail. Time your pass between pulses; the column top is a fish-rich updraft. | Part of the tail | Column test in `step()`. Visual: bubble sprites plus the existing particle system. Fish strings spawn above (the `SCH` pattern) |
| **Rockfall canyons** (zone 3+) | In canyon cells, boulders drop at intervals along a marked lane, shown by a shadow/glow tell 1.5 s ahead. | Ram stun + tail cut | `prim(2, …)` boulder primitives animated through the hard-object list (`PRM` with `y` changing); `hardDist` already handles them |

**Rules for all hazards:**
- A hazard never ends a run by itself. Only the light reaching zero ends a run, and it only drains while you lose tail.
- Every hazard has a tell at least 1.5 s ahead, plus a first-time `hint()`.
- Idle assist steers around active hazards.
- Gifts give counters: urchin-proof belly, current rider (×2 current speed), ink sight, nipper-repellent (shell-like, block one nip), geyser surfer.
- Rockfall and tail-nippers come last in the build order, because they need moving hard objects and new steering.

5. **Tide Gifts: pick 1 of 3.**
   - Offered after every 3rd cash-in early on (then every 4th, then every 5th). Uses the card UI with keys 1/2/3, and the game pauses while the card is up.
   - The pool is ~14 numeric knobs that already exist in the code:
     - catch radius (3.3 in `after()`)
     - light per cash-in, drain rate
     - ring magnet strength (`step()` ring pull)
     - ring radius
     - streak cap (`sm` in `cashIn`)
     - grazes give 2 fish, cuts drop half the tail, loose-fish catch window (2.5 s)
     - speed per fish (`swim().per`)
     - hover/dash/shell cooldowns
     - key fish appear more often
     - start the next phase early
   - Rarity tints; no duplicates beyond 3 stacks; one reroll per offer.
6. **Run objectives (3 at a time).** A pool modelled on `DPOOL`/`DE()`, for example:
   - "cash in a 25-fish tail"
   - "reach zone 3"
   - "pick 2 gifts of one kind"
   - "graze 5 times"
   - "survive a jelly bloom"
   
   They're shown on the end card and the pause card. Completing one pays Sand Dollars and draws a new one. Unfinished ones persist across runs. Each new objective starts with some progress already filled in.
7. **Meta between runs ("Tide Shrine", inside the existing carousel/shop).** Small permanent perks bought with Sand Dollars:
   - +5 s starting light (×3)
   - start with one random gift
   - +1 reroll
   - second wind at a tail of 3 or more
   
   Costs fit the faster economy, so one perk or skin should be affordable every 1–2 runs. Existing skins, swimmers, dailies and the daily gift remain.
8. **Fail = a Retry overlay, not a gameplay end (owner's requirement).** When the light runs out, a "Light faded" overlay with a focused **Retry** button (Space) appears. It also has "Main menu". It is *not* a gameplay end:
   - `G.st` becomes `runover`.
   - `cgTick` treats it as still in gameplay, so no `gameplayStop` is sent.
   - Nothing ends the session or submits as if the player had left.
   - Retry restarts the run in place.
   - Only "Main menu" does what a real end does: `cg('gameplayStop')`, the best-table entry and the menu.
   - Run results (Sand Dollars, objectives, best) are banked at the moment of failure, so nothing is lost if the player then closes the tab.
   
   **The overlay's contents:**
   - Show score, distance, zone, gifts taken, objective progress and the **nearest miss**.
   - "Dive again" is focused (Space).
   - It restarts at the current position, so the world doesn't regenerate.
   - It shows the next shrine or skin goal (`goalHTML`).
   - It does not auto-continue into a new run; auto-continue stays only for the handcrafted dives.
9. **First run.**
   - Keep `starterRun` (straight fish line into a gold ring).
   - Keep idle assist, extended to Tide Run, since autopilot targeting already works against `SCH`/`RINGS`.
   - Run 1 gets slower drain (×0.7) and a guaranteed first gift offer after the 2nd cash-in.
10. **Menu.**
    - PLAY → Tide Run.
    - DIVES keeps the 3 handcrafted dives.
    - ENDLESS becomes "Free Swim" (relaxing, no light).
    - The menu shows best run, distance, and objective chips.

### Session math (the reason for this design)
These are planning assumptions, to be confirmed in step 7 of the build order:
- Menu and other time ≈ 1.0 min.
- Run 1 ≈ 3.0 min.
- 70% retry, run 2 ≈ 3.8 min.
- 55% of those retry again, run 3 ≈ 4.5 min.
- 40% of those go on, a further ≈ 5.0 min.

Expected ≈ 1 + 3 + 2.7 + 1.7 + 0.8 ≈ **9.2 min**. Reaching 10 depends on run length growing with skill, perks and gifts, and on retry rates. **Tune the light so that idle assist alone gets ~2 min, a typical new player ~3 min, and `?auto` ~6 min.**

## Files to change
- `game/ls.js`:
  - a new `DIVES` entry `{ run: 1, … }` sharing Endless terrain settings, plus a `RUN` state object
  - `startDive`/`goPlay` gain a run branch with no regen on retry
  - new `populateCell`, cell add/cull inside `endlessUpdate`
  - light meter in `step`/`after`, replacing the `DIVE_T` sunset when `D.run`
  - zones and phases
  - gift effects applied through a `MOD` multiplier table read at the existing knob sites
  - run end and end card; HUD updates in `updHud`/`hudTick`
  - `nextTarget` gets a run branch (fish → ring → phase event)
  - music layers driven by phase and light
- `game/meta.js`:
  - run objectives (reuse the `DE()` event hooks: `onCash`, `onFish`, `onGraze`, `onCut`)
  - shrine perks in `META`
  - run Sand Dollar payout
  - best-run table `META.hs[4]`
  - achievements for zones
- `game/ui.js`:
  - light gauge
  - zone and phase banner
  - gift card (3 large buttons with keys 1/2/3)
  - objective chips
  - end-card layout
  - shrine panel
- `tools/stats_worker.js`, `tools/stats.php`: add `run_end` with bucketed length (`r` = `<1m`, `1-3`, `3-6`, `6-10`, `10+`) and end cause, so the owner can see run-length distribution once `STATS_URL` is set.
- Backups: `game/*.pre_tiderun.js`.

### Reuse (do not rewrite)
- `cashIn`, `cut`, graze and loose-fish code
- `ringClear`, `addFish`, `spot`/`cellSpot`/`cellRng`
- `landmark()`, `caveIn()`
- `whaleSpawn`/`mantaSpawn`, the `bonusOn` whale ring
- `starterRun`, `autopilot(ringN)`
- `card(…, auto)`, `pop`/`hint`/`toast`
- `DE()`, `achGive`, `sdAdd`, `goalHTML`, `hsAdd`
- `drawMap` (already handles fish and rings), the `LBL` payout labels, the `#nxr` arrow
- `SFX`, `MS.lay`

## Build order (each step shippable)
1. Tide Run core: streamed fish and rings in Endless terrain, light meter, Retry overlay (no gameplay end), instant retry, PLAY switch.
1b. Tide Road:
   - route spline and segment table (JS)
   - renderer biome weights from the segment table (`colG` in `stream.src.html`)
   - reef-plateau cave generator sized by the turning envelope, which replaces `caveSystem` in runs
   - content placed per biome beat
   - verify roof clearance and envelope with a headless probe that flies `Rt_exp` U-turns in every chamber and follows every ramp at 28°
2. Zones, tide phases, music by phase. Hazards, first batch: jelly bloom, rip current, ink cloud, urchin beds.
2b. Hazards, second batch: vent geysers, tail-nipper, rockfall.
3. Tide Gifts (pick 1 of 3) and the `MOD` table.
4. Run objectives and nearest-miss end card.
5. Shrine perks and economy retune.
6. Telemetry `run_end` and tuning pass.
7. Mac playtests: tune the light so the distribution targets above hold.

## Execution: parallel agents with me as overseer (owner's direction)
All workers start from the current branch head. Each works in its own git worktree, and I merge. To keep merges clean, new systems go in **new files** that `build/build_ls.mjs` inlines at markers inside the game IIFE, the same way it inlines `meta.js`. They share one scope, so the interface is a set of named globals I fix up front (the contract below).

**Worker 1: Run core and integration.** Owns `game/ls.js`, `game/meta.js`, `game/ui.js` and the build script.
- Tide Run `DIVES` entry, `RUN` state, light meter, second wind.
- Retry overlay: `G.st = 'runover'`; `cgTick` keeps gameplay on; only the menu stops it; results banked on fail.
- Instant retry, PLAY switch, run Sand Dollar payout, best-run table, end-of-run nearest-miss line.
- Streamed fish and rings via `populateCell`/cull.
- The `MOD` knob table read at the existing sites.
- Hook calls into the other workers' modules (no-ops if absent).
- Builds markers `/*ROAD*/`, `/*HAZ*/`, `/*RUNMETA*/`.

**Worker 2: Tide Road terrain and caves.** Owns `game/road.js` (new) and the renderer `src/stream.src.html`.
- Route spline and segment table.
- `colG` biome weights from a segment uniform block in runs.
- Reef-plateau cave generator sized by the turning envelope (replaces `caveSystem` when `D.run`), with ramps ≤ 28°, bend radius ≥ Rt_exp + 4, chambers ≥ Rt_exp + 5.
- Content spots per beat, exported to Worker 1.

**Worker 3: Hazards.** Owns `game/hazards.js` (new).
- Jelly bloom drift, rip current, ink cloud, urchin beds (extending `spikeDist` through a `hazDist` hook), vent geysers, tail-nipper, rockfall.
- Each has a tell, a cost and a counter; hints on first sight.
- Sprite emitters through a `hazFill(ENT, base)` hook, using a spare sprite kind (the WGSL change goes via Worker 1's `WG` string, specified in the hazard's report).

**Worker 4: Gifts, objectives and shrine.** Owns `game/runmeta.js` (new) plus its UI fragments, handed to Worker 1 as markup and CSS strings.
- Pick-1-of-3 gift pool writing into `MOD`, with rarity, stacking, one reroll and an 8 s auto-pick.
- Run objectives with endowed progress and carry-over.
- Shrine perks and costs.

**Interface contract** (globals in the shared IIFE):
- `RUN` `{ on, light, zone, beat, dist, gifts[], second }`
- `MOD` `{ catchR, lightPerCash, drain, ringMag, ringRad, streakCap, graze2, cutHalf, looseWin, perFish, cdMul, keyRate, nipBlock, currentRide, inkSight, urchinProof, geyserSurf }`
- `ROAD` `{ build(px, pz), seg(x, z) → { beat, biome, zone, nExp, s }, spots(beat), uniforms(UF|block), caves() }`
- `HAZ` `{ build(cells), step(dt), dist(x, y, z), fill(ENT, i0) → n, light(dt) }`
- `RUNMETA` `{ offer(), pickUI(), onEvent(kind, v), endHTML(), shrineHTML() }`

**Verifier A: design feel and vibe.** Reports to me only, after each worker milestone.
- Reads the plan, the research table and the diffs.
- Judges each against pacing (the sawtooth beats in seconds), readability (tells, hints, HUD clutter), fairness (non-combat, no unavoidable hits), the calm "lumen tide" mood, the onboarding of the first 60 s, and the retry pull.
- Gives concrete, ranked changes.

**Verifier B: mechanics.** Reports to me only.
- Build and `node --check`.
- A **headless pure-JS harness** (no GPU) that imports the movement model from `step()` (turn radius and climb limits) plus the analytic cave SDF (`caveDist`/segment math). It flies the swimmer through every generated cave for zones 1–4 at `n_exp`: ramp entries, bends, U-turns in each chamber, roof clearance against the plateau minimum.
- Checks capacity limits (fish ≤ 800, rings ≤ 39, cave segments ≤ 96, jellies ≤ 40), the light-meter balance (simulated run-length distribution), the Retry overlay never sending `gameplayStop`, and the handcrafted dives unchanged.
- Reports pass/fail with numbers.

**My loop:**
1. Write the contract.
2. Launch the 4 workers in parallel.
3. As each reports, launch or continue the verifiers on that diff.
4. Turn the verifier findings into specific instructions for the right worker (via `SendMessage`).
5. Merge in order: Worker 1 → 2 → 3 → 4.
6. Run a final verifier pass on the merged build.
7. Push and report.

GPU play can't happen in this container: dive generation hangs under SwiftShader. So the Mac checks in the Verification section remain for the owner.

## Verification
- `node --check` on all three game files. Build with `node build/build_ls.mjs` and `--test`, then copy to `dist/lumentide_endless.html`.
- Headless simulation with `?auto`. Run under SwiftShader if possible; otherwise on the Mac with real Chrome. Log `RUN` state every 5 s game-time, record run length and end cause for:
  - `?auto` (skilled)
  - hands-off with idle assist (novice)
  - `?auto&autoring=6` (greedy-short)
  
  Targets: ~6 min, ~2 min, ~3 min.
- Check capacity under streaming: fish ≤ 800, rings ≤ 39, no frame spikes on cell change. Use `A.perf()` and the `tools/cg_promo/startlag.mjs` approach for retry start time (target < 1 s, with no loading screen on retry).
- Regression: the 3 handcrafted dives still work (`keys.mjs`, `bypass.mjs`); Free Swim unchanged; `flow.mjs` (one click to play, pause on blur); `sizes.mjs` (gift card and end card at 10 iframe sizes, no text under 12 px).
- After shipping: the CrazyGames funnel (≥1 min, ≥10 min) plus `run_end` buckets. Success means desktop average ≥ 6 min in the first week, then tuning toward 10.

## Risks
- **10 minutes average is top-tier; the plan may land at 6–8.** Measure, don't assume.
- **Streaming add/cull with fixed buffers** is the main engineering risk.
- **Pick-1-of-3 cards interrupt flow.** Keep them fast and pause-safe, and allow auto-pick after 8 s of inactivity.
- **Mobile is out of scope**, including the WebGPU fallback.
