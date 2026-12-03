# Handover to the Mac: Tide Run and Riptide (2026-12-03)

Branch `claude/intelligent-brahmagupta-h6w1x1`, head `349ece0` plus this file. It is 103 commits ahead of the Basic Launch build (`686b3cb`). Nothing has been merged to the default branch and no pull request is open.

**Read this first: nobody has played this build on a real GPU.** The cloud container only has software WebGPU. There the shaders compile and the menu loads, but generating a dive or a run hangs. Everything below was checked with headless scripts and bots that drive the real game code against a fake renderer. How it looks, how it feels and how fast it runs are unknown until you play it.

## 1. Get it running

```bash
git fetch origin claude/intelligent-brahmagupta-h6w1x1
```

```bash
git checkout claude/intelligent-brahmagupta-h6w1x1
```

```bash
cd build && npm install && cd ..
```

```bash
node build/build_ls.mjs && cp dist/stream.html dist/lumentide_endless.html
```

Open `dist/lumentide_endless.html` in Chrome. It is already built at this commit, so the build step is only needed after changes.

- `dist/stream_test.html` is the debug build (`node build/build_ls.mjs --test`): autopilot on, mock save, debug keys.
- Useful query flags on the normal build:
  - `?debug` turns on the debug keys and `window.__dbg`.
  - `?auto` runs the autopilot. In Tide Run the sun then never sets; add `&lightloss` for a real run.
  - `?nolightloss` plays by hand with the sun never setting, for looking around.
  - `?speed=N` changes game speed.
- A clean profile (incognito) shows the new-player path: starter fish line, tutorial hints, no objectives chip in run 1.

## 2. What changed since the Basic Launch build

Three layers, oldest first.

**Retention pass** (`lt_features/retention_handoff.md`, section 0):
- starter fish line into a gold ring on a new player's first dive
- point-to-steer as the mouse default (pointer lock is now a setting)
- idle assist
- end-card auto-continue on the three dives
- faster Sand Dollar economy
- daily gift with a streak
- `boot`/`nogpu` stats beacons (off until `STATS_URL` is set)

**Tide Run** is what PLAY starts now (`lt_features/tiderun_plan.md`, interface in `tiderun_contract.md`):
- A light meter drawn as the setting sun. Cash-ins lift it; when it sets the run ends.
- A seeded daily road through beats: rest → build → canyon or islands → rest → cave. Each cycle is a zone.
- Seven non-combat hazards: jellies, rip currents, murk, urchins, geysers, sandfalls, the Dusk Front.
- Pick-1-of-3 gifts at rest beats, three run objectives, a Tide Shrine of permanent perks.
- On fail, a "Dive again" overlay. CrazyGames gameplay stays on through it; only the menu or pause stops it.

**Riptide** is the new tunnel-runner mode, on its own menu button (`lt_features/canyonrush_spec.md`, read the revisions section at the end):
- One endless winding canyon, forward only, speed rising in gears at each opening.
- Obstacle sets with one dodge direction each; a cave with columns and "teeth" gates every third cycle.
- "12 fish guard you": a hit sheds the shoal, a hit unguarded ends the run. No run ends in the first 30 s.

Free Swim and the three handcrafted dives are meant to be unchanged. The renderer's output without a road was compared bit-for-bit against the old one.

New source files: `game/road.js`, `game/hazards.js`, `game/runmeta.js`. Backups from before each pass: `game/*.pre_retention.js`, `game/*.pre_tiderun.js`, `src/stream.src.pre_road.html`.

## 3. What to check on the Mac, in order

### A. Does it run at all
1. Menu loads; PLAY starts Tide Run; RIPTIDE, FREE SWIM and DIVES all start.
2. Watch the console for WebGPU validation errors. The new shader code is the hazard sprite pipeline in `ls.js` and the road terrain, dusk fog and kelp changes in `src/stream.src.html`.
3. Frame rate and chunk backlog: `window.__perf` / `A.perf()` (`want` vs `chunks`, `pend`). The road adds set pieces and wider caves, and Riptide moves at up to 29 m/s, so terrain may not build fast enough ahead of the swimmer. **This is the biggest unknown.**
4. Retry restarts at the road start without a loading screen. Check it really is quick, and that terrain is there when you arrive.

