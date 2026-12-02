# Kelp Abyss — Song of the Deep: design brief for playtesting

## Concept
You are a **lumen**, a small spirit of light swimming through a fantasy kelp reef (towering kelp, a rock canyon with arches, a sunken ship, floating stone isles, a stone whale-tail sculpture, a living whale, manta rays, fish schools). The reef has lost its song. In each dive you gather drifting **song motes** (glowing orbs, each with a faint pillar of light above it). Every mote you touch plays the next note of that level's melody, so you rebuild the music as you play, and the ambient score gets richer as you progress.

## The melody phrase
Each mote carries one note of the dive's eight-note melody, shown by its colour. Under the compass, a row of eight coloured dots shows the phrase; the enlarged dot is the **next note**. Collecting the mote of the next note is **in tune**: extra light, +6 seconds on the timer, and the phrase advances. Completing all eight notes is a **verse**: a big burst of light that scatters nearby jellies. Out-of-order motes still count toward the goal but give little light. The compass and an on-screen ring around the target guide you to the nearest in-tune mote (or the beacon once it is awake), with "above/below" hints. When the target is off-screen or behind you, the ring shrinks to a dashed marker on the screen edge in its direction. When a hidden mote is near, the HUD says so ("sing!"). Completing a verse also adds +10 s.

## Goal of each dive (win state)
1. Collect the required number of motes (shown top-right as `collected/required`).
2. When enough are collected, the **beacon** wakes up: a glowing ring. Swim through it to complete the dive.
3. The compass at the top centre points to the next in-tune mote (or the nearest mote), and to the beacon once it is awake. The distance and an above/below hint show under it.
4. On a win you get 1–3 stars: one for finishing, one for finishing with at least 45% light left, one for finishing within 4:00 of actual swim time (the summary shows swim time and how much tide was left; in-tune bonuses add tide).

## Lose states
- **Your light fades:** the light bar (bottom centre) reaches zero.
- **The tide of night:** the 5:00 level timer runs out.
Either way you can retry the dive or go back to the menu.

## Light (health/energy)
- Light slowly dims over time and drains faster while boosting.
- Each mote restores some light. Three motes within about 6 seconds make a **harmony**: extra light, a chord, and your singing voice is refreshed instantly.
- **Gloom jellies** (glowing violet jellyfish) cost a lot of light on contact and knock you back. In later dives they drift toward you when you get close; a jelly that is chasing you glows red. After a sting you have about 3 seconds of grace before another can hurt you.
- Swimming in the **slipstream** just behind the great living whale restores light and speeds you up.

## Abilities
- **Sing:** a sound pulse that reveals hidden motes nearby (hidden motes are almost invisible until revealed) and scatters jellies for a few seconds. It costs light and has a cooldown of a few seconds.
- **Boost:** swim faster while held. It burns light.

## Controls
- **Touch (phones/tablets):** left thumb is a virtual joystick (push up to swim forward along where you look, sideways to strafe). Drag anywhere on the right side to look around. Round buttons: SING and BOOST (hold). Pause button top-right.
- **Keyboard/mouse:** W/S forward/back along the look direction, A/D strafe, Q/E rise/sink, mouse to look (click to capture the mouse), Space to sing, Shift to boost, Esc or P to pause. Arrow keys also move.

## Structure
- Main menu: Play/Continue, Levels (5 dives, unlocked one by one, best stars shown), How to play, Settings (graphics quality Low/Medium/High (needs reload), music volume, effects volume, look speed, invert vertical look).
- Each dive opens with an intro card stating the objective, then plays for up to 5:00. Target play length is about 4–5 minutes per dive.
- Mote targets per dive: 15, 20, 20, 22, 28.
- Dives: 1 Kelp Cathedral, 2 The Rift (canyon), 3 Wreck of the Lumen (sunken ship), 4 Sky Isles (floating stones, many hidden motes), 5 Song of the Deep (night, many jellies; the finale beacon is the living whale itself, so you deliver the song by catching up with it).
- Progress (unlocks, stars, settings) is saved in the browser.
- Sound: all audio is synthesized (ethereal pad and generative bells, chimes for motes, stings, sonar). Audio starts after the first click or tap.

## Test environment notes (for the playtester)
- This machine has no GPU. Open the game in headless Chrome using software WebGPU, and add `?compat` to the URL so frames appear in screenshots. Expect only a few frames per second.
- `?speed=N` (N from 0.25 to 16) speeds up game time so you can play through a 5-minute dive faster. Movement and timers scale together.
- `?lite` is a test-only mode that lowers world detail and resolution heavily so software rendering is faster (judge visuals from normal mode, gameplay from either).
- `?touch` forces the touch UI, or emulate a phone viewport with touch.
- `window.gameState()` returns a small read-only status object (state, level, light, motes, timer, beacon state, position). Use it like a debug HUD to confirm what you see on screen.
- Choosing **Low** graphics in Settings (then reloading) makes software rendering faster.
- Browser launch that works here (Playwright is preinstalled at `/opt/npm-tools/node_modules/playwright/index.mjs`, Chrome at `/usr/bin/google-chrome`): launch with args `--enable-unsafe-webgpu --use-angle=swiftshader --use-webgpu-adapter=swiftshader --autoplay-policy=no-user-gesture-required`, open the game as a `file://` URL, wait until `window.__ready` is truthy (world generation takes roughly 1–3 minutes in software), then interact with real clicks, keys and touch events.
