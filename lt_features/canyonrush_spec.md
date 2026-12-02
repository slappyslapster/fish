# Canyon Rush: a tunnel-runner mode (spec)

Owner's request (2026-12-02): "an additional tunnel runner style game mode with an ever increasing long winding canyon that sometimes opens up into a cave etc, just forward and obstacles."

Build this after the Tide Run bot-fix round is merged. It reuses the Tide Run modules; read `lt_features/tiderun_contract.md` first.

## What the player does
- You always swim forward down one endless, winding canyon. You steer left/right and up/down to dodge obstacles. There are no cash-in loops, gifts or objectives: one rule set, readable in 5 seconds.
- **Speed rises with distance.** `v = base + 0.012·metres`, capped at 30 m/s; the tail does not change speed in this mode. Hover/Dash/Shell stay as the swimmer's ability (hover = brake for a tight gap).
- **The shoal is your shield.** Fish strings sit on the racing line. Hitting an obstacle scatters your whole tail (re-catchable for a moment, as now). **Hitting an obstacle with an empty tail ends the run.** Canyon walls stay soft (they push you, they don't cut), so the walls guide and the obstacles threaten.
- **Score = distance**, plus +50 per ring flown through (rings are bonus gates on the harder line, not cash-ins) and +1 per fish caught. Best distance is saved; the Retry overlay shows "N m short of your best".
- **You can't turn back.** Heading is softly clamped to ±70° of the canyon direction, and a current carries you forward at a minimum of 60% of your speed. No Dusk Front.
- **Non-combat**, like the rest of the game: nothing to attack.

## The course (extends `ROAD` with a rush profile)
- `ROAD.reset(seed, { rush: 1 })`: every beat is canyon, in a repeating sawtooth measured in seconds at the current speed:
  1. **Run** (12–18 s): winding canyon, obstacle sets.
  2. **Squeeze** (6–10 s): the canyon narrows; a slalom or a gate line.
  3. **Opening** (5–8 s): the canyon opens into a wide basin or a **cave hall** (roofed chamber with pillars and a skylight). Fish-rich, obstacle-free: the breather.
  - Every third cycle the opening is a **cave**: the canyon dives under a reef plateau through a wide tunnel (ramps ≤ 20°, since the player can't brake much) and comes out again.
- **Difficulty ramps with distance, not zones:** `tier = floor(metres / 600)`. Per tier: the canyon floor width shrinks from 60 m to a floor of `2·Rt(v) + 10`, the meander tightens down to a bend radius ≥ `Rt(v) + 8`, and obstacle spacing shortens down to a floor of 1.2 s of travel.
- **Envelope rule (hard):** at every point the geometry is sized for the speed the player has THERE (`v(s)` from the formula above, Sailfin turn factor included), using the same turning-envelope maths as the Tide Road. Every obstacle set has a clear line at least `2·swimmer width + 3 m` wide that a swimmer can follow at that speed with no hover.
- **Obstacles** (all static prims or existing hazards, placed when a cell first builds; prims are baked into terrain and can't move):
  - pillars, spires and arches (fly through the arch; gold ring in its eye);
  - low bars and high bars (`prim` kind 3) to duck under or climb over;
  - gate lines: a row of pillars with one or two gaps;
  - jelly curtains with a gap (reuse the jelly bloom, no drift at tier 0–1);
  - urchin floors (stay high) from tier 2; sandfalls from tier 4; geysers never (they throw you off the line).
- **Tells:** every obstacle set is visible ≥ 2.5 s ahead at the local speed. Straight sightlines before squeezes; no obstacle within 1.5 s after a blind bend. The safe gap is marked by a fish string through it.
- Prims ≤ 256 in the window, cave segments ≤ 96.

## Rules and UI (in `ls.js`, as a mode flag)
- New `DIVES` entry `{ n: 'Canyon Rush', free: 1, run: 1, rush: 1, … }`. `D.rush` switches:
  - no light meter (the `#sun` widget shows speed tier instead), no gifts, no objectives chip, no Last light, no Dusk Front, no whale ring;
  - speed from distance; forward clamp; shield rule; scoring above;
  - the starter line (first run) becomes "follow the fish through the gap";
  - idle assist follows the racing line (`ROAD.cen`) and takes gaps;
  - the Retry overlay is reused (gameplay stays on; Space restarts at the canyon mouth; same seed per day: "today's canyon"), with distance, best, and one honest near-miss line;
  - `beacon('run_end', bucket)` with a `rush` marker.
- Hints, at most one per 6 s: "Steer through the gaps. Your shoal is your shield." → after the first hit: "Shield gone! Catch fish to rebuild it." → first squeeze: "Hover to brake for tight gaps."
- Menu: a **RUSH** button beside FREE SWIM and DIVES (three in the row on wide layouts; under them on narrow ones), showing best distance. The 10 iframe sizes must still fit with no text under 12 px.
- Sand Dollars: `floor(metres / 100)` per run, plus the existing dailies where they apply. Best runs go in a new `META.hs[5]` table with cloud merge.
- Free Swim, the three dives and Tide Run are unchanged.

## Verification
- `road_check` and `cave_env --road` get a `--rush` mode: the envelope at local speed for tiers 0–10, clear-line existence for every obstacle set (fly a swimmer model at local speed with no hover through the marked gap), tells ≥ 2.5 s, no obstacle within 1.5 s after a blind bend.
- `bots.cjs` gets rush bots: `line` (follows the racing line), `steady` (0.35 s reaction, noise) and `idle`. Targets: idle ≥ 60 s, steady 2–4 min, line effectively unbounded until tier ≥ 8. Anomalies: an unavoidable hit, a death within 20 s, more than 2 hits within 3 s.
- Shader compile check under SwiftShader; `static_checks`; Tide Run bots unchanged before/after.

## Session target
Runs of 1–4 minutes with instant retry: the "one more try" mode, complementing Tide Run's longer runs.

## Revisions after the design review (these override the text above)
- **Display name: "Riptide"** (in the game's voice; the code flag stays `rush`). The fail line is "The current let you go". Hints say "Your shoal guards you", not "shield". Riptide is a secondary menu button; PLAY (Tide Run) stays primary.
- **Speed:** `0.004 m/s per metre`, with a per-swimmer cap of `base + 12` (Manta 27, Shellback 25, Sailfin 29 m/s). Speed rises in +1 m/s gear steps at each Opening, with a whoosh. In this mode the Sailfin's Dash adds +4 m/s instead of ×1.8.
- **Shoal guard, graded:** a hit sheds half the tail (at least 5 fish); a hit with an empty tail ends the run. 1.5 s of grace after any hit. Shed fish drift forward with the current so they can really be caught again.
- **Beats:** Openings last 8–10 s. A cave is its own beat after an Opening (never instead of one).
- **Readability:**
  - One dodge axis per obstacle set (left/right or up/down, never both).
  - Bars get glowing edge strips on the danger side.
  - The safe gap is marked by a cyan fish string.
  - Banned combinations:
    - a low bar over an urchin floor
    - a curtain gap out of line with the next gate by more than the turning envelope
    - sandfalls in a Squeeze
    - any set within 1.5 s after a bend
- **Forward-only as a visible current:** current streaks always flow down-canyon. Past 50° off the canyon direction the current eases you back, like the existing world-edge current. No hard stop.
- **Start:** no obstacles for 6 s; the starter fish line threads one wide pillar gap; no run can end before 30 s (`RUSH.openT`; raised from 15 s after a bot novice died at 0:17 on one hit).
- **Best-distance buoy:** a softly glowing marker in today's canyon at your best distance.
- **Bot anomalies added:** two-axis sets, a set within 1.5 s of a bend, a death in the first 15 s, more than 40 s between Openings.
