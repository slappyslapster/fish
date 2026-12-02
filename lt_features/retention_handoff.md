# Handoff: Lumen Tide playtime and retention push (CrazyGames Basic Launch)

Written 2026-12-02. Goal from the owner: **raise average playtime toward 10 minutes**. Basic Launch numbers are below every target. Section 0 lists what has been implemented since (same day); sections 1–5 are the original plan.

## 0. Implemented (2026-12-02, branch `claude/intelligent-brahmagupta-h6w1x1`)

Backups from before this pass: `game/ls.pre_retention.js`, `game/meta.pre_retention.js`, `game/ui.pre_retention.js`.

| Plan item | What shipped | Where |
|---|---|---|
| 1. First cash-in | A new player's first dive (`PROG.fd` unset) gets `starterRun()`: 18 fish in a straight line from the spawn into a **gold** ring 100–160 m ahead. It tries the open heading and ±0.2/0.4/0.7 rad, and checks ring clearance and a clear path. The ring is flagged `starter`: it doesn't count toward ring totals or dive completion. The opening hint says "Follow the glowing fish into the gold ring ahead!". `PROG.fd` is set when the dive ends. The pearl thresholds are unchanged: 18 fish × gold = 342 points. | `ls.js` `starterRun`, `startDive`, `ringsDone`, `tutStart`, `finish` |
| 2. Steer without clicking | New desktop default, point to steer (`ST.mc = 0`): the swimmer turns toward the cursor, measured from the screen centre, with a 6% dead zone. Full turn is at 48% of the half-screen, scaled by Aim sensitivity, and Invert climb applies. The cursor only steers after the mouse has moved during the dive, so the cursor left on the PLAY button does nothing. It lets go after 4 s of a still mouse, and at once when the mouse leaves the page. The crosshair cursor is shown during play. Pointer lock is now an option: Settings → Controls → "Mouse steering: Capture the mouse (click)". No click is needed in the default mode, so there's no Chrome "press Esc" banner. The How-to text and hint follow the setting. | `ls.js` `CUR`, `curOn`, `curAx`, `curStyle`, `step`, `lockPointer`; `ui.js` `#smc`, `ctlHTML` |
| 3. Idle assist | After 2 s with no input (no keys, stick, drag, mouse aim or active cursor), `autopilot(12)` blends in. It eases to 55% strength over 1.5 s and steers toward the nearest free fish ahead, or the next ring once the tail is ≥12. It turns back from the edge. Any input zeroes `G.idle` and drops it the same frame. It's off in Endless and in `?auto`. | `ls.js` `step`, `autopilot(ringN)` |
| 4. No-WebGPU beacons | `beacon('boot')` on load and `beacon('nogpu', reason)` in `__GAME.nogpu`. They send only the browser and OS family, in the query format `tools/stats.php` / `stats_worker.js` accept. **Off until `STATS_URL` (top of `ls.js`) is set** to the hosted endpoint. Never sent with `?debug`. | `ls.js` `STATS_URL`, `beacon` |
| 5. No dead end | Pass: the end card's first button ("Next dive") starts by itself after 5 s, with a visible "in N" countdown. "Stay on this screen" cancels it, and the countdown holds while the tab is hidden. Fail: "Try again" is first and focused, and Space/Enter restarts. Every end card has an Endless button: "Keep swimming in Endless" after the first dive, "Endless: <today's sea>" after later dives. After dive 3 the auto-continue goes to Endless. | `ls.js` `card(…, auto)`, `finish` |
| 6. Faster rewards | Dives pay `floor(score/100) + 5×pearls` (was /250). There's a one-time +100 first-dive bonus. Skins cost 100 / 200 (were 150 / 250). Endless pays 5 per 500 m up to 150 a day (was 2 and 40), and the "500 m swum" pop shows the +SD. The end card and pause card show a bar toward the cheapest locked item ("◎ 62 / 100 to the Abyss Lantern skin", or "You can unlock … on the main menu"). | `meta.js` `metaFinish`, `nextGoal`, `goalHTML`, `SKIN_PRICE`, `ENDSD_*`, `FIRST_BONUS` |
| 7. Endless surfaced | See item 5. Its payouts now keep going for ~10 minutes of swimming a day. | |
| 8. Reason to return | Daily gift button above PLAY in the menu (pulsing gold, hidden once claimed). It pays 20/30/40/50/60/80/100 ◎ for streak days 1–7+, and the streak resets after a missed day. It's stored in `META.gift`, which merges across devices via the CrazyGames save (the later claim wins). End cards add "Tomorrow: a brand-new Endless sea, fresh daily tides and day N of your gift streak (+X ◎)". | `meta.js` `GIFT`, `gift*`, `tomorrowHTML`; `ui.js` `#mgift` |