### B. Tide Run feel
Things only eyes can judge:
- The sun gauge: does a cash-in visibly lift it? Does dusk (under 15 s) read as violet water with a brighter shoal, without feeling like an alarm?
- Hazard warnings: every hazard should glow from well ahead (designed for 2 s and 50 m or more). Are they readable in murky water at speed?
- Caves: can you fly the ramps and U-turn in the chambers comfortably with a long tail? Zone 1's cave should be short, with a skylight.
- Rest beats should feel restful: wide water, kelp meadow, half-speed drain.
- Gift cards open about 2.5 s into a rest beat. Do they interrupt?
- The Dusk Front and sandfalls only appear from zone 3, which bots reach at about 3:30–4:00. To see them sooner, use `?nolightloss` and swim on.
- First minute as a new player: one hint at a time, lessons arrive as things happen.

### C. Riptide feel
- Does forward-only feel like a current carrying you, not like jammed controls?
- Bars: the amber edge glow was never seen rendered. Can you judge their height at 70 m?
- The guard display: shield icon or "7/12" on the tail counter, gold glow when guarded, a chime when it arms. After a hit the guard takes 15 s to re-form, shown as a pale "12/12". Is that clear?
- Gear-ups at each opening: is the speed felt?
- The first 600 m should be wide pillar gaps only.

### D. Existing scripts (`tools/cg_promo/`, real Chrome, Node 20)
They hold absolute Mac paths and were written for the old flow, where PLAY started a dive. Expect to adapt them.
- `flow.mjs`: one click to play, pause on blur, the no-WebGPU screen.
- `sizes.mjs`: the 10 iframe sizes. The menu has a new RIPTIDE button, a gift button and a shrine button; the gift card and both retry overlays are new.
- `keys.mjs`, `bypass.mjs`: grottos in the three dives still lock and open.
- `startlag.mjs`: adapt for a run start and for retry.
- `firstmin.mjs`: adapt for Tide Run. Target is a first cash-in by about 20 s hands-off.
- `aimdown.mjs` tests the old captured-mouse aim. Either set Settings → Mouse steering → Capture, or rewrite it for point-to-steer.
- `ttp.mjs`: load time. The page grew from about 360 KB to about 490 KB.

### E. Headless checks (these also run on the Mac, no GPU needed)

```bash
node tools/tiderun/haz_check.mjs
```

```bash
node tools/tiderun/meta_check.mjs
```

```bash
node tools/tiderun/road_check.mjs
```

```bash
node tools/tiderun/road_check.mjs --rush
```

```bash
node tools/tiderun/verify/static_checks.mjs
```

```bash
node tools/tiderun/bots.cjs
```

```bash
node tools/tiderun/bots_rush.cjs
```

The bot suites and `smoke.cjs` need Playwright (`require('playwright')`). On the Mac, run them where Playwright is installed, or `npm i playwright` in a scratch folder and run from there. They write `tools/tiderun/bot_report.md`, `bot_rush_report.md` and `bot_out/*.json`, which are committed, so expect those files to show as modified after a run.

State at this commit:
- `haz_check` 234/234, `meta_check` all pass, `static_checks` 82 pass and 0 fail (46 are marked for manual review).
- `road_check --rush` passes on 20 seeds.
- Both bot suites: 0 page errors.

## 4. Bot numbers at this commit

These are bots, not people. Their collision is a JS copy of the terrain, accurate to about 1 m, and they cannot see.

**Tide Run** (median of 3 runs):

| Bot | Run length | Zone reached |
|---|---|---|
| Autopilot | 4:32 | 3 |
| Typical-player model | 3:34 | 2 |
| Greedy (holds out for long tails) | 4:14 | 2 |
| Hands-off | 1:56 | 2 |

**Riptide** (run 1, then two retries; runs are capped at 6:00):

| Bot | Runs | Hits per run |
|---|---|---|
| Racing line | 6:00, 6:00, 6:00 (cap, tier 12) | 0 |
| Typical player (steers by what is visible) | 2:40, 3:24, 4:34 | 3–6 |
| Novice | 0:54, 3:40, 2:52 | 3–5 |
| Hands-off | 1:09, 1:25, 1:25 | 2 |

