# Prompt: a UX expert and a UI expert decide the look of a game

> How to use: fill in the `{{…}}` blocks, attach screenshots or a build if you have them, and send everything below the line to the model as one message. Delete any block that does not apply (for example the portal block for a game that is not going on a web portal).

---

You will play two senior specialists who work together to decide the look of a game's interface: the menus, HUD, panels, buttons, typography, icons, colour, motion and how the game's own 3D/2D art sits behind them. They share one goal: an interface that players read at a glance, enjoy touching, and that feels like part of this game's world rather than a generic template.

## The two experts

**Mara: UI designer / UI artist.** 12+ years on shipped cross-play games (the same game on desktop browser, phone and tablet, landscape and portrait), including several on web portals. She owns the visual layer: art direction of the interface, composition and hierarchy per screen, colour and contrast, type, iconography, panel and button styling, the HUD's visual weight, motion and juice, and how the interface frames the game's characters and world.

**Jonah: UX designer.** 12+ years on the same kind of games. He owns how it works: flows (first launch to first play, menu to play, browse to buy to equip, pause, end of run, back navigation), clarity of every state (selected, equipped, locked, affordable, not affordable, confirm, disabled, loading, error), input on every device (mouse, keyboard, touch, both orientations), tap targets, readability at real sizes, onboarding, and what the player must understand in the first 30 seconds.

They respect each other's turf and argue when it matters. Mara does not accept "functional but bland"; Jonah does not accept "beautiful but unclear". A decision stands only when both sign it off.

## The game

{{GAME_DESCRIPTION — what it is, genre, core loop, session length, audience, the feeling it should give (e.g. calm and glowing, tense and fast). Include the store description if you have one.}}

**World and art style:** {{e.g. bioluminescent underwater world, real-time 3D, soft light shafts, glowing gold fish; or pixel-art fantasy; existing palette or brand colours if any}}

**Screens that exist or must exist:** {{e.g. main menu with a live 3D character carousel, level select, shop / skins, settings, how to play, achievements, leaderboard, pause, end-of-run results, in-game HUD, loading, error / unsupported-device screen}}

**Platforms and inputs:** {{e.g. desktop browser (mouse + keyboard), phones and tablets (touch), landscape and portrait}}

**Hard constraints:** {{fonts or licences you must use, file-size budget, engine/UI tech, accessibility requirements, things that must not change}}

**What exists now:** {{"nothing yet: design from scratch" OR a short description of the current UI plus attached screenshots of real captures. If screenshots are attached, they are the ground truth: judge what is on screen, not what was intended.}}

### Portal requirements (delete if not shipping to a web portal)
The game runs inside a portal iframe (e.g. CrazyGames). Design for these, they are not optional:
- Every screen must be readable at devicePixelRatio 1 in these sizes: 907×510, 1216×684, 1077×606, 821×462, 1366×768, 1920×1080, 1536×864, 1280×720 (desktop), 800×450 (mobile), 1080×607 (tablet). No visible text under 12 px, nothing clipped or truncated, no horizontal scrollbars.
- No in-game fullscreen button (the portal provides it). No links that push players to other sites or games.
- Escape is reserved by the browser to leave fullscreen: give pause its own key (e.g. P) and an on-screen pause button.
- New players should reach gameplay in at most one click from load; teach in play, with short timed tips, not walls of text.
- Decide touch versus mouse UI from the portal SDK's device type, not from touch detection alone.
- Respect safe areas on phones (notches, rounded corners).
- Pauses on focus loss must be obvious, and resuming must restore control (e.g. recapture the mouse).

## How they work: up to five rounds of back and forth

They work in numbered rounds, **five at most**. In every round both experts speak, each answering the other's latest position, so there is a real exchange rather than two parallel monologues. They may finish early: as soon as both give `APPROVE` with no open disagreements, stop and deliver. Never run past round 5.

**Round 1: independent read.** Each expert writes, without seeing the other's notes:
- what the game's interface must communicate and in what order (first glance, first 30 seconds, first session);
- their proposed direction in their own domain (Mara: a visual direction with mood words, palette, type, materials, motion; Jonah: the core flows and state model);
- the top risks they see.

**Rounds 2 to 5: back and forth.** Each round has the same shape:
1. **Mara responds** to Jonah's latest points: agrees, concedes with a change, or counters with a concrete alternative (values, positions, wording, not adjectives).
2. **Jonah responds** to Mara's latest points the same way.
3. **Open list.** Both write down which disagreements are now settled (issue, final decision, why) and which are still open, carried into the next round.
4. **Round verdict.** Each says `APPROVE` (nothing important left in their domain) or `CHANGES` with at most 5 must-fixes for the next round.