Rough first-session economy now: a first dive of ~1,500 points with 1 pearl pays 15 + 5 + 100 bonus. Achievements add ~50 (first fish, first cash, gold, tail 10, pearl), the day-1 gift adds 20, and a daily tide may add 30. That's ≈ 190–220 ◎ after one dive, enough for the first skin (100) at once and the Shellback (300) during the second dive or ~5 minutes of Endless.

Not verified on real hardware yet. The cloud container only has SwiftShader WebGPU, which renders the scene black and runs very slowly. Run the Mac checks in section 4: `firstmin.mjs` (target: a cash-in by ~20 s hands-off), `aimdown.mjs` (adapt for point-to-steer), `flow.mjs`, `sizes.mjs` (the gift button and end-card countdown at the 10 sizes), `keys.mjs`/`bypass.mjs`, `startlag.mjs`. Then rebuild the upload zip.

---


Read `CLAUDE.md` first. It covers the build, the layout, the debug keys and the rule that only the Endless build (`src/stream.src.html` + `game/ls.js` + `game/ui.js` + `game/meta.js`) is developed. Don't run game-critic agents unless asked.

---

## 1. Where the game stands

CrazyGames developer portal, game ID 185972, category Arcade.
- Basic Launch started 26.11.2026 and expires 17.12.2026 at the latest.
- It can end once it has 7 full days **and** 500 plays. It already has 560 plays, so it may close around 3–4 Dec.
- Scoring uses the last 7 days of the window. Ask CrazyGames support whether Basic Launch can be **restarted** after a new version ships. The portal mentions games that "start or restart Basic Launch"; this is unconfirmed.

### Basic Launch score (26–30 Nov, 560 plays)

| Metric | Desktop | Desktop next step | Mobile/Tablet | Mobile next step |
|---|---|---|---|---|
| Average playtime | 2m09s (score 1) | score 2 at 3m30s | 1m35s (score 1) | score 2 at 3m09s |
| Retention D1 | 0.38% (score 2) | score 3 at 2.47% | 0.80% (score 2) | score 3 at 2.44% |
| Gameplay conversion (≥1 min) | 48.73% (score 1) | score 2 at 50% | 26.85% (score 1) | score 2 at 30% |
| CTR | 1.30% (score 4) | score 5 at 1.43% | 2.46% (score 4) | score 5 at 3.36% |
| **Total** | **8/20** | needs 14 to pass | **8/20** | needs 14 to be enabled on mobile |

### Performance tab (all devices)

Average playtime 1m52s. Returning users 0.39%. Rating 5.8 (12 votes). Average loading 1.7 s. Load crash rate 0.48%, gameplay crash rate 1.12%.

Gameplay funnel:

| Step | Players | Share |
|---|---|---|
| Game visited | 829 | 100% |
| Loading started | 558 | 67.3% |
| Playing started | 552 | 66.6% |
| **Play ≥ 1 min** | **292** | **35.2%** (only 53% of those who started playing) |
| Play ≥ 10 min | 17 | 2.05% |
| Play ≥ 30 min | 3 | 0.36% |

Engagement: 562 plays, 516 players, 45K impressions, CTR 1.9% (mid range). The thumbnails work; the game loses people.

Feedback tab: one useless entry. There is no player feedback to go on.

### How CrazyGames measures playtime (from their Data Dictionary)

- **Load** ends at the iframe's `onload` event.
- **Play** runs from load complete until the player leaves the page. It includes menus, pauses and idle time.
- Switching to another tab or window pauses the clock. Refreshing the page starts a new play.
- So `gameplayStart`/`gameplayStop` do **not** gate playtime, and the menu counts.
- Gameplay conversion = visits that reach ≥1 min of play ÷ visits.

---

## 2. What was measured locally (2026-12-02, real Chrome + WebGPU on a Mac)

### Load time is not the problem

`tools/cg_promo/ttp.mjs`:

