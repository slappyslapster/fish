# Many Hands — game pitch

**One line:** every fight leaves a painting, and every stroke in it is a door back into the fight. Tap a stroke on anyone's scroll to watch the moment that made it, or take the brush and try to beat it. Everyone fights inside the same daily drawing with four buttons, and the strokes you land become the ground you fight on.

**Platform:** browser, desktop and phone, on CrazyGames. Free, runs of 5–10 minutes, built to be replayed daily.

## Same drawing, same waves: plan your ground
The daily seed fixes the drawing, the waves and the spawn points, so everyone faces the same fight and your second run is a planned run: you know where wave three comes from, and you know which strokes you will want on the page by then.

## The scroll is the replay, and the challenge
- Every stroke on your finished scroll is a doorway: tap it and the game rewatches that exact moment (a run is just its input log, re-simulated).
- **Take the brush:** from any stroke, yours or a stranger's, fork the fight. You drop into that exact moment with their hearts, Nerve, stolen rules, enemy positions and their half-finished painting as your terrain; their three stolen rules flash as brush icons for two seconds as you enter, so you know what you are holding. The goal is one line on screen: "Beat 1,840 before this wave ends" (their score from that stroke to the end of the wave; fewer hearts lost breaks ties). Your attempt paints over theirs in your colour. The gallery becomes a challenge board, and the most-rewatched strokes become the strokes nobody can beat.
- Tapping works on a phone: entering a scroll fades minor strokes back; a tap snaps to the heaviest or most-rewatched stroke near your thumb; a long press scrubs through every stroke under it in time order.
- **The daily gallery:** the same drawing painted by many hands. Open a stranger's scroll, tap the long red stroke across the stairwell and watch how they beat the Sniper there. Sorted so the good ones surface: strokes ranked by rewatches per time shown (so early posters don't snowball), scrolls that beat today's modifier, scrolls near your own score.
- Your best scroll each day joins your monthly row of scrolls (CrazyGames cloud save). The results screen shows a corner of tomorrow's drawing and names tomorrow's modifier.
- **The communal painting:** when the day ends, the shared painting of that drawing takes only about 40 strokes, one per region of the drawing, chosen by rewatches and Line crispness. It stays a picture rather than sludge, and getting a stroke into it is rare enough to chase. Yesterday's result waits on the menu as a free image to share.
- **Day one:** the gallery is seeded with the developers' and testers' runs, and the game is complete with an empty gallery: your own past scrolls and forking from yourself carry it until the community arrives.

## The drawing is the arena
- Each day's seed brings a faint **underdrawing**, an original composition rather than postcard motifs: a stairwell at night, a harbour crane, an open hand, a storm over rooftops. Its lines are the geometry: a railing is a wall you can throw into, a crane's jib is a ledge enemies drop from, the edge of the hand is the rim you get thrown against. Each day's picture changes how that day plays.
- The scroll unrolls right to left, as handscrolls are read, one panel per arena. During play the drawing stays faint and desaturated so tells always read; at the end it blooms into full colour.

## Your ink is terrain
Every stroke you land stays on the page for the rest of that panel, and exactly three kinds of stroke are geometry, each readable at a glance on a phone:
- **solid wall**: a heavy HURL diagonal, black and opaque; it stops enemies, Gunner bullets and Sniper beams, and you throw enemies into it later. Walls never trap you: your fighter routes around them, and a panel holds at most six; the seventh makes the oldest crumble;
- **glowing rail**: a crisp on-beat Line stroke, with a soft light along it; your fighter can flow along it;
- **broken line**: gapped strokes (from the Phantom brush) that block enemies but let you pass.
Everything else (brush textures, enemy colours, spatter) is decoration and never blocks anything. At the drone tier your fresh ink starts to dry and crumble, so hiding in slow time erodes what you built; The Blank erases your strokes as well as the drawing. During play your ink shows at mid saturation and the underdrawing stays faint. A good player builds the ground they will need in wave three while fighting wave one.

## Painting with your choices, not just your score
- **HURL is your big brush:** a thrown body drags ink along its path. Throw into walls and your scroll fills with heavy diagonals; throw into Sniper lines and long ruled strokes cross the panel. Because heavy throws become walls and crisp ones become rails, two strong players paint, and then fight on, different pages.
- **Your stolen rules are your brushes:** each rule you carry changes how your ink looks (table below), so a build shows on the scroll at a glance and the gallery doubles as a way to discover builds. Only the Phantom brush changes geometry (broken lines); the rest are looks.
- Landed, on-beat strokes that fall on the drawing's lines stay crisp (a **Line** bonus); sloppy play spatters around them. Each enemy type bleeds its own colour where it falls.

