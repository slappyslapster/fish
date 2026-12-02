# Fathomwake — design brief for playtesting

## Concept (one line)
A whale sings you short melodies at the edge of dark underwater gulfs. You answer by **swimming the melody across the gulf**: your **depth is your pitch**. You hear the shape, then decide **where in the water** to place it so that it avoids the things that hold certain depths, and then you swim it on the beat. Every note you hit becomes a glowing current that carries you; every note you miss leaves a gap of cold, dark water.

## The staff
Over each gulf the water is divided into five horizontal depth **bands**, from deep to shallow:
◆ violet (lowest) · ● blue · ▲ teal · ■ gold · ✦ white (highest). Each band is a pitch of a pentatonic scale. The bands are drawn in the water as faint coloured lanes with their symbol, and on a small **staff panel** at the top right of the screen during a duet.

## One duet (the core loop)
1. **Call.** Swim to the glowing ring at the edge of a gulf (the compass and an on-screen ring guide you) and press **Sing**. The whale sings a phrase of 3–6 notes. Its shape appears as bubbles by the whale and as circles on the staff panel.
2. **Place.** You choose which band the phrase **starts** on by moving it up or down. The **shape** (the intervals between notes) never changes, you only slide it as a whole. Ghost glyphs in the water and on the staff panel show where every note will be. A red **✕** marks a note that would land on a depth that is held by a **gloom jelly** or blocked by **stone**. Take as long as you like; the beat does not start until you press **Swim it!**
3. **Swim it.** You glide forward across the gulf automatically, on the beat, beside the whale. You only control **depth**: be in each note's band as you pass it (a bright ring marks the current note). A note counts if you are in its band for at least half of its beat and it is not blocked.
   - Hit: a chime, the note becomes a **current** (a glowing ribbon), and the next note restores light while you ride it.
   - Miss: a low thud, a **gap** (dark water) that drains light.
   - Swimming into a jelly's depth stings (big light loss); hitting stone bumps (smaller loss).
4. Each gulf has 2–4 phrases in a row. After the last one you are on the next shelf and can swim freely to the next gulf.

## Twists by dive
1. **Kelp Cathedral**: nothing blocks; learn hearing, placing and following. 3 gulfs.
2. **The Rift**: gloom jellies hold depths, so only some placements are clean; the last gulf has **stone arches** across it (thread under, between or over them). 4 gulfs.
3. **Wreck of the Lumen**: the road goes through a wreck whose **ribs** block whole depths; **cross-currents** lift the whole staff by one band in the middle of a phrase (the bands visibly shift; you must move with them); one call is **forced**: no placement is clean, so you choose which note to sacrifice. 3 gulfs.
4. **Sky Isles**: floating stones in the gulfs; **echo calls** are sung and shown only during the call, then the shape is hidden while placing and crossing (only the first note is shown), so you must remember it. 4 gulfs.
5. **Fathomwake**: night; jellies **drift between depths** as you approach them, so where they will be matters more than where they are. 3 gulfs, the last one long. Waking the end wakes the whale itself.
Later dives use longer phrases, faster tempo and wider shapes.

## Win
Cross every gulf and make the **final phrase of the last gulf flawless** (every note a current). That wakes the dive's **silent place** (a stone fluke sculpture, a great arch, a sunken ship, a floating isle, and finally the whale), and the dive is complete. You get 1–3 stars: one for finishing, one for ≥85 % of all notes sung into current, one for finishing with ≥50 % light.

## Re-sing
If a gulf went badly you can **re-sing** it from the shelf right after it (press Sing there; the prompt tells you). If the final phrase of the last gulf was not flawless, press Sing again anywhere past the last gulf to retry just that phrase. Each re-sing costs 20 seconds of tide.

## Lose
- **Your light goes out**: the light bar (bottom centre) reaches zero. Light slowly recovers while you swim on shelves; boosting costs light; swimming down into an uncrossed gulf drains it.
- **The tide turns**: the level timer (top left) reaches zero. Each dive's tide is the expected time plus about two minutes.
Either way: retry the dive or go to the menu.

## Controls
**Desktop:** click to capture the mouse. WASD swim, mouse look, Q/E rise/sink, Shift boost. Space = Sing (and = Swim it! while placing). During a duet: W/S, ↑/↓, mouse wheel or vertical mouse movement change the placement/your band. Esc or P pauses.
**Touch:** left joystick swims, drag on the right half to look, SING and BOOST buttons on the right. During a duet the joystick hides: drag anywhere up/down to move the phrase or change band; tap **Swim it!** to start.

## Structure
Menu (Play/Continue, Dives, How to play, Settings: graphics quality, music, effects, look speed, invert look). Progress and stars are saved in the browser. Five dives, each designed for roughly 4–6 minutes. Pause menu with resume, settings, restart, main menu. All sound and music are synthesized live (ambient pad, bells; the whale's voice is a low sliding tone).

## Test environment notes (for the playtester)
- This machine has no GPU. Open the game in headless Chrome using software WebGPU, and add `?compat` to the URL so frames appear in screenshots. Expect only a few frames per second, and world generation takes several minutes before the menu is usable (wait until `window.__ready` is truthy). Keep one browser session open and reuse it rather than reloading.
- `?speed=N` (0.25 to 16) speeds up game time (tempo, timers and movement scale together). When the frame rate drops below about 8 fps the game slows down instead of skipping beats, so at software-rendering frame rates a speed of 3–5 gives roughly real-time feel. Rhythm grading is done in game time, so it stays fair at any speed.
- `?lite` lowers world detail and resolution heavily so software rendering is faster (judge visuals from normal mode, gameplay from either).
- `?touch` forces the touch UI; or emulate a phone viewport with touch events.
- `window.gameState()` returns a small read-only status object (state, level, light, tide left, gulf/phrase index, chosen placement start band, your current band, notes sung/hit, position). Use it like a debug HUD to confirm what you see on screen. It does not reveal solutions.
- Audio cannot be heard here. All sounds are synthesized with WebAudio; you can judge that sound cues exist only from the design and the on-screen feedback.
- Browser launch that works here (Playwright is preinstalled at `/opt/npm-tools/node_modules/playwright/index.mjs`, Chrome at `/usr/bin/google-chrome`): launch with args `--enable-unsafe-webgpu --use-angle=swiftshader --use-webgpu-adapter=swiftshader --autoplay-policy=no-user-gesture-required`, open the game as a `file://` URL, then interact with real clicks, keys and touch events. Screenshots of the canvas may lag the HUD by a frame or two at these frame rates.
