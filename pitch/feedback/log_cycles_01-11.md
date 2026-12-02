# Review log, cycles 1–11 (reconstructed)

Each reviewer was a fresh agent with only the persona and the current pitch. All 11 verdicts so far: **NOT YET**. Below: the reviewer's main points, then what changed in the next version.

## Cycle 1 — pitch "Stillstrike"
**Feedback:** the hook is SUPERHOT's ("time moves when you move") and the white void + red glass look is SUPERHOT's identity; D–SSS ranks and repeat penalties are Devil May Cry; 1-of-3 upgrades is generic roguelite; Shatter QTE is bolted on. Standing still is free, so no tension. Binary time kills rhythm. Directional inputs ambiguous; touch chords will misfire. Scope too big. Liked: Phantom, the Conductor, using enemies as tools.
**Changed (→ Inkbeat):** ink-on-paper look; world speed follows input tempo continuously; music BPM follows world speed; ink dries while slow; true vs clean parry; Sketch (plan moves in stopped time); time-bending enemy roster (8); steal enemy rules instead of upgrade cards; painting as end-of-run artifact; daily rule-breaking modifiers. Cut weapons and letter ranks.

## Cycle 2
**Feedback:** Sketch is Transistor's Turn(); Sketch controls break the no-chord rule and trigger by accident; "tempo" undefined (mashing beats it); music can't scale linearly; painting will be mud; muted players get no feedback; one-file offline can't host a gallery.
**User instruction (between cycles):** no movement buttons; left/right movement is too much micromanagement.
**Changed:** fighter moves itself; four action verbs (STRIKE, LIFT, HURL, GUARD); tempo counts committed actions only; music in tiers; visual beat feedback; Sketch as separate mode with undo; painting rules (colour per enemy, stroke per verb); first-30-seconds onboarding.

## Cycle 3
**Feedback:** lead with commitment, not motion; Sketch still Transistor; basic STRIKE chain contradicts the repeat penalty; HURL has no aim; Watcher's stolen rule contradicts no-movement; feedback delay from bar-line snapping; painting will bury tells; scope.
**Changed:** hook = "time moves when you mean it"; Sketch → composed musical Phrase with limited preview; chain steps are distinct notes; HURL hold-to-aim; music snaps to beats; painting faint during play; prototype-first build plan.

## Cycle 4
**Feedback:** does the fighter run at world speed?; slow is safe; "commitment" really means "success"; variety rule gameable; tempo meter undefined; auto-target switching mid-chain; too many systems; only 3 of 8 stolen rules defined; make the painting social.
**Changed:** fighter always real time; Nerve meter with risk-weighted gains and drain; dry page edge as anti-turtling; target lock during chains; all 8 stolen rules defined; daily gallery of strangers' paintings with tap-to-replay; prototype gate (median world speed).

## Cycle 5
**Feedback:** Nerve maths can't hold full speed (off ~5×); "Daring" contradicts true parry; variety window can't pay with 4 verbs; air game earns nothing; Phrase is still Transistor; make the music literally your inputs; painting as a handscroll; determinism across browsers.
**Changed:** proportional drain (12%/s) and rescaled gains; Snap comeback; 3-verb variety window; air hits count; Phrase made live (no planning screen); recorded quantized song; handscroll panels; fixed-point determinism + checksum tests.

## Cycle 6
**Feedback:** crawl is still the safest place (three patches for one hole); rhythm vs reactive clocks don't line up; scroll needs composition (daily underdrawing); song needs identity; mobile audio latency; too many systems (cut the Ink bar); gates test the derivative part first.
**Changed:** damage scales with world speed (one structural fix; dry edge removed); enemies on the beat grid with discrete tiers; daily underdrawing; song mapping by enemy/verb/Nerve; latency calibration; Ink bar cut (Phrase from a 4-verb combo or Snap); "three things a first run teaches"; Gate 1 includes the artifact.

## Cycle 7
**Feedback:** the painting is a scoreboard in a costume (players don't control where/how they paint); make the underdrawing the arena; HURL as brush; stolen rules change the ink; latency calibration from parries is biased; Nerve thresholds undefined; Metronome rule removes input; song may be mush; handscroll direction; gallery curation; scope; rename.
**Changed (→ Many Hands):** drawing lines are arena geometry; HURL drags ink; each stolen rule has a brush style; tier thresholds; Metronome rule changed; polyphony cap and blind test; right-to-left scroll; curated gallery; launch with fewer enemies.

## Cycle 8
**Feedback:** the pincer doesn't pinch (both enemies push you faster); Line bonus is luck (no line control); Gate 2 at risk; tapping strokes on a phone; calibration mixes lag with skill; scope; suggested "take the brush" (fork any stroke) and a communal daily painting.
**Changed:** Phantom flipped (visible only when slow); LIFT-hold line choice and HURL aim at any line; Gate 2 needs brushes; tap snapping and long-press scrub; skill-free calibration; song deferred until Gate 1; take the brush; communal painting.

## Cycle 9
**Feedback:** ink is cosmetic during play (make strokes terrain); tempo flicker (hysteresis); tap-vs-hold delays timing; drone too safe; default throw makes scrolls alike; communal painting will be mud; fork goal undefined; cold start; too many numbers; week one too big.
**Changed:** strokes become terrain; hysteresis; LIFT fires on press, HURL grabs on press; Snap cooldown; throw follows current line; communal painting curated; one-line fork goal; seeded gallery; first panel ends with a tappable stroke in 60–90 s; week one fakes rewatch with snapshots.

## Cycle 10
**Feedback:** replays break on patches (version the sim, bake images); communal painting still mud at scale; client-only replays invite faked runs; terrain readability (too many geometry types); state that seeds fix waves; line cycling too slow at speed; cut order if Gate 2 says so.
**Changed:** versioned sims + baked scroll images; communal painting capped (~40 strokes); server re-simulation and plausibility checks; only three geometry stroke types; "same drawing, same waves" section; one line per beat; cut order stated.

## Cycle 11
**Feedback:** slow tiers break the timing rules (bar-line waits up to ~25 s, Snap decays before landing, LIFT steps and Phrase bars too long); do walls block you and bullets?; show forked player's stolen rules; rewatch ranking snowballs; count the systems. Closest yet: "a game I'd want to play and recommend".
**Changed (v12, before the creep trim):** one timing rule (anything the player waits on runs at half-time beat or faster; tier changes land within ~1 s); walls block enemies and bullets, never trap you, max six per panel; stolen rules shown on fork entry; ranking by rewatches per impression; one-liner leads with the scroll.
