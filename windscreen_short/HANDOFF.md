# Windscreen Short: handoff

**Hook (the user picked it, word for word):** "In 1990, a pilot was sucked halfway out of his cockpit window at 17,000 feet, and he lived,
because his crew held on to his legs." Length 71.9 s, 1080 x 1920, 60 fps, loops: "which is hard to believe when you hear that | in
1990, a pilot was sucked..." The hook and `last` are one take.

British Airways Flight 5390, 10 June 1990, told from the official report (AAIB 1/92). The first topic was the SR-71 and its
"4,000 missiles"; that number has no official count, so the user was asked, as they had wanted, and chose this story instead.

## Story and shots
hook (17,000 FEET) -> legs (hands on his legs) -> seat, blowout (the window goes) -> rush (cut-open jet, the air runs out) -> yank (OVER
2 TONS OF FORCE) -> roofer -> wind (300 MPH) -> breathe, black (frost, breath, eyes close) -> caught (legs under the controls) -> run (flight
attendant) -> frost (frostbitten hand) -> sill -> grip -> kick -> gap (the window lifts off by itself) -> plug (fitted from inside, pressure
pushes it tight) -> bolted (ONLY THE BOLTS HOLD IT) -> mech (27 HOURS EARLIER) -> match (two bolts on a palm, 0.026 INCH THINNER) -> count
(84 OF 90) -> thread (RIGHT BOLT, TOO THIN) -> landing -> again (flying again) -> last.

## How it works
- **People** (`tools/crew.py` -> `assets/human/crew.bin`, `scenes/3d/lib/crew.js`): the textured head of `lib/human.js` (from `nostril_short`)
  on a boned body: uniform shirt with folds, trousers, belt, shoes, a tie that flies, rolled sleeves, hands on 15 finger bones with
  the shapes grip, cup, poke, pinch. Three invented faces: captain, crew, mechanic. `lib/acting.js` holds the poses (IK for hands and feet).
  `uDress` paints what shows at an open collar, `uCold` frost and pallor, `uOpenHand` drops the hand's baked fist shading.
- **Jet** (`lib/jet.js`): `hull(z, a)` is the one shape everything sits on; windows are real holes with frames and bolts; `section`
  cuts the port side open; `trim()` cuts interior parts back to the hull. x is port, y up, z forward, in cm.
- `lib/cockpit.js`, `lib/sky.js` (cloud deck over fields), `lib/fx.js` (wind, papers, mist), `lib/section.js` (window cutaway),
  `lib/bolt.js` (threads, the slip), `lib/hangar.js` (night, runway).
- Inspect with `Q="ss=1&mb=1"` (`mb` is the number of motion-blur samples).

## Decisions
- No airline colours, no names in the voice, invented faces: the people are real.
- Nothing gruesome: frost, a bloodless face, closed eyes.
- Studio paper behind the diagrams, white type on crimson plaques, spoken word in red with a white edge.
- Topics offered beside it and not used: why crying makes your nose run, and Phineas Gage and the iron bar.

## Simplified or exaggerated (also in upload.md)
Three of the cabin crew held him in turn, and the first took him round the waist; "300 mph" is rounded down (345 mph of push, 452 mph true);
the other six bolts were thick enough but too short; frost is drawn stronger; the air is made visible; the layout of the cabin is simplified; the
window and bolt cutaways are diagrams.

## Measurements
- 4313 frames, 71.88 s, 1080 x 1920, 60 fps. Captioned 76.2 MB, clean 75.3 MB (crf 18). -13.9 LUFS, true peak -3.4 dBTP.
- Captions = the script word for word (222 words). `build.py facts`: ALL PASS. `shaderErrors()` empty in all 26 shots.
- Loop seam 4.22 against 4.19 for an ordinary step there (`tools.scan`). The only black frames are his blackout (25.88 to 26.00 s), and nothing
  freezes. The jumps `pops.py` lists are the tie, wind streaks, papers, the kick and title fades.
- Render: ss 1.35 with 2 to 3 jittered blur samples (fast shots ss 1.2 with 4), 4 workers, 2 h 23 min, plus 33 min of redone shots.
- The sound was checked by measurement only: nobody has listened to it. The voice is over the bed in every shot; the blast is 4 dB down so
  "blew off" can be heard.

## Fixed after the first full render
- The trousers ended in a ragged mesh edge in the ankle close-up: the cloth shader cuts them clean and draws a stitched hem (`crew.js`).
- The captain looked drowsy in `seat` and `again`: lids up (`eyeWide*`), gaze a little down.
- The camera slid through the post between the windscreens in `again`: the move now starts on the clear side.
- The bolt labels ride on their bolts (`overHead`).
