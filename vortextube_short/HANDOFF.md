# Vortex tube Short: handoff

**Hook (the user's, word for word):** "How can the same air produce both heat and cold?"
71.42 s (4285 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (u = t in `hero`, u = t - D in `last`); the voice runs
over the seam too ("... still asks," -> "How can the same air ...").

The user asked for compressed air that enters a tube and splits into a hot and a cold stream, with the swirl, a transparent tube, the temperatures and the
paths inside visible, and for an explanation that isn't oversimplified. So the film is a mystery with three clues, and the second clue is the answer most
videos stop at ("it expands"): the film shows it and then says why it can't be the whole answer.

## Story and shots
hero (127 / -9 °C) -> enter (21 °C, down the inlet) -> frost (-9 °C) -> boil (127 °C, drops hiss away) -> parts (HEATER, COOLANT, MOVING PARTS struck out)
-> **clue 1 SPIN** inlet, jets (six slots), climb (1,000,000 turns a minute) -> cone, dive (back through the middle), twin (one whirl inside another)
-> **clue 2 PRESSURE** squeeze + slip (one take: the air crowds at the wall; a parcel slips into the middle, swells and turns blue) -> doubt (NOT THE WHOLE
ANSWER), faster (3x FASTER), drain (water round a drain), slow (AS WARM AS BEFORE) -> **clue 3 FRICTION** layers + rubbing + handon (one take: six rings lift
out, rub, and hand their energy outwards) -> result (one ride: cold end, hot end) -> mix, dial (4 parts cold and 1 part hot: 18 °C) -> argue (STILL
DEBATED: friction? pressure? sound waves?) -> still (NOTHING MOVES BUT THE AIR), mill (cutting tool) -> last.

Colour on the air is its heat and nothing else: sky blue is colder than the air that went in, ivory as it was, orange and vermilion hotter.

## How it works
1. `python3 -m tools.vt2d run real` solves the air in the tube: compressible, swirling, axially symmetric (finite volumes, HLLC, second order), eddy viscosity,
   adiabatic walls, tube ten radii long, about 3 min. It splits by itself: cold share 0.762, -19.2 K and +64.0 K, energy in against out 1.0020.
   Less friction (`less`): -16.3 / +52.3 K, more (`more`): -22.2 / +73.6 K, so friction widens the gap, as the film says.
2. `python3 -m tools.bake` -> `assets/flow`: 200-odd streamlines that go on into the room as jets, where every bit of air was 1/16 .. 1 of a while earlier
   (for the haze), and the temperature, pressure and turning rate at every place. In Git, so the scene needs neither step.
3. `lib/air.js` draws it: ribbons that run along the streamlines (vertex texture), six whole streamlines with pulses, a ray-marched haze, the round
   cross-section with its six rings (`buildDisc`), a parcel of air, streams in any pipe (`buildStream`).
4. `lib/rig.js` (tube, slotted ring, plates, cone, frost, dial), `lib/sets.js` (mixer, milling, whirlpool), `lib/fx.js` (drops, steam, trail, mist),
   `lib/studio.js` (workshop, terrazzo bench).

## Decisions
- **The numbers on screen are a maker's, not the simulation's** (EXAIR: 100 psig, 80 % cold: 54 F below, 191 F above; from 21 °C that is -9 and 127 °C). The
  simulated tube is short and coarse, and splits less.
- A few hundred streaks and six strong lines read as a whirl; 5,000 streaks merged into fog.
- See-through things leave no depth, so the lens blur smeared the inside of the tube: every ribbon has a twin that writes only its depth, drawn last.
- The views from above have forest green under the ivory streaks; on black the film's middle 17 s looked black and white.
- Coverage above 1 (`a * uCov` with brightness 2) subtracts what lies behind and leaves white patches with black edges: clamp it.
- Seven frames of the first render had a pale line for one frame each (a triangle of the cut-off glass tube, seen edge-on): found with `tools/glint.py`, fixed in
  `glassMat`, and only those frames rendered again (`tools/patch_frames.py`).
- The last frames get extra bits in `assemble.py` (`zones`), or the loop shows a jump in sharpness that the render doesn't have.
- Shots with nearly the same framing were joined into one take (squeeze + slip, layers + rubbing + handon).
- Captions wider than 940 px shrink to fit (`g.k` in `lib/type.js`).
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

## Measurements (2026-12-28)
4285 frames in 153.6 min with 4 workers. `verify.py`: ALL OK. -14.0 LUFS, true peak -3.5 dBTP; captioned film 92.5 MB. Black or frozen frames: 0; jumps that aren't
cuts: none (a drop that lands at 8.9 s is meant); one-frame lines left: 0; flash check worst 7 % of the picture. Loop: a step of 1.94 against ordinary ones of
1.26 and 1.13. The sound was checked by measurement only, nobody has listened to it.