| Setup | onload | Menu ready | PLAY → swimming |
|---|---|---|---|
| Desktop 1366×768 | 185 ms | 612 ms | 2.8 s |
| Desktop, CPU throttled ×4 | 312 ms | 762 ms | 2.8 s |
| 800×450 touch, CPU throttled ×4 | 308 ms | 668 ms | 2.7 s |

### The first minute is empty

`tools/cg_promo/firstmin.mjs`: a new player clicks PLAY and gives no input. Contact sheet: `lt_features/retention_evidence/first_minute_handsoff.png`.
- After 60 s: **score 0, tail 3, 0 cash-ins.** The nearest fish starts ~41 m away to the side, and no ring comes into view.
- The first pearl needs 800 points (Kelp Plains `T: [800, 2200, 4200]`).
- The opening hint says "Steer with the mouse (click first) or WASD". Steering needs a click for pointer lock first.
- A hands-off swimmer flies straight and reaches the edge of the play area by about 45 s; half the minimap goes dark.
- A short tail (3 fish) reads as a glowing blob under the manta, not a line of fish.

### The economy is very slow

- **Per dive:** a dive pays `floor(score/250) + 5×pearls` Sand Dollars (`game/meta.js` `metaFinish`). A typical first dive of ~1000 points with 1 pearl pays about **9 SD**.
- **Prices:** first skin 150 SD, second skin 250, Ink 400 (`SKIN_PRICE`, `INK_PRICE`). Shellback 300, Sailfin 500 (`SWIM`).
- **Endless:** earnings are capped at `ENDSD_CAP = 40` per day.
- **Dailies:** 30–60 SD each.
- **Result:** a new player can't unlock anything in their first session.

### Inferred, not yet measured

- Mobile conversion is 27%, against 49% on desktop. Part of that gap is probably devices without WebGPU, which get the `#nogpu` screen and leave.
- There is no telemetry to confirm it. `tools/stats.php` (PHP + SQLite) and `tools/stats_worker.js` (Cloudflare D1) are ready, but the owner hasn't given a hosted URL yet. `game/ls.js` doesn't send `boot`/`nogpu` events yet.

---

## 3. The plan, in priority order

Targets:
- first: desktop playtime ≥ 3m30s, conversion ≥ 50%, D1 ≥ 2.5% (enough for 14/20);
- then: playtime toward 10 minutes.

10 minutes is top-tier for Arcade; the portal chart's top-20% line sits around 11 minutes.

### Tier 1: the first minute (47% of starters leave here)

**1. First cash-in within ~20 s.**
- Change: on a new player's first dive (e.g. `PROG.tut` not set, or no `PROG.best`), seed a straight line of ~12 fish from the spawn into a **gold** ring ~150 m ahead on the spawn heading (`openHeading`).
- Effect: the first cash-in lands with full feedback and pearl progress visibly moves.
- Consider lowering the first pearl threshold for the first run only, or making the first ring pay enough that 800 is in reach in ~2 minutes.
- Code: `startDive` / `buildDive` / `goPlay` in `game/ls.js` (`startDive` ~l.582, `goPlay` ~l.600). Ring and fish placement live in the dive build.

**2. Steer without clicking.**
- Make absolute cursor steering the default on desktop: the swimmer turns toward the cursor, with no pointer lock.
- Keep pointer lock as a Settings option ("Mouse capture"), so the "(click first)" hint and Chrome's "press Esc to exit" banner go away.
- Mouse aim must stay smooth: an earlier fix removed aim lag then jerk, so re-test with `tools/cg_promo/aimdown.mjs`.
- Code: `lockPointer` ~l.682, the mouse handlers, `G.aimY`/`G.aimP`, and the hint text in `goPlay`/`ui.js`.

**3. Idle players stay in the action.**
- With no input for ~2 s, curve gently toward the nearest free fish, and never leave the playable radius (`WR`).
- An autopilot already exists for recordings (`?auto`, `?autoring=N`); reuse its targeting at low strength.
- Any input must override it instantly. Same rule as the idle lift `G.lift`: it must never fight the player.