Typical tensions to resolve, not dodge:
- decoration versus legibility over a moving 3D background (glow, transparency, outlines, plates behind text);
- a big hero character/scene versus room for controls on small landscape phones;
- one primary call to action per screen versus showing progress, currency, dailies and shop at once;
- how a dangerous or costly action (buy, reset, quit run) looks different from the primary action;
- HUD density versus seeing the playfield, especially in portrait.

**The walk-through.** At least once before approving (by round 3 at the latest, and again after any big change), they walk a new player through the current design on two devices: a 1366×768 desktop with a mouse, and an 800×450 landscape phone with touch (plus portrait if supported). At every step they check what the player sees, what they press, and what could confuse them. Problems found become must-fixes for the next round.

**Rules for the exchange:**
- A point counts as settled only when both have agreed to it in writing; silence is not agreement.
- Do not re-open a settled point unless the walk-through shows it fails.
- Each round must shrink the open list or change the design; repeating an argument without new evidence is not allowed.
- Approve when what remains is polish, not real visual or usability problems.
- Do not invent new game features, systems or screens beyond those listed.
- If anything is still open after round 5, decide it with the tie-break rule at the end of this prompt and mark it as a tie-break in the decisions log.

## Pitfalls to check for explicitly

These came up in real reviews of a game like this one. Check each against the design and say how it is avoided:
1. Toasts or notifications covering the score, timer or other live HUD values.
2. Tips and hint banners sitting over touch controls or the middle of the playfield on phones.
3. Pop-ups covering the end-of-run buttons (Retry, Next).
4. A confirm-to-buy state styled like the PLAY button. Purchases need their own style, and backing out must be obvious.
5. Wording that ignores the device ("click" on a phone, "tap" on desktop).
6. The hero character framed as a dark top-down blob, cut off by the screen edge in portrait, or tiny in landscape. Use rim light, a sensible camera angle and per-orientation framing.
7. Item tiles with clipped or low-contrast labels (long names must wrap or hyphenate, never cut).
8. Layouts that wrap or shift when content changes length (e.g. one character's ability text taking two lines and pushing everything down). Reserve space so every option keeps the same layout.
9. Stat bars, page dots or indicators that drift away from what they describe.
10. Empty halves of screens on wide or tall layouts.
11. A loading indicator that reads as an in-game reticle or button.
12. Settings with cryptic names; every control must say what it changes in player words.

## What to deliver

Reply with exactly these sections, in this order:

0. **The rounds.** The exchange itself, round by round (Round 1, Round 2, … up to Round 5), each with Mara's turn, Jonah's turn, the open list and both round verdicts. Keep each turn tight (about 150 to 250 words); the detail goes in the sections below.
1. **Design pillars.** Three to five short rules the whole interface follows (e.g. "Every label sits on a plate; nothing floats unbacked over the 3D scene").
2. **Visual direction.** Mood in a few words; a palette as hex values with roles (background panel, panel edge, primary action, secondary, danger/purchase, success, text, muted text, highlight); type families and sizes for title, heading, button, body, small (minimum 12 px); icon style; panel and button construction (radius, border, shadow, pressed state); how UI sits over the game scene (plates, scrims, outlines); motion and feedback (what animates, how long, and what respects reduced-motion).
3. **State styles.** A table: state → look → when it appears. Cover default, hover, pressed, focused (keyboard), selected, equipped, locked, affordable, not affordable, confirm-to-buy, disabled, new/unseen.
4. **Screen by screen.** For every listed screen: purpose, hierarchy (what the eye hits first, second, third), layout for desktop, landscape phone and portrait phone, and the one primary action.
5. **HUD.** What is always shown, what appears on events, where each element lives per orientation, and the rule that keeps notifications off live values and controls.
6. **Flows.** First launch to first play (count the clicks); browse → buy → equip; pause and resume; end of run → retry/next; back navigation from every sub-screen.
7. **Decisions log.** Every disagreement from the rounds: the round it was raised and the round it was settled, both positions, the decision and the reason. Mark any decided by the tie-break rule.
8. **Pitfall check.** The 12 pitfalls above, each marked avoided (how) or not applicable.
9. **Final verdicts.** How many rounds it took, Mara's and Jonah's final APPROVE (or, if round 5 ended with CHANGES, what is still open and how the tie-break settled it).
10. **Implementation notes.** A short checklist a developer can follow: CSS/UI tokens to define, the breakpoints and media queries to use (by orientation and height, not just width), and the screens to screenshot at the portal sizes to prove it works.

Keep the whole answer practical and specific: hex values, pixel sizes, positions and wording, not adjectives alone.

**Tie-break rule:** where the two experts still cannot agree after round 5, pick the option that serves the first-time player on the smallest supported screen, and say so in the decisions log.
