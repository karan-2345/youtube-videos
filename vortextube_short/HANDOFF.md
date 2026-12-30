# Vortex tube Short: handoff

**Hook (the user's, word for word):** "How can the same air produce both heat and cold?"
71.42 s (4285 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (u = t in `hero`, u = t - D in `last`); the voice runs
over the seam too ("... still asks," -> "How can the same air ...").

The user asked for compressed air that enters a tube and splits into a hot and a cold stream, with the swirl, a transparent tube, the temperatures and the
paths inside visible, and for an explanation that isn't oversimplified. So the film is a mystery with three clues, and the second clue is the answer most
videos stop at ("it expands"): the film shows it and then says why it can't be the whole answer.

**Remade 2026-12-29 in the calm house look** (same script, voice, sound and cuts). The user on the first version: "too much colourful", "even colour the floor man",
"everything too much shine and glossy", "remove the big red background" of the upper titles, and "make it now like same quality as the magnetic gear, hydraulic ram
pump and tesla valve". The first version is in the Git history (pull request 35).

## Story and shots
hero (both ends read 21 °C on "the same air", then race apart to 127 and -9 °C on "heat" and "cold") -> enter (21 °C, down the inlet) -> frost (-9 °C) -> boil (127 °C, drops hiss away) -> parts (HEATER, COOLANT, MOVING PARTS struck out)
-> **clue 1 SPIN** inlet, jets (six slots), climb (1,000,000 turns a minute) -> cone, dive (back through the middle), twin (one whirl inside another)
-> **clue 2 PRESSURE** squeeze + slip (one take: the air crowds at the wall; a parcel slips into the middle, swells and turns blue) -> doubt (NOT THE WHOLE
ANSWER), faster (3x FASTER), drain (water round a drain), slow (AS WARM AS BEFORE) -> **clue 3 FRICTION** layers + rubbing + handon (one take: six rings lift
out, rub, and hand their energy outwards) -> result (one ride: cold end, hot end) -> mix, dial (4 parts cold and 1 part hot: 18 °C) -> argue (STILL
DEBATED: friction? pressure? sound waves?) -> still (ONLY THE AIR MOVES), mill (cutting tool) -> last.

Colour belongs to the air and means its heat, nothing else: blue is colder than the air that went in, white as it was, red hotter. Everything else is steel, black iron,
glass, one muted brass fitting and a grey-blue studio.

## How it works
1. `python3 -m tools.vt2d run real` solves the air in the tube: compressible, swirling, axially symmetric (finite volumes, HLLC, second order), eddy viscosity,
   adiabatic walls, tube ten radii long, about 3 min. It splits by itself: cold share 0.762, -19.2 K and +64.0 K, energy in against out 1.0020.
   Less friction (`less`): -16.3 / +52.3 K, more (`more`): -22.2 / +73.6 K, so friction widens the gap, as the film says.
2. `python3 -m tools.bake` -> `assets/flow`: 200-odd streamlines that go on into the room as jets, where every bit of air was 1/16 .. 1 of a while earlier
   (for the haze), and the temperature, pressure and turning rate at every place. In Git, so the scene needs neither step.
3. `lib/air.js` draws it: ribbons that run along the streamlines (vertex texture), six whole streamlines with pulses, a ray-marched haze, the round
   cross-section with its six rings (`buildDisc`), a parcel of air, streams in any pipe (`buildStream`).
4. `lib/rig.js` (tube, slotted ring, plates, cone, frost, dial), `lib/sets.js` (mixer, milling, whirlpool), `lib/fx.js` (drops, steam, trail, mist),
   `lib/studio.js` (the house studio of `kit/look`), `lib/materials.js` (its satin metals; new here: `axis`, `ext`, `hgt`, also in the kit).

## Decisions
- **The numbers on screen are a maker's, not the simulation's** (EXAIR: 100 psig, 80 % cold: 54 F below, 191 F above; from 21 °C that is -9 and 127 °C). The
  simulated tube is short and coarse, and splits less.
- A few hundred streaks and six strong lines read as a whirl; 5,000 streaks merged into fog.
- See-through things leave no depth, so the lens blur smeared the inside of the tube: every ribbon has a twin that writes only its depth, drawn last.
- The views from above have dark slate under white streaks, and the colour rises only when the voice speaks of cooling, or the middle of the film is black and white.
- **What the cross-section's colour shows in clue 2** is what the pressure alone would do (`squeezed(p)` in `lib/air.js`: neutral at the wall, blue in the middle). The
  solver's static temperature is colder at the wall, where the air is fastest: true, but it would contradict the sentence being spoken. From `handon` on, the
  colour is the total temperature again, which is what a thermometer in each stream reads.
- Red over blue is purple: before the energy that is handed on (`hand()` in `lib/air.js`) touches a cold ring, that ring and the air on it go grey first.
- Red turns salmon once it is brighter than about 0.8 after exposure (neutral tone mapping): keep the lit value of unlit air colours below that.
- Coverage above 1 (`a * uCov` with brightness 2) subtracts what lies behind and leaves white patches with black edges: clamp it.
- Seven frames of the first render had a pale line for one frame each (a triangle of the cut-off glass tube, seen edge-on): found with `tools/glint.py`, fixed in
  `glassMat`, and only those frames rendered again (`tools/patch_frames.py`).
- The last frames get extra bits in `assemble.py` (`zones`), or the loop shows a jump in sharpness that the render doesn't have.
- Shots with nearly the same framing were joined into one take (squeeze + slip, layers + rubbing + handon).
- The glass has a stand-in that writes only depth, a hair wider than itself (`depth` in `glass()`): 1 % narrower, and every edge had a ghost beside it. The shots
  with the whole tube in view (`FINE` in `tools/render_shots.py`) are rendered at 1.7 x supersampling.
- Steam and mist reach zero inside their cards (`PUFF` in `lib/fx.js`); before that they had flat tops.
- Captions: `tools/captions.py`, burnt in; titles: `lib/type.js`, white with a dark edge and no box.
- Music: B minor to D major; a celesta (cold) and a cello (hot) start on one note and always move apart. SFX: the whirl turns at the picture's rate.
- Other hooks that would fit: "This tube blows freezing air out of one end and boiling hot air out of the other." / "There is no heater in this tube. So why is one
  end hotter than boiling water?"

## Simplified or exaggerated (also in upload.md and facts.md)
- Slowed down more than 10,000 times, tube drawn shorter than a real one (both on screen). "Up to a million turns a minute" is a maker's figure for small tubes.
- Friction as six clean layers, speed differences exaggerated (on screen). In turns per second the middle is only about a third faster than the edge.
- Friction is the leading explanation, not a settled one (on screen: STILL DEBATED).
- A compressor does the work, and a vortex tube is far less efficient than a refrigerator: only in the description, not in the film.
- "3x FASTER" and AS WARM AS BEFORE are the ideal case without friction.
- The sources were read through search summaries; the pages themselves couldn't be opened from the cloud session.

## Measurements (the remake, 2026-12-29)
4285 frames in 199.9 min with 4 workers. `verify.py`: ALL OK. 71.42 s, -14.0 LUFS, true peak -3.5 dBTP; captioned film 92.6 MB. Black or frozen frames: 0; jumps that aren't
cuts: none; one-frame lines: none (the one spark at 8.5 s is the drop that falls in); flash check worst 8 % of the picture. `colours.py`: coloured 11 % (limit 30), backdrop 4 % (22),
three or more colours 0 % (10). Loop: a step of 1.14 against ordinary ones of 0.81 and 0.76. After the full render, `rubbing_0:23-47` (the marks start from rest) and the whole of
`handon_0` (no purple) were rendered again with `tools/patch_frames.py`. The sound was checked by measurement only, nobody has listened to it.
