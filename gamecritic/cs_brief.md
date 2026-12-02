# Cometshoal: design brief for playtesting

## Concept (one line)
A manta explores open underwater seabeds, sweeping glowfish into a blazing tail that it cashes in at rings, while hunting **key fish** that unlock hidden grottos with secret pearls. Speed and greed versus careful route planning: anything hard that touches your tail cuts it, and a cut also sends any key fish in your tail swimming home.

## Core rules
1. **Free flight in an open world.** Each dive is a large open seabed (about 880 m across) with rock mesas, ridges, canyons, spires, stone arches, a landmark (whale-tail sculpture, great arch, ruined temple, shipwreck, whale ribcage) and drifting jellies. The manta swims forward by itself; you steer its heading and climb/dive anywhere. There is no track or loop. At the edge of the dive a current turns you back.
2. **Gather.** Glowing gold fish you swim through join the end of your tail. Every fish makes you faster (15 m/s up to about 25 m/s), and faster means wider turns.
3. **Cash in.** Fly through a ring to cash your tail in: n fish pay 1+2+…+n (10 = 55, 20 = 210, 40 = 820). White rings are reusable. Gold rings pay ×2 (in tight spots: between spires, inside arches, in landmarks), grotto rings ×4, and in the night dive the roaming whale carries a violet ×3 ring on its back. **Multiplier rings are one-shot**: after a paying pass they burst and vanish. After a cash-in the tail is gone and you are slow again.
4. **Cuts.** Spires, arches, ruins, the wreck, floating isles, jellies, the whale's body, and your own head crossing your tail cut the tail at the point touched; those fish scatter and can be re-caught for 2.5 s. Ramming a hard object head-first cuts the whole tail and stuns you. The seabed and mesa walls are **soft**: you glide along them.
5. **Clean streak.** Each cash-in without a cut since the last raises the next cash-in's multiplier (×1.5, ×2, ×2.5, up to ×3). Any cut resets it.
6. **Graze.** Skimming close past a hard object without touching it adds a free fish.
7. **Flare** (hold, or toggle in Settings): slows you and makes turns much tighter.

## Keys and grottos (the exploration/puzzle layer)
- Each dive hides 3–4 **grottos** tunnelled into the rock mesas. Inside each is a teal ×4 ring and a **secret pearl** (+500 points, counted in the HUD as "secret pearls found/total").
- Some grottos are locked:
  - **Hidden (dark veil):** carry a **cyan** key fish into the mouth to lift the veil.
  - **Sealed stone door:** carry a **gold** key fish into the door; the gold key is used up.
  - **Jelly-guarded:** jellies cluster round the mouth; carrying a **violet** key fish makes jellies harmless.
- **Key fish** swim somewhere on the map (larger, coloured, lit) under a tall pillar of coloured light you can see from far away. Swim into one and it rides in your tail like a fish. A cut that reaches it, or a cash-in, sends it swimming home to its spot, so you must plan a route that carries the key to its grotto without losing it.
- Keys you carry show as coloured dots in the HUD. The **minimap** (top right, heading-up, about 300 m around you, with a legend) shows fish schools, rings, the whale, and grottos (shape = lock type) and keys once seen.
- Locked mouths are visible: a carved stone door with a glowing gold seal, or a dark rippling veil that lights up cyan when you carry a cyan key. Every grotto tunnel has two mouths, both locked.
- Gold key fish are used up by a door; while any matching lock is still closed, used key fish come back to their spot after about 10 s. Doors roll aside and veils dissolve when opened.
- Dive 1 has one veiled grotto; dive 2 introduces gold doors; dive 3 violet keys and jelly guards; dive 4 mixes all three; dive 5 (night) locks every grotto.

## Landmarks
Besides its main set piece, every dive has two named landmarks (ten in all), each a small flying puzzle with a gold ring and a fish line: Stone Henge, Drowned Hand, Serpent Hoops, Sky Stair, Old Aqueduct, Thorn Crown, Armillary, Isle Steps, Lost City, Giant Anchor. Their name appears when you first approach and they are then marked ⌂ on the minimap. All landmark stone is hard (cuts the tail).

## Win / lose
Each dive lasts until sunset (6:00, the sun arc at the top). The song meter (top left) has three pearl marks. **Win:** reach the first pearl's score before sunset (more pearls for higher scores). **Lose:** the sun sets below the first pearl. Retry is instant (R or the end screen). All five dives are open from the start.

## Controls
- **Mouse:** click the game to capture the mouse; move it to aim (the manta turns toward the white reticle). Hold the right button to flare. Dragging with the left button held also aims.
- **Keyboard:** A/D or ←/→ turn, W/S or ↑/↓ climb/dive, hold Space or Shift to flare. R restarts the dive, Esc/P pauses. Space/Enter presses the first button on intro/end cards.
- **Touch:** drag on the right half to aim, or a floating stick on the left half; FLARE button bottom right.
- Settings: graphics, music, effects, aim sensitivity, invert climb, flare hold/toggle, game speed (100% down to 25%).
- Guidance: an edge arrow (with distance) points to the nearest fish school while your tail is short, to a ring once you have 6+ fish, and, while you carry a key, to the matching locked grotto if you have seen it. A red "!" and chirp warn when your heading is about to hit something hard. Rings gently pull you toward their centre when you are lined up.
- In the embedded artifact the mouse may not be capturable; then hold the left button and drag to steer (the game says so).

## Sound
All synthesized live: a generative score (96 BPM, chord progression, bass, melody) that adds an arpeggio and drums as your tail grows; chimes for fish, cash-ins, keys and pearls.
