Worker 5, 2026-12-02, from the logs below (game date 2026-12-02, DSEED 2220908350). Runs are deterministic: the same command gives the same report.

**Against the plan's targets** (idle ≈ 2 min, typical ≈ 3 min, `?auto` ≈ 6 min): see the medians above, which split run 1 from retries. When these notes were written (before the 2026-12-02 merge), the medians were idle 2:41, steady 3:26, greedy 3:15 and auto 5:27, close to the plan. But idle's retries end with **0 cash-ins** (bug 2), and every bot loses fish to things a player can't learn to avoid (bugs 4 and 5).

### Bugs (precise; every one reproduces from the logs or the `node` one-liners below)

1. **Crash when swimming behind the start.** `game/road.js`, `near()` (l.46) via `tg()` (l.35):
   - For any point with `z < ND[0].z` (−600 m, behind the road's first node), no slab contains it, so `bd` stays `Infinity` and the upward loop never breaks.
   - It reaches `test(ND.length − 2)`, then `na(ND.length − 1)`, then `tg()`, which reads `ND[i + 1].x` of `undefined`.
   - **In play:** turn round at the start and cross `z < 0`. `endlessUpdate` → `buildEndless` → `ROAD.build` → `post()` → `nr()` → `near()` runs for cell row `cj − 1` (z down to −1200) and throws.
   - After that, `after()` throws every frame on `gt.pp` (`const [cx, cy, cz] = gt.pp`, a GROT entry from the half-built cell set). The game is frozen.
   - **Evidence:** the `reverse` bot dies 1.8 s into the run, 21 frame errors (see Anomalies → page error). `ROAD.near(0, -601)`, `near(300, -900)` and `seg(0, -700)` throw after `ROAD.reset(DSEED)`.
   - **Fix idea:** clamp `i + 1` in `tg`, and give points behind the first node `bd` = distance to `ND[0]`.
2. **The idle assist orbits rings and never crosses them.** `game/ls.js`, `step()` l.1015 blends `autopilot(12)` at 0.55. `autopilot()` (l.1137) aims at the ring centre (`tx = R.x`) with no line-up along `R.nx/R.nz`. The ring magnet in `step()` only pulls when the heading crosses the ring plane (`|den| > .35`, `t < 22`), and an orbit's tangent never does.
   - **idle runs 2 and 3:** a 151 s orbit at 47 m around the first road ring (0, −20, 100), tail 29, **0 cash-ins**, the run ends by light.
   - **idle run 1:** five 34–53 s orbits around white rest-beat rings.
   - A hands-off player never gets past the first ring on a retry.
3. **Hazard avoidance makes the autopilot and idle assist circle a ring for minutes.** `game/ls.js`, `autopilot()` l.1150: `HAZ.near(tx, tz, 8)` tests the *target* in 2D, ignoring height.
   - `game/road.js` spots put the cave's urchin bed centred on the chamber's gold ring: urchin 0 m from (66, −38, 2606), R 19, on the cave floor below the ring.
   - So the assist swerves away every time.
   - **Evidence:** `deep` orbits the Glass Vault chamber for 673 s. `auto` circles 75, 35 and 69 s with a hazard at the ring (stall records in the timelines carry `ring.haz`).
4. **Pinned under a cave mouth.** `game/ls.js`:
   - `autopilot()` targets a ring inside a cave through the plateau cliff. It only follows `ROAD.ahead` (the racing line through the notch) when the ring is more than 140 m away.
   - The hands-off lift is switched off within 35 m of cave entrances (`nearMouth`, l.1019).
   - **auto run 2:** pinned 108 s at (151, −36, 1017), the foot of the Lantern Hollow cliff. The notch is at y −16 and the ring at (189, −38, 1124). The tail piles onto the head: 75 "self" cuts of 8 fish every 1.4 s.
5. **The whale's hard body cuts tails.** Tide Run has `whale: 1` (DIVES l.68), so `hardDist()` (l.643) tests the whale capsule. `whalesFree()` (l.170) puts it on the free whale `WHL[0]` whenever that whale is on, carrying a ring or not.
   - `runWhaleRing()` (l.791) puts the gold ring 5.5 m above the body centre with radius 3.4. The lower rim (+2.1 m) is inside the 2.3 m capsule.
   - The ring's axis is the whale's heading, so the approach runs along the 14 m back.
   - **Evidence:** 23 whale-body cuts, 187 fish, in 8 of 14 runs. The autopilot often hits 3–4 times in 2 s (Anomalies → whale body cut / cut cluster).
6. **The starter line runs through a road ring.** `game/ls.js`, `starterRun()` (l.720) lays 18 fish straight into a gold ring about 140 m ahead without checking the road's own white ring at s = 100 (`road.js` spots).
   - In every first run, the 18–24 fish are cashed in the white ring, and the starter gold ring gets 6–9 fish.
7. **The HUD arrow points back down the road.** `runTarget()` → `nextRing()` (l.1199) scores rings by d·(1.6 − 0.6f), with no ahead filter. `runTarget` accepts anything within 400 m.
   - Road rings are far apart: s 100 → 665, 1433 → 2082, 3192 → 4210. Build beats have no ring.
   - So with a tail of 10 or more, the arrow points 60–334 m back for 11–53 s per run (Anomalies → arrow points back).
8. **Long ring gaps.** `road.js` spots:
   - Zone 3 has no ring for 1018 m (s 3192 → 4210, the rest/kelp ring to the islands exit).
   - Retries have no starter line, so the only ring before s = 665 is at s = 100. Greedy's first cash-in on retries comes at 77–85 s.
9. **Minor: graze bookkeeping IDs overlap.** `ls.js` `hardDist()` gives spikes `6000 + (0..65535)`, which overlaps `9000 + HAZ.id`. A spike and an urchin bed can share a graze id in `GZ`. The harness re-measures causes for this reason.

### Not seen
- No hint spam. Run 1 does go 60–170 s without a hint after minute 1, in every bot (hint silence).
- No gift card during a hazard. Cards open only on rest beats, a few seconds in.
- No hazard contact with a tell under 2 s.
- No unexplained light jump. All the jumps are gold cash-ins, up to +50 s by the `LIGHT` table.
- No swimmer inside rock for 0.3 s or longer.
- Capacity: fish ≤ 255/800, rings ≤ 6/39, jellies ≤ 36/40.
- No Dusk Front spawn or sandfall: no run lived long enough in zone 3 peaks (auto reaches zone 3 but dies there; `deep` is stuck in zone 2 by bug 3).

### Cave spikes
Most cut clusters are stalactites and stalagmites in cave ramps and chambers (s ≈ 1100–1250, 2550–2600, 2930–3000). The autopilot loses 17 fish at the same spot, s = 1246, on the Lantern Hollow exit ramp, 12 m below the racing line, in every run that gets there (auto 1, auto 3, deep). The steady and greedy bots fly caves poorly (no path planning, a median 10 m above the racing line at their spike hits), so their spike counts are pessimistic. Worth a look with real eyes on the GPU.

### `?speed`
`frame()` substeps at 1/60 s, so the physics doesn't depend on `?speed`. But these run on wall time:
- the `hint()` 6 s rate limit (`performance.now`)
- the gift auto-pick (`setInterval`, 10 s)
- the card Space guard (0.8 s)
- `goTick`'s 5 s cap
- `setTimeout` pops

At `?speed=8`, the hint limit is 48 s of game time and the gift card times out after about 1.3 s of game time. `smoke.cjs` (speed 8) therefore under-counts hints. This suite uses a virtual clock at speed 1 instead.

### What the fake world can't tell us
- **No visuals.** There's no readability, tell salience, camera occlusion, fog, darkness or dusk tint. Bots "see" exact positions, while players see a screen.
- **Terrain.** It's W2's `ROAD.height` mirror plus a JS port of the renderer's `sdG3` (prims smin'd, the road's caves carved, the surface noise band approximated). The real collision is the GPU's 2 m `SDG` grid, so contact distances can differ by about 1 m.
- **No `CAVE_HT` or mesa (k = 7) collision.** `primDist` has no mesa term.
- **Streaming and frame rate.** Chunk streaming, `A.perf()` backlog and frame-time spikes aren't simulated: `want/chunks` are always 0 and the intro holds about 0.3 s.
- **No audio.** The music sequencer is off for determinism, so audio cues aren't part of play.
- **The bots aren't players.** The steady bot's 0.4 s delay and noise are a guess, and it has no cave path planning. The bot picks gifts at random. Real players also explore, hover, dash and use WASD.
