# Lumen Tide

A WebGPU underwater arcade game (manta / Shellback / Sailfin swimmers) shipped as one self-contained HTML file for CrazyGames.

## Working rules carried over from the previous sessions
- Only the **Endless** build is developed now: `src/stream.src.html` + `game/ls.js` (+ `game/ui.js`, `game/meta.js`) → `dist/stream.html` → copy to `dist/lumentide_endless.html` (the published build).
- Don't run game-critic agents unless asked.

## Build
```
cd build && npm install          # terser + esbuild
node build/build_ls.mjs          # → dist/stream.html (minified)
node build/build_ls.mjs --dev    # unminified
node build/build_ls.mjs --test   # → dist/stream_test.html: debug + autopilot + mock save + Alt-key shortcuts (build/test_hooks.js)
cp dist/stream.html dist/lumentide_endless.html
```
`build_ls.mjs` inlines `game/ui.js` at `/*UI*/` (with the two woff2 fonts as base64), `game/meta.js` at `/*META*/`, minifies the WGSL strings, and wraps everything in one HTML page.

## Layout
- `src/stream.src.html` – the renderer (WebGPU terrain streaming, SDF caves, water, swimmer meshes `vsMa`/`fsMa`, uniform block `U`, 192 floats).
- `game/ls.js` – game layer: dives, terrain features, caves (`diveCaves`, planned against the measured seabed `CAVE_HT`), rings, fish, HUD, input, CrazyGames SDK, menu camera.
- `game/meta.js` – swimmers, skins, Sand Dollars, dailies, achievements, best-dives table, the menu carousel/shop and its 3D preview (`menuPreview`).
- `game/ui.js` – all UI markup, icons and the themed stylesheet.
- `game/*.pre_*.js`, `src/*.pre_*.html` – backups from before big changes.
- `tools/` – headless capture/probe scripts (Playwright + SwiftShader). They contain absolute paths (`/home/claude`, `/opt/npm-tools`, `/usr/bin/google-chrome`) from the old environment; adjust before use.
- `dist/` – built pages. `out/` – CrazyGames covers and preview videos. `covers/`, `renders/` – art.
- `lt_features/` – feature proposals and UX/UI critic rounds. `pitch/` – the fighting-game prompt and its critic loop. `gamecritic/` – older critic briefs.

## Current work
- Playtime/retention push for CrazyGames Basic Launch (2026-12-02): the plan, numbers and how to verify are in `lt_features/retention_handoff.md`.
- **Tide Run** (PLAY; `DIVES[4]`, `free: 1, run: 1`) is the run-based mode meant to lift sessions toward 10 minutes. Plan: `lt_features/tiderun_plan.md`. The binding interface between modules is `lt_features/tiderun_contract.md`.
  - **Modules:** `game/road.js` (`ROAD`: seeded Tide Road, beats, envelope-sized caves, spots), `game/hazards.js` (`HAZ`: seven non-combat hazards), `game/runmeta.js` (`RUNMETA`: gifts, objectives, shrine).
  - **Build:** `build_ls.mjs` inlines the modules at `/*ROAD*/`, `/*HAZ*/` and `/*RUNMETA*/`. A missing module becomes `var X = null`, and `ls.js` must work with any of them null.
  - **Light and state:** light constants live in the `LIGHT` table in `ls.js`. `RUN` and `MOD` are the shared state.
  - **CrazyGames gameplay events:** they stay on in `gift` and `runover`; only the menu or pause stops them.
  - **Hard limits:**
    - Prims are baked into terrain chunks: never mutate `PRM` for a built cell, and keep at most 256 prims.
    - The terrain SDF only covers y −64…0.
    - Cave chambers must pass the U-turn clearance test (`tools/tiderun/verify/chamber_probe.mjs`).
    - Hazard tells need at least 2 s and 50 m of warning.
  - **Checks:**
    - `node tools/tiderun/haz_check.mjs`, `meta_check.mjs`, `road_check.mjs`
    - `node tools/tiderun/verify/static_checks.mjs`, `light_sim.mjs --fromcode`, `cave_env.mjs --road`
    - `node tools/tiderun/smoke.cjs` (the real game script with a fake renderer)
  - **Shader compile check:** load `dist/stream.html` to the menu in headless Chrome with SwiftShader (`--enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader --use-angle=swiftshader --disable-vulkan-surface --ignore-gpu-blocklist`, about 110 s). Dive or world generation hangs under SwiftShader, so real play needs a GPU.
  - **Bot playtests:** `node tools/tiderun/bots.cjs` (Tide Run) and `node tools/tiderun/bots_rush.cjs` (Riptide) play full runs on the real game script with a fake renderer and a JS mirror of the terrain. Reports: `tools/tiderun/bot_report.md`, `bot_rush_report.md`. The pass condition for Riptide is that the `line` bot takes 0 hits.