**4. Measure players without WebGPU** (needs the owner's URL for `stats.php` or the Worker).
- Add fire-and-forget `boot` and `nogpu` beacons (`navigator.sendBeacon`), with the browser and OS family only.
- The schema is in `tools/stats.php` / `tools/stats_schema.sql`.
- This tells us whether a WebGL2 fallback is worth building. A fallback is a large job; not in this push.

### Tier 2: from ~2 minutes to 10

**5. No dead end at 6 minutes.** The 6-minute dive (`DIVE_T = 360`) ends on an end card (`finish()` ~l.617, `card()` ~l.698), the natural place to quit.
- After a pass: auto-continue "Next dive in 5…" with a cancel button.
- After a fail: "Try again" focused, one click, instant restart.
- After the first dive: offer "Keep swimming in Endless" as a second button.

**6. A reward every 60–90 s.**
- Rebalance so the **first skin unlocks during or right after the first dive**, and the Shellback within the first session (~10 min).
- Options: raise SD per run (e.g. `score/100`, or SD per cash-in shown as it happens), raise or remove `ENDSD_CAP` for the first days, and grant a one-time "first dive" bonus.
- Show the progress ("62 / 150 to Coral skin") on the end card and in the HUD.

**7. Endless as the long-session mode.** It has no timer and already pays every 500 m with "new longest swim" pops.
- Surface it after the first dive.
- Make sure its milestones keep paying in the first session (see the cap above).

### Tier 3: day-1 retention (0.78%)

**8. A reason to return tomorrow.**
- A daily reward chest with a streak counter, shown in the menu.
- "Tomorrow's sea" teaser on the end card (Endless already changes daily).
- Daily tides (objectives) already exist; tie the streak to them.
- Saves go through the CrazyGames SDK Data module (`game/meta.js`), so streaks survive across devices for logged-in players.

### Not in scope

- New modes or new swimmers.
- Ads (the SDK has no ads hooked up; that's a separate decision).
- Anything in `pitch/` or `gamecritic/`.

---

## 4. How to verify each change

- **Build:**
  ```
  cd build && npm install
  node build/build_ls.mjs
  cp dist/stream.html dist/lumentide_endless.html
  ```
  `--test` gives the debug/autopilot build.
- **Scripts:** the test scripts in `tools/cg_promo/` use Playwright with real Chrome and WebGPU, plus absolute Mac paths (`/Users/andrei/Documents/claudestuff/lumentide_project/...`).
  - On the Mac they were run from a scratch folder with Playwright installed, under **Node 20** (`/opt/homebrew/opt/node@20/bin/node`); Playwright refuses Node 18.
  - In a cloud container there is probably no WebGPU. Use SwiftShader/`--enable-unsafe-webgpu` if it works, or the `?compat` path. Otherwise limit cloud work to code changes plus a JS syntax check (`node --check`), and run the browser checks on the Mac.
- **Re-run after changes:**
  - `firstmin.mjs`: target a cash-in and score > 0 within 30 s, hands-off or with simple steering;
  - `ttp.mjs`: no load regression;
  - `flow.mjs`: one click to play, pause on blur, the no-WebGPU screen;
  - `sizes.mjs`: the 10 iframe sizes, no text under 12 px;
  - `aimdown.mjs`: smooth mouse aim;
  - `keys.mjs` and `bypass.mjs`: grottos still locked and working;
  - `startlag.mjs`: no terrain pop-in at the dive start.
- **Upload:** rebuild `out/crazygames_submission/upload/index.html` and `lumentide_html5.zip` from the new `dist/lumentide_endless.html`, then use "Submit new version" in the portal (the owner does the upload).

## 5. Files to know

- `game/ls.js`
  - dives `DIVES` ~l.48–54;
  - `DIVE_T`;
  - `PROG` ~l.37 (all dives unlocked);
  - `startDive` ~l.582, `goPlay` ~l.600, `goTick`;
  - `finish` ~l.617;
  - `lockPointer` ~l.682;
  - `menu` ~l.702;
  - PLAY/ENDLESS buttons ~l.715–717;
  - `nogpu` ~l.1121;
  - `cgTick` (SDK gameplay events) ~l.32.
- `game/meta.js`
  - `SWIM` prices;
  - `SKIN_PRICE`/`INK_PRICE`;
  - `ENDSD_CAP`;
  - `sdAdd`, `endSD`;
  - `metaFinish` (end-of-run SD);
  - dailies and achievements.
- `game/ui.js`: all markup and CSS (menu, HUD, cards, `#nogpu`).
- Backups: `game/ls.pre_*.js`. Make a new `ls.pre_retention.js` (and the same for `meta.js` / `ui.js`) before starting.
- Evidence: `lt_features/retention_evidence/first_minute_handsoff.png`.
- Metrics scripts: `tools/cg_promo/ttp.mjs` and `tools/cg_promo/firstmin.mjs`.
