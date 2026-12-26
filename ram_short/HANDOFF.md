# Ram Short: handoff

**Hook:** "This pump pushes water up a mountain with no motor, no fuel and no electricity, and it was built one problem at a time."
72.43 s (4346 frames), 1080 x 1920, 60 fps, loops: the last shot (the pump through the seasons, a hundred years) and the hook are one take: camera,
beat of the pump, clouds and water on one clock (u = t in the hook, u = t - D at the end).

The user asked for the working of the hydraulic ram pump told as engineering, solving one problem and then the next, on a mountain
stream, with no people, no formulas and no derivations. Their two reference pictures set the machine's layout: green enamel, brass
bands, the air dome on the left, the waste valve with its yoke and weight on the right, a stone plinth, and a hatched cutaway.

## Story and shots
hero (up the pipe to the tank, +35 m) -> nomotor, nofuel, noelec -> apart (6 PROBLEMS, 6 FIXES) ->
1. level (IT WON'T CLIMB PAST ITS START) -> intake, race, slam (LET IT RACE, THEN SLAM IT)
2. stop (NOWHERE TO GO), spike (PRESSURE SPIKES), pipes (BANG!) -> second, throw (ADD A SECOND PIPE)
3. fall (IT FALLS BACK DOWN) -> valve, snap, ratchet (ADD A ONE-WAY VALVE, EVERY BANG LIFTS IT HIGHER)
4. jerks (VIOLENT JERKS) -> domein, spring, smooth (TRAP AIR IN A DOME)
5. allday (WHO WORKS THE TAP?) -> balloon (1796), fit, drag, drop (IT SHUTS ITSELF, AND FALLS OPEN AGAIN)
6. eaten (THE AIR GETS EATEN) -> hole, sip (ADD A TINY HOLE)
-> spill (nine drops of ten), tenth (1 IN 10 REACHES THE TOP) -> two (ONLY 2 MOVING PARTS) -> years (100+ YEARS).

## How it works
- **The machine** (`tools/castings.py` -> `assets/ram/`, `lib/ram.js`): every casting is one signed-distance function, meshed once and
  also baked as a 2D section, so `ram.setCut()` opens any part with a hatched cut face that always fits. `tools/castings.py dist`
  rewrites only the water's distance maps.
- **The water inside** (`lib/flow.js`): 2D potential-flow fields solved for each stage of the machine and mixed by the simulation; the
  pattern and 420 bubbles ride on them. Pressure is crimson behind a white front.
- **The motion** (`lib/sim.js`): the tap's strokes (`SLAMS` in `tools/export.py`), then the pump by itself, one beat = one unit of a
  beat clock (.62 the waste valve slams, .62 to .80 water goes up, .80 to .90 recoil). `tools/sfx.py` places its slams on the same clock.
- **Water outside** (`lib/streams.js`, `lib/drops.js`): jets as swept ribbons of water with ballistic rings, plus drops.
- **The world** (`lib/world.js`): one hillside with a real stream bed, pool, plinth, pipes, spruces, grass, tank, chalets, snow (`uSnow`), and
  a far range from real relief (`tools/range.py`, the Jungfrau). `lib/pipe.js`: pipes that open along any stretch. `lib/balloon.js`,
  `lib/house.js` (old pipes on a kitchen wall).
- `bash tools/look.sh out.png t...`: stills at any times on one sheet in about 40 s. `tools/framesheet.py`: the preview's frames while it renders.

## Decisions
- Shots redone after the first full pass: the pressure front is one line in pipe and body (it flashed purple), in `stop` it climbs the pipe
  with the camera (`upPipe`), and `domein` opens with solid cut faces and runs on into `spring` as one take.
- White Gelasio Bold on crimson plaques; "PROBLEM n" above every new problem, so the structure can be read without sound.
- Music: alpine workshop in G (zither, plucked bass, short strings, wooden clockwork, horn). It gains a layer when the pump gains a
  part, and its bar lines sit on the pump's slams at the loop point.
- Hooks not used: "In 1796 a balloon pioneer built a pump that runs on nothing but falling water, and some of them are still beating today."
  and "The bang you hear in old pipes is strong enough to push water up a mountain."

## Simplified or exaggerated (also in upload.md)
The order of the problems is the logical one: Whitehurst's hand-worked machine (1772) had the tap, one-way valve and air vessel
together, Montgolfier's self-acting valve came in 1796 (some say 1797-98), and the snifter hole later. "A tenth" is for a 5 m fall and a 35 m
lift. The pipe is drawn thicker in one shot (labelled), slow motion and time-lapse are labelled, pressure is coloured. Every source was read
through search summaries, since the pages couldn't be opened from the session.

## Measurements
- `ram_short.mp4` (captioned) and `ram_short_clean.mp4`: H.264 1080 x 1920, 60 fps, 4346 frames, 72.433 s, AAC 48 kHz, 91.7 MB each.
- Loudness -13.9 LUFS; true peak -4.5 dBTP in the master, -3.5 dBFS after AAC. Sound was checked by measurement only.
- `tools.scan` on the captioned final: 0 black, 0 frozen. The jumps it lists that are not cuts are the slams, where the water changes colour,
  and the drop counter at 60.9 s. Loop seam 1.34 against an ordinary step of 1.06.
- SRT text equals the script (228 words). `facts.md`: ALL PASS.