- **Riptide** (menu button RIPTIDE; `DIVES[5]`, `free: 1, run: 1, rush: 1`; code flag `rush`) is the tunnel-runner mode. Spec with revisions: `lt_features/canyonrush_spec.md`.
  - **Rules** (`RUSH`, `rushV`, `rushHit`, `rushTick` in `ls.js`): speed rises with distance in +1 m/s gears at Openings, capped at base + 12; a current keeps you heading down-canyon; 12 fish guard you (a hit sheds the shoal, a hit unguarded ends the run, the guard re-forms after 15 s); no run ends in the first 30 s.
  - **Course:** the rush profile in `road.js` (`ROAD.reset(seed, { rush: 1 })`, `rushSets`, `clearLine`). Check with `node tools/tiderun/road_check.mjs --rush` and `tools/tiderun/verify/rush_fly.mjs`.
  - **Hazards:** only jelly curtains with a gap, urchin floors (tier 2+) and sandfalls (tier 4+). No generic jelly fields and no procedural cave spikes in rush.
  - It has no light meter, gifts, objectives or Dusk Front.
  - **Owner's rule for verifiers:** a verifier that wants a feature cut has to negotiate with the other verifier, presenting at least 3 alternatives plus "cut".

## Things to know
- Swimmer uniforms: UF[123] scale (0 hides), UF[186] type, UF[187] skin (3 = Boiling Ink), UF[188..191] shell glow / flash / ink Hz / rim light (UF[191] > 1.5 = menu hero, drawn in front of the terrain).
- `A.hS(x, z, 1)` is the real top surface; `A.hS(x, z, 0)` (= `gy`) is the lowest floor, which over a cave is the cave floor.
- If a dive's terrain changes, re-measure `CAVE_HT` (sample `A.hS(x,z,1)` on a 61×61 grid, 16 m spacing from -480, with `?debug&nocave`), or the caves can break through the seabed.
- Debug keys in play (only with `?debug`; the handler is gated since 2026-11-26): Ctrl+Shift+C into a cave, Ctrl+Shift+G to a secret chamber, Ctrl+Shift+H hide HUD, Ctrl+Shift+U to the nearest locked grotto (in front of its door/veil), Ctrl+Shift+Y every key fish into the tail.
- Locked mesa grottos: `findMouth` seats each door/veil where the rock closes round the tunnel (the mesa wall is noise-warped, so the nominal `pts[1]`/`pts[4]` are not the entrances); the lock is the door's plane across the opening (`gt.mouths`). Veils are opaque and write depth. `tools/cg_promo/bypass.mjs` tries 33 sneak-in paths per door.
- CrazyGames QA pass (2026-11-25, backups `*.pre_qa.*`): `startDive` goes straight to `play` (no briefing card, one click from the menu; goal/tips are `hint`s); spawn heading comes from `openHeading`; idle swimmers lift over rising terrain; the game pauses on blur/hidden and on Esc-released pointer lock (not on a lock lost within 1.5 s); no-WebGPU calls `__GAME.nogpu()` (friendly screen); `TOUCH` follows the SDK device type via `setTouch`; Endless shows distance (`#dst`).
- Secrets per dive = `DIVES[i].locks`: lock-0 entries are open chambers off the cave galleries (`CAVE_PLAN` `s`), the rest become mesa grottos via `caveIn` (own seed) with lock 2 = sealed door + gold key fish (two spawn), 1 = hidden veil + cyan key, 3 = jelly-guarded, open, no key. Now: Kelp Plains `[0,0,2]`, Wreck Canyons `[0,0,2,1]`, Night of the Isles `[0,0,2,1,3]` (backup before this: `game/ls.pre_grottos.js`). `tools/cg_promo/keys.mjs` play-tests every lock.
- The idle lift (`G.lift`) only acts hands-off (no input for 3 s, level aim) and never within 35 m of a grotto mouth or sinkhole; it must never fight player input.
- Terrain chunk budget: the renderer has `NSL` = 160 chunk slots. A quality whose `want` exceeds that (the old High at `lod: 1` wanted ~240) leaves seabed patches and cave walls unbuilt for good; check `A.perf()` / `window.__perf` (`want` vs `chunks`, `pend`) after any LOD or detail change. Dive starts hold in `intro` (loading screen, chase camera at the spawn) until `goTick` sees no backlog (`tools/cg_promo/startlag.mjs`, `cave.mjs` measure it).
- CrazyGames covers/videos: `out/crazygames_submission/` (plus `_source_layers`). Scripts in `tools/cg_promo/` (Mac, real Chrome via Playwright): `scan.mjs` (find scenic spots), `shots.mjs`/`fgpair.mjs` + `layer2.py` (composited covers, 2x then downsampled), `compose.mjs` (title in the logo font, clear of the top-left label zone), `recv.mjs` + `video.sh` (frame-stepped preview video opening on a gold-ring cash-in), `flow.mjs`/`sizes.mjs`/`idle.mjs` (player-flow, 10 iframe sizes, idle-start checks).
