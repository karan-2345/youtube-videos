# Vortex tube against air conditioner: handoff

**Hook (the user's, word for word):** "If this tiny tube can produce freezing air without a single moving part, why aren't we using it instead of air conditioners?"
66.82 s (4009 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (u = t in `duo`, u = t - D in `last`), and the voice runs over the
seam too ("... when someone asks," -> "If this tiny tube ...").

The follow-up to `vortextube_short`, made to answer its comments (efficiency, electricity, cost, cooling a home), and the first film of a format the user wants to
try: the real-world limits of machines that look impossible. It must not explain the tube again, so the tube's own working is never mentioned.

## Story and shots
duo (both blow, -9 against 13 °C) -> inside (NO MOVING PARTS) -> instead -> **PROBLEM 1 the hidden machine** hose (one take: along the hose, through the floor, down to the
compressor, and back until both are in the picture), pistons, power (the meter) -> **PROBLEM 2 cold isn't cooling** thin (two rooms, both temperatures count), room (the
tube's: 30 °C), breeze (the air conditioner's: 24 °C, then both again: 10x THE AIR) -> **PROBLEM 3 the bill** meter, moves (portions of heat carried through the wall), soak,
boil, squeeze, outside, liquid (once round the cycle), three (3 moved, 1 used), same (1 kW against 30 kW), thirty (one outdoor unit becomes thirty) -> why, hall (the
factory's air pipe), mill, cabinet, still (NOTHING TO WEAR OUT) -> last (A DIFFERENT PROBLEM).

Colour: blue is cold, crimson is hot, white is compressed air or electricity. Everything else is a quiet neutral.

## How it works
- The tube, its air and its frost come from `vortextube_short` (`rig.js`, `air.js`, `fx.js`, `sets.js`). One tube (`M`) is moved into every set by `tubeAt(pos, scale, turn)`;
  the widths of its ribbons and the size of its mist scale with it (`MK`).
- `tools/roomsim.py` -> `assets/rooms`: the two rooms as 2D flows with buoyancy (the same room, the same heat coming in; 0.82 kW of cooling against what the air
  conditioner needs to hold 24 °C), and the mean temperature the figures on screen and the dials read. In Git, so the scene doesn't need the step.
- `lib/home.js` (living room, chest, hose through the floor, cellar; `breeze()`, `soften()`, the tube's icy jet), `lib/compressor.js` (two-stage piston compressor, one cylinder cut
  open, electricity meter, gauge), `lib/ac.js` (wall split, indoor and outdoor unit, and `buildCycle`: both cut open with the wall between them and refrigerant that runs),
  `lib/rooms.js` (two dolls' house rooms with ray-marched air), `lib/macro.js` (boiling and condensing in a pipe, a rolling-piston compressor), `lib/facade.js` (thirty
  units), `lib/factory.js` (hall with a compressed-air pipe cut open, control cabinet whose heat is cleared), `lib/parts.js` (shared materials and small parts).
- Sound: `tools/sfx.py` beats on the picture's own crank; `tools/music.py`: E minor to G major, a celesta (the tube) asks four notes, cello and strings (the air conditioner) sing,
  a bass in even strokes (the compressor) is missing until the hose reaches it; for the thirty one chord is stacked up voice by voice and stops dead.

## Decisions
- **"Thirty"** is a round figure. Makers' figures give 32 to 38 (EXAIR 2,800 Btu/h at 40 SCFM and 100 psi; CAGI 17.4 to 20.6 kW per 100 cfm; Sharp 12,000 Btu/h for 960 W); laboratory COPs of
  0.097 to 0.137 against 3.66 give 27 to 38. The best figure of a maker was used for the tube, and no money is named, because prices differ.
- **The rooms' temperatures are worked out, not measured**, and in the tube's favour (its hot end is led outside). The flow in the picture is a 2D simulation, sped up.
- Ten times the air: 318 to 438 cfm against 32 cfm of cold air from the tube that is shown.
- The hook's first version had a hardly visible jet under the tube. Now a thin, fast, icy jet hits the stand, next to a wide, pale breeze: both are plainly cold, and the
  difference the film is about is already there.
- The camera on the façade keeps the sky over the roof, so the counter never runs over lit windows; the units come on from the top row down.
- The meter's 100 teeth are drawn only when the disc turns slowly: at 0.9 turns a second they would strobe.

## Simplified or exaggerated (also in upload.md and facts.md)
- Refrigerant pipes drawn thicker (on screen), the coil as one or two rows, the expansion valve only named. The small compressor is slowed down (on screen).
- "3 moved, 1 used": 3.66 at the rated point, less on the hottest days.
- "Nothing to wear out": no moving parts, but the air has to be filtered. Compressed air costs a factory money too, which is why energy advisers want tubes used sparingly.
- The sources were read through search summaries; the pages themselves couldn't be opened from the cloud session.

## Measurements (2027-01-01)
4009 frames in 107.7 min with 4 workers at 1.25 x supersampling; `moves`, `three`, `mill` and the first 192 frames of `hose` were rendered again after the full render:
- `moves`, `three`: the portions of heat ran on a cubic ease and crossed the wall in six frames, two ghost dots each. Now an even speed (`steady()`), 5 blur samples, and they enter at the end of
  the coil, because the coils run in depth and a ball inside them looks as if it stands still.
- `mill`: the tube's own cold streak pinched into a leaf and stopped short of the cutter; now a soft jet lands on its foot and runs round it (`cj` in `lib/sets.js`).
- `hose`: the tube slid up behind PROBLEM 1. The camera now waits for the title, and never swings back before it dives (`oneWay()` in `VortexAC.js`).
`colours.py`: coloured 11 % (limit 30), backdrop 8 % (22), three or more colours 0 % (10). Flash check: worst 7 % of the picture. Black or frozen frames: 0; jumps that aren't cuts: none.
`verify.py`: ALL OK. 66.82 s, -13.9 LUFS, true peak -3.8 dBTP, 222 of 222 words captioned; captioned film 65.5 MB. Loop: a step of 1.71 against ordinary ones of 1.43 and 1.48. The sound was
checked by measurement only, nobody has listened to it.
