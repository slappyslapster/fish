# Cometshoal: design brief for playtesting

## Concept (one line)
Streak a manta around a looping underwater valley, sweep glowfish into a blazing tail, and cash the tail in at the whale's rings. The longer the tail, the faster you fly and the more it pays, but anything that touches the tail cuts it.

## Core rules
1. **Gather.** The manta swims forward by itself and (in the default **Guided** steering) follows the valley round its loop; you choose its line through the valley's cross-section: left/right and up/down, shown by a white reticle ahead. (Settings also offers **Free flight**, where you steer the heading yourself.) Glowing gold fish you swim through join the end of your tail. Every fish in the tail makes you faster (10 m/s with no fish, up to 28 m/s at 40 fish). Faster also means you change lines a bit more slowly; speed is the difficulty curve.
2. **Cash in.** Fly through a ring to cash your tail in. A tail of n fish pays 1+2+…+n (10 fish = 55, 20 = 210, 40 = 820). Gold rings pay ×2; in the last dive the whale carries a violet ×3 ring on its back. After a cash-in the tail is gone and you are slow again. A floating number over each ring shows what it would pay right now.
3. **Cuts.** Rock pillars, stone gates/arches, ruins, the wreck, floating isles, gloom jellies (bell and tentacles), the whale's body, and (in free flight only) your own head crossing your tail **cut the tail at the point touched**: those fish scatter (pink, blinking) and can be re-caught for 2.5 s. Ramming a hard object head-first cuts the whole tail and stuns you briefly. The valley floor, walls and rock ledges are **soft**: you just glide along them.
4. **Clean streak.** Each cash-in made without a cut since the previous one raises the multiplier for the next cash-in: ×1, ×1.5, ×2, ×2.5, up to ×3 (shown under the score as "next cash-in ×…"). Any cut (or ramming) resets it.
5. **Graze.** Skimming close past a hard object (within about 2 m) without touching it adds a free fish to the tail.
6. **Flare** (hold, or toggle in Settings): slows you to 55% speed and makes line changes about twice as quick.

## Win / lose
Each dive lasts until sunset (4:30, shown by the sun arc at the top). The song meter (top left) has three pearl marks. **Win:** reach the first pearl before sunset (more pearls for higher scores). **Lose:** the sun sets below the first pearl. Retry is instant (R key or the end screen). All five dives are open from the start; the menu's Play button goes to the first dive without a pearl.

## The five dives (each adds a place, not a rule; each has its own valley shape, depth and light)
1. **Kelp Loop**: rock pillars, white rings, and a stone whale-tail sculpture in the valley. Hints teach steering, cash-ins, cuts, streaks and grazes.
2. **Arch Canyon** (narrow and deep): a great stone arch over the valley with a ring in its eye; narrow stone gates with gold ×2 rings inside them (flare to thread them). Gates also appear in later dives.
3. **Gloom Meadow** (wide and shallow): drifting gloom jellies cross the valley; a ruined temple colonnade with lintels to fly under.
4. **The Sunken Ship**: a wreck splits the valley; the narrow channel beside it has a gold ring and a fish string; the open side is safe.
5. **Night of the Isles**: night, floating stone isles, a whale ribcage tunnel, and the whale swimming the loop against you with a ×3 ring on its back.
The valleys are deep (about 40 m from floor to rim) with rock ledges on the walls, and fish strings at all heights, so climbing and diving matter.

## Controls
- **Mouse:** click the game to capture the mouse; move it to place the reticle (your line). Hold the right button to flare.
- **Keyboard:** A/D or ←/→ move the line left/right, W/S or ↑/↓ up/down, hold Space or Shift to flare. R restarts the dive, Esc/P pauses.
- **Touch:** drag on the right half of the screen to move the reticle; or touch the left half for a floating stick. Hold the FLARE button (bottom right).
- Settings: graphics quality, music, effects, aim sensitivity, invert climb, flare button (hold or toggle), game speed (100% down to 25% slow motion).
- Guidance: an arrow at the screen edge points to the next ring along the loop (with distance) when it is off-screen or hidden by terrain; for a cave ring it points to the cave mouth, which is marked by a cyan lantern and a short fish string. Fish that your current heading will sweep up glow brighter; a ring you are lined up to fly through glows brighter and its label shows ✓. A faint ring on the floor below the manta shows your height. Ring labels show ✓ when your line goes through the ring, or ▲▼◀▶ hints for which way to move. Caves: fly precisely into the lantern-lit mouth (within about 3 m) and the tunnel carries you through; inside you steer to collect its fish. **Hazard warning:** when your current line is about to hit something hard, a red "!" marks the spot, the reticle turns red and a warning chirp plays. Keys: each tap of A/D/W/S nudges the line a step; holding moves it continuously. Nothing steers for you in Guided mode except the valley carrying you forward.
- Space or Enter also presses the first button on the dive intro / end cards.

## Sound
All sound is synthesized live. The music is a generative score at 96 BPM (chord progression, bass, melody); an arpeggio joins at 5+ fish and drums at 18+ fish or high speed, so the music builds with your tail.

## Test environment notes (for the playtester)
- No GPU here: use headless Chrome with software WebGPU and add `?compat` so frames appear in screenshots. Expect very low frame rates; generating a dive's valley takes several minutes in software (each dive generates its own valley when you start it). Keep one browser session open and reuse it.
- `?lite` lowers detail heavily for speed. `?speed=N` (0.25–16) scales game time; below ~8 fps the game slows rather than skipping. At software frame rates speed 3–6 is a reasonable play speed.
- `?touch` forces the touch UI, or emulate a phone viewport with touch events.
- `window.gameState()` returns a read-only status object (state, dive, score, pearl thresholds, tail length, speed, time left, cash-ins, cuts, streak, grazes, loose fish, position).
- Audio cannot be heard here; everything is synthesized WebAudio.
- Browser launch that works (Playwright at `/opt/npm-tools/node_modules/playwright/index.mjs`, Chrome at `/usr/bin/google-chrome`): args `--enable-unsafe-webgpu --use-angle=swiftshader --use-webgpu-adapter=swiftshader --autoplay-policy=no-user-gesture-required`; open the game as a `file://` URL and wait until `window.__ready` is truthy. Pointer lock may not work headless; dragging with the left mouse button held also aims.