## Nerve and the beat grid
**One timing rule:** the world, the enemies and the music slow down with the tier, but anything the player waits on never does. Tier changes, line choice, Phrase windows and calibration all run on a beat that is never slower than half time (about one beat per second), and Nerve drains in real time.

- **Nerve** (0–100) sets the tempo tier; the world and the music share one clock: drone (8% world speed), quarter time (25%), half time (50%), full time (100%), double time (130%). Tiers have hysteresis (for example, enter full time at 62, leave it at 55), so the pulse you play to stays stable. A tier change commits the moment it is earned (the pulse ring shows it at once) and lands on the next beat of the faster of the two tiers, never more than about a second later, so a Snap really does snap. The player never sees these numbers.
- **Enemies live on the grid:** wind-ups and active frames snap to beat subdivisions of the tier, so a cut-in (a hit landed mid-attack) is an on-beat hit. Countering, boldness and rhythm are one skill.
- **Your blows are only as strong as the world is fast:** damage scales with world speed. The crawl is for reading, never for safe killing; your fighter always moves in real time, so slow is readable but not exploitable.
- Nerve drains 12% of its value per second, so holding a level N needs about 0.12×N refill per second: full time (≈75) needs ≈9/s, about 2 varied landed actions per second; double time (≥85) needs >10/s, which takes cut-ins and true parries in the mix. Refills: cut-in or true parry +6, throw +4, guard held through a feint +4, ground hit or launcher +3, air hit +2 (spike +4), strike into a guard −4. A verb not among your last three ×1.5; the same verb four times running ×0.6 (STRIKE's chain counts as one).
- **True parry** (half time or faster) crits and reflects; slower, it only staggers. **Snap:** the first cut-in or parry after dropping to the drone surges Nerve +20, at most once every 20 seconds, so diving to the drone is a comeback, not a routine.

## No movement buttons
Your fighter moves itself, flowing from enemy to enemy along the drawing's lines.
- Target: whoever attacks next on the grid, else the nearest; locked while your chain is live; the next target shows as a dotted circle. GUARD answers whoever attacks.
- **You choose your lines:** LIFT launches on press, with no delay; keep holding it past the launch and an ink arrow steps through the drawn lines and rails around you, one per beat (half-time beat at the slowest), so choosing a line is an on-beat choice like everything else; release to flow along it. Changing lines mid-fight carries your target with you (launch, then flow) by design; with no target in reach, LIFT only picks a line. HURL grabs on press and throws on release: a quick tap throws along your current line, the way you are flowing; hold to swing the aim to a wall, a Sniper's line or any line in reach. Where you fight and where your big strokes land are your choices, and nothing waits for a release to know what you meant.

## The four buttons
Two under each thumb on touch (GUARD and LIFT left, STRIKE and HURL right); keyboard and gamepad mirror that.
- **STRIKE**: hit the target, lunging if needed; taps chain jab, hook, kick, elbow.
- **LIFT**: launcher; STRIKE juggles, HURL in the air spikes into a ground bounce.
- **HURL**: grab and throw; a thrown body breaks guards and armour on what it hits.
- **GUARD**: block; on a tell it parries.
- **Phrase** (from run two): land all four verbs in one combo, or Snap, and the next bar is marked (eight beats at half time or faster, whatever the tier); what you land on its 8 beats is captured and an ink echo of your fighter replays it at double time as a heavy stroke.

A first run teaches three things: landed hits speed up the world and the music; GUARD on the tell; mixing the four verbs pays. Phrase arrives on run two, rule stealing after the first boss.

## Enemies that bend time against you
| Enemy | What it does | Rule you steal | Your brush with it |
| --- | --- | --- | --- |
| Daub | Guards after the first hit of a chain | After a block, your next STRIKE is a guaranteed cut-in | Strokes start with a hard hooked tip |
| Gunner | Slow bullets on the beat; true-parry to reflect | GUARD catches bullets, HURL throws them back | Dotted lines of ink shot |
| Brute | Armoured, unblockable slam; hurl something into it | LIFT becomes a slam that knocks down everyone near | Dry, heavy, split-bristle strokes |
| Watcher | Moves only at drone and quarter tiers | A block freezes the attacker for one beat | Pooled ink at every block |
| Metronome | Attacks on the beat of your tier | Hits on the downbeat count as cut-ins | Strokes pulse thick-thin with the bar |
| Rewinder | A parry makes it rewind 2 s of its timeline, wounds included | Your true parry undoes the last hit you took | Strokes double back on themselves |
| Phantom | Visible only at half time or slower; above that it is invisible but still attacks | At double time you pass through guards | Broken, gapped lines |
| Sniper | Telegraphed beam that also kills enemies | Throws leave a beam along their path | Long ruled straight lines |

- Steal a rule by finishing that enemy type with a cut-in, a true parry or a Phrase; hold 3 at a time.
- **The pincer:** Watchers punish you below half time, Phantoms vanish and strike above it, so together they squeeze you into a narrow band around half time whose width is tuned in playtests. It is the signature fight.
- Bosses: **The Conductor** inverts the rule during its phrases (boldness slows the world). **The Blank** erases the drawing as it moves; on blank paper your hits make no sound and the music drops out, so you keep the rhythm from memory.
- Wave director: at most 6 enemies, 2 attacking at once, new types introduced alone. Arenas of 3 waves, every 4th a boss, 5 hearts. Launch with the pincer plus four types; add the rest as daily content.

## The song
At launch the backing track simply layers up with your tempo tier. Once Gate 1 passes, the recorded song arrives: every landed action plays a note quantized to the beat and is recorded into a loop over the arena. At most three voices sound at once; each arena has a lead voice taken from the enemy type you fought most, the verb sets rhythm and articulation, Nerve sets octave and loudness. The scroll plays back with its song. Test: listeners can tell a Brute arena from a Gunner arena blind.

## Daily modifiers from the game's own systems
Pincer Day, Conductor's Day (inverted rule all run), Blank Paper (every third wave silent), Reversal (at the drone tier time runs backwards: bullets un-fire, enemies heal), Rewinders' Court.

## Score
Each landed action: value × variety × tier, plus Cadence (ending a combo or Phrase on the downbeat) and Line (strokes on the drawing). No letter grades: the music layers up, colour saturates and strokes thicken as you play well.

## First 90 seconds
No text. A near-silent drone and the faint drawing, its page pulsing at a steady real-time 120 beats a minute; only STRIKE pulses with it, and the first STRIKE unlocks audio (deliberately, for iOS) while the next few calibrate latency. Then one Daub steps out of the drawing. Landed hits climb the tiers and wake the music. The Daub guards, STRIKE clangs and the world sinks; HURL pulses and the throw breaks it open, dragging the first big stroke across the page. A Gunner's bullet makes GUARD pulse on the beat, and the first parry Snaps the world back to life. The first panel is one short wave: within 60–90 seconds it blooms, one stroke glows, and tapping it replays the throw that made it. The hook arrives before anyone closes the tab.

## Latency
Audio and touch lag on cheap Android can exceed 100 ms. Calibrate on something with no skill in it: in the silent opening the page pulses and STRIKE is pressed with it a few times before any enemy can hurt you. Then keep re-calibrating quietly from on-beat STRIKEs over the first runs, throwing out outliers, with a capped correction and a manual tap test in settings. Inputs are converted to simulation ticks, offset already applied, before they are written to the replay log, so replays re-simulate identically on any device.

## Look and feel
Brush ink on warm paper: fighters are a few calligraphic strokes that thicken on impact and thin to wisps at speed; enemies are cut-paper silhouettes in coloured ink that tear and splash. Slower tiers wash the colour out. All audio synthesized: brush swishes, paper tears, wooden percussion, the tiered backing track and your recorded notes. Readability tested on a cheap Android at arm's length; reduce-flash and reduce-shake options.

## Build plan and tech
- Week one: fake the hook end to end, cheaply: the pincer fight on one drawing, four verbs, Nerve, the beat grid, ink that becomes terrain, a crude recorded loop and a one-panel scroll whose tap-to-rewatch uses stored state snapshots (true deterministic replay comes in weeks two and three). **Gate 1** (week two): testers want another run *and* want to look at, listen to and tap through what they made; median tier half time or above (the pincer holds you near half time by design).
- **Gate 2** before any backend, with line choice and at least two brushes already in: two testers' scrolls of the same drawing look recognisably different, testers want to rewatch strokes from someone else's scroll, and they try "take the brush" more than once.
- Then Phrase, rule stealing and brushes, more enemies, the daily gallery (a small backend stores input logs). If Gate 2 shows that taking the brush and line choice carry the game, rule stealing shrinks to brush looks before anything is cut from the scroll.
- **Replays survive updates:** every input log carries a simulation version, and old simulation versions stay runnable in the build, so a month-old scroll still replays; each finished scroll is also stored as a baked image, so the picture survives even if a replay cannot.
- **Fair boards:** the server re-simulates every submitted log to confirm its score and checks inputs for plausibility (no superhuman parry timing) before a scroll can rank or a stroke can enter the communal painting.
- Determinism: integer / fixed-point simulation, no floating-point trig in game logic, a replay checksum test from the first day of replay work, run on Chrome, Safari iOS and Firefox Android.
- A single web build, everything procedural, menu usable in 20 s on a mid-range phone, steady frame rate.
