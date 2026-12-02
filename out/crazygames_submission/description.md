# Lumen Tide: CrazyGames submission metadata

## Title
Lumen Tide

## Short description (one line)
Grow a glowing tail of fish, then cash it in through rings before the sun sets.

## Description
Lumen Tide is a 3D underwater arcade game. You are a manta gliding over a sunlit seabed. Glowing gold fish join your tail when you swim into them, and every fish makes you faster. Fly through a ring to cash in the whole tail. Longer tails pay much more, and gold rings pay double. But rocks, ruins, floating isles, jellies and your own tail cut the chain wherever they touch it. How long can you let the tail grow before you go for a ring?

Each dive lasts until sunset (6 minutes). Score points to earn up to three pearls; the first one is in reach on your first dive. Under every seabed there are cave systems: dive in at a sinkhole, follow the fish to the gold ring in the great chamber, and look down the side passages for secret pearls. Locked grottos hide in the mesas: find the gold or cyan key fish, carry it in your tail and fly in, or slip past the jellies guarding the last one.

Prefer to just swim? Endless mode builds a calm, timer-free sea around you as you go. It has canyons, terraces, landmarks, caves, a sunken ship, wild mantas and singing whales, and the sea changes every day. Every 500 m earns Sand Dollars; try to beat your longest swim.

## Features
- 3 handcrafted dives: Kelp Plains, Wreck Canyons and Night of the Isles, each with its own landmarks, cave systems, locked grottos and secret pearls
- Key fish: carry a gold or cyan key in your tail to open a sealed door or a hidden veil
- Endless mode: a new procedurally built sea every day, with no timer
- 3 swimmers with different handling: the Manta (HOVER for tight turns), the Shellback (its shell blocks one cut) and the Sailfin (DASH, with bonus ring payouts)
- Earn Sand Dollars from runs, daily objectives and achievements, and spend them on swimmers and skins
- Daily objectives, 30 achievements and a best-dives table
- Clean-streak multiplier (up to ×3) and graze bonuses for close skims past rock
- Real-time 3D: streamed terrain, caves, light shafts and schools of fish

## How to play
1. **Gather**: your swimmer moves forward on its own and you steer. Swim into the glowing fish to add them to your tail.
2. **Cash in**: fly through a ring. A tail of n fish pays 1+2+…+n (10 fish = 55, 40 fish = 820). Each ring works once.
3. **Don't get cut**: rock, ruins and jellies cut the tail where they touch it, and so does crossing your own tail. Grab the scattered fish back within a few seconds.

## Controls
**Mouse and keyboard**
- Mouse: click to capture the mouse, then move it to aim
- Right mouse button: HOVER (Manta, Shellback) / DASH (Sailfin)
- A / D or ← / →: turn
- W / S or ↑ / ↓: climb / dive
- Space or Shift: HOVER / DASH
- R: restart the dive
- P (or Esc): pause

**Touch (mobile / tablet)**
- Drag anywhere to steer. The swimmer turns toward the white reticle.
- HOVER / DASH button at the bottom right; pause button at the top right
- Prefer a stick? Settings → Touch controls → Joystick + drag

## Suggested category and tags
- Category: Casual (alt: Arcade / Adventure)
- Tags: 3D, Ocean, Underwater, Fish, Relaxing, Arcade, Exploration, Mouse, Flying, Collect

## Technical
- Engine: custom WebGPU renderer, delivered as a single self-contained HTML file (~355 KB)
- Requires WebGPU: Chrome / Edge 113+ (desktop), Chrome Android 121+, Safari 26+. Browsers without WebGPU get a clear message with what to try instead of a broken page.
- Orientation: landscape (works in portrait)
- Mobile: yes (touch controls, Phone quality profile; touch UI follows the CrazyGames SDK device type)
- Saves: progress is saved locally and to the CrazyGames account through the SDK Data module
- CrazyGames SDK v3: loading start/stop, gameplay start/stop, the portal's muteAudio setting, and the CrazyGames username in the best-dives table. No ads.
- Audio: music and SFX, with separate volume controls in Settings

## Assets
- lumentide_cover_landscape_1920x1080.png
- lumentide_cover_portrait_800x1200.png
- lumentide_cover_square_800x800.png
- lumentide_preview_landscape_1920x1080.mp4 (no audio, about 18.7 s, opens on the cover)
- lumentide_preview_portrait_1080x1620.mp4 (no audio, about 18.7 s, opens on the cover)
