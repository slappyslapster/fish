# Concept draft v4 — working title "Fathomwake" (alternate: "Deepstaff")

## Constraints
Mobile-first browser game (touch: joystick + look-drag + 2 buttons; also keyboard/mouse); 5 levels of about 4–5 minutes of play each, with clear win/lose states, a menu, synthesized SFX and ethereal music. Same underwater visual style and creatures as the existing world. **Levels are purpose-built new maps.** First-person swimming camera. Fully playable with sound muted.

## One-sentence pitch
Hear the whale's melody, choose where it sits in the water, and swim it across the dark so your song becomes the road.

## Core loop: the answer is the crossing
- Each level is a chain of **dark gulfs** between lit **shelves** (kelp terraces, an arch, a wreck, a floating isle). The humpback's route runs across every gulf toward the level's **silent place**.
- Over a gulf, the water column is a staff of **five depth bands**. Each has its own colour, symbol and line style: ◆ thick violet (lowest), ● blue, ▲ teal, ■ gold, ✦ white (highest). Symbols have a minimum on-screen size of about 28 px on phones.
- **1. Call** (at the gulf's edge): the whale sings a phrase of 3–6 notes. The phrase's **shape** appears as a glyph contour and is heard.
- **2. Placement** (untimed): drag to choose the **starting band**. A **preview** shows exactly which band each note will occupy, and highlights collisions with jelly bands (including their drift paths during the phrase, shown as ghost trails) and with height gates. Release to commit.
- **3. Response = the crossing.** Forward motion locks to the whale's tempo, and you swim across the gulf beside it (camera tilt level). On each beat (pulse rings ahead) you must be in that note's **absolute band**, as committed in the preview. Input is a relative vertical drag that snaps one band per fixed thumb distance (W/S or mouse on desktop).
  - **Correct note:** current forms beneath you. It carries you, refills light, and stays in the world.
  - **Wrong or missed note, jelly band or gate:** a **gap**. You pass through dark water at the same tempo, losing light, and jellies may sting.
- The **HUD side-strip** shows the committed target notes against your trace in real time.
- A gulf holds **2–3 phrases** in sequence, so one gulf crossing is 2–3 calls and responses back to back.
- **Re-sing:** at any shelf you may ask the whale to sing a gulf again (costs 20 s of tide). It circles back, and a better answer overwrites gaps with current.

## What makes placement matter
- **Gloom jellies** hold bands (later drifting along previewed paths).
- **Height gates** (arch spans, rib gaps of the wreck, kelp-canopy openings, gaps between floating stones) sit at band heights.
- Each call is a fitting decision: transpose the fixed melodic shape into the free corridor. In later levels every placement clips something, so you choose which note to sacrifice.
- Cross-currents (later levels) act only between notes and visibly shift the whole band set.

## Win / lose
- **Win:** reach the silent place and sing its final phrase there. It wakes only if the **last gulf before it is gap-free** (re-sing is allowed).
- **Lose:** light reaches zero (too many gaps or stings), or the tide (6:30) runs out.
- **Stars:** fewest gaps, light remaining, time.

## Pacing (per level)
About 8–10 phrases at 20–30 s each (call, placement, response) gives 3–4.5 minutes, plus 1–1.5 minutes of free swimming between shelves, for about 4–5.5 minutes in total.

| Level | Gulfs × phrases | Phrase length / tempo | New element |
|---|---|---|---|
| 1 Kelp Cathedral | 3 × 3 = 9 | 3–4 notes, slow | bands, placement, contour; no hazards (tutorial) |
| 2 The Rift | 4 × 2 = 8 | 4 notes | static jelly bands; final gulf under the great arch (gate) |
| 3 Wreck of the Lumen | 3 × 3 = 9 | 4–5 notes, faster | rib gates; cross-currents between notes |
| 4 Sky Isles | 4 × 2 = 8 | 5 notes | gates between floating stones; echo phrases (call heard once, re-sing disabled for those) |
| 5 Fathomwake | 3 × 3 + finale = 10 | medley of earlier phrases, 5–6 notes | drifting jellies; the finale wakes the whale |

## Controls summary
- **Free swim on shelves:** joystick + look-drag (touch), WASD + mouse (desktop).
- **At a gulf's edge:** **Sing** starts the duet (or asks for a re-sing).
- **Placement:** vertical drag, then release.
- **Crossing:** vertical drag only, with auto-forward.
- **Boost:** free swim only.

## Reused from the prototype
Rendering style, creatures, the whale model, light meter, tide timer, menus, audio engine. New: purpose-built maps, staff bands, phrase/tempo system, placement preview, absolute-band grading, persistent current ribbons, gates and jelly bands, HUD trace strip, re-sing.

## Claimed originality
Musical transposition as a spatial fitting puzzle: you shift a melody you just heard up or down so that the path it makes, swum with your own body in 3D water beside a singing whale, threads hazards and geometry. The performance persists as the route.

## Build rules folded in after the PASS review
1. A level's last gulf never contains forced-sacrifice phrases or echo phrases.
2. Phrase duration is capped at about 24 s (two beats per note at about 70 BPM, plus a one-bar lead-in). Each level's tide is its expected length plus about 2 minutes (7:00 for level 5).
3. Only the **final phrase of the last gulf** must be gap-free to wake the silent place.
4. Re-sing rides your existing current back to the gulf's starting edge and answers again in the same direction.
5. Echo phrases are shown once as well as heard once, so they work with sound off.