The racing-line bot taking 0 hits is the pass condition for Riptide: the marked safe line is clean.

The 10-minute session average is still an estimate. It depends on players choosing to retry, which only real players will show.

## 5. Known gaps and things I would look at first

- **Performance and streaming at speed** (see 3A). Untested.
- **Mobile is untouched.** Touch steering exists, but none of the new UI or modes were tuned for it, and devices without WebGPU still get the "can't show the ocean" screen.
- **Riptide difficulty is a little soft.** Two retries land above the targets I set: typical player 4:34 against 2–4 min, novice 3:40 and 2:52 against 1–2 min.
- **Tide Run's zone 3 content is rarely reached** in a 3–5 minute run. That was accepted as a late reveal; the retry overlay teases it once you reach zone 2.
- **Skipped:** a wider field of view per Riptide gear; glints on stalactite tips in Tide Run caves (the helper `ROAD.spikeTips` exists but nothing draws them).
- **The wrasse hazard** is built but switched off (`HAZ.enabled.wrasse = 0`).
- **`bot_notes.md`** is Worker 5's hand-written notes from the first bot run. Most bugs in it are fixed; treat it as history.
- **The upload folder is stale.** `out/crazygames_submission/upload/index.html` and `lumentide_html5.zip` are still the Basic Launch build. Rebuild them from `dist/lumentide_endless.html` only after you have played it.

## 6. Decisions waiting for you

1. **The name "Riptide".** Your request said tunnel runner; the design review suggested Riptide over Rush. It is the `n:` field of `DIVES[5]` in `game/ls.js` plus the menu button label in `game/ui.js`.
2. **The 15 s guard re-form in Riptide.** It is a second rule on top of "12 fish guard you", added because the typical-player bot otherwise ran close to 5 minutes. Constants are in the `RUSH` table in `ls.js` (`armDelay`, `guardCap`, `openT`, `shedAllTier`).
3. **Point-to-steer as the default in every mode**, including the dives. Click-to-capture is in Settings → Mouse steering.
4. **Hazard swaps.** The tail-nipper became the Dusk Front and rockfall became sandfalls, because obstacles are baked into terrain chunks and cannot move.
5. **Stats.** Set `STATS_URL` at the top of `game/ls.js` to your hosted `tools/stats.php` or the Cloudflare worker. It then records `boot`, `nogpu`, `run_end` (bucketed run length) and `rush_end`. Without it there is no data on real run lengths.
6. **Basic Launch.** It may already have closed (it could end from 3–4 Dec). Ask CrazyGames support whether it can be restarted after a new version ships.

## 7. Where the tuning knobs are

| What | Where |
|---|---|
| Tide Run light: start, refill, drain per zone, dusk, hold | `LIGHT` table, `game/ls.js` |
| Gift effects and caps | `RUNMETA.GIFTS`, `CAPS`, `game/runmeta.js` |
| Shrine perks and costs, objectives | `game/runmeta.js` |
| Beat lengths, biomes, ring spacing, cave sizes | `game/road.js` |
| Riptide speed, guard, opening grace, idle assist | `RUSH` table, `game/ls.js` |
| Riptide obstacle sets and spacing | rush profile in `game/road.js` (`mkSets`) |
| Hazard zone gates, on/off switches | `ZMIN`, `HAZ.enabled`, `game/hazards.js` |
| Sand Dollar payouts and prices | `game/meta.js` |

After changing light constants, `node tools/tiderun/verify/light_sim.mjs --fromcode` re-simulates run lengths, and the bot suites give the measured ones.

## 8. Process notes

- `CLAUDE.md` documents both modes, the hard limits (256 prims, prims baked into chunks, terrain only spans y −64…0) and every checker.
- Your rule is recorded there: a verifier that wants a feature cut must negotiate with the other verifier, presenting at least 3 alternatives plus "cut".
- `.claude/worktrees/` held the agents' working copies and is git-ignored; it does not come across with the pull.
