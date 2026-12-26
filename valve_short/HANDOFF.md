# Valve Short: handoff

**Hook:** "Tesla invented a valve with no moving parts, just twisted loops that let water race one way and fight it the other."
69.27 s (4156 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (`heroCam(u)`, u = t in the hook, u = t - D at the end),
and the water in both is one piece of one recording (`fwd`).

The user asked for the working of Tesla's valve told like the ram pump: solve one problem, then the next one turns up. No people, no
faces, no formulas. The hook starts with the caption of their idea card.

## Story and shots
hero (NO MOVING PARTS), loops, twin (ONE WAY: IT RACES / THE OTHER: IT FIGHTS) ->
1. flapin, slam, worn (THE FLAP WEARS OUT, SLAM!, ...AND LEAKS) -> throw
2. empty (IT RUNS BACK JUST AS EASILY)
3. fins, both (WALLS SLOW BOTH WAYS) -> open (KEEP THE MIDDLE OPEN), carve (CARVE A LOOP) -> past, return, shoot, crash (IT HITS ITSELF)
4. weak (ONE LOOP IS TOO WEAK) -> add (a counter, 2 to 11 LOOPS), eleven, throwback
5. leak (IT STILL LEAKS), twice (ONLY ABOUT 2x AS HARD) -> pulses (SEND IT IN PULSES), pushpull (PUSH: SLIDES AHEAD / PULL: GETS TANGLED UP),
   pump (A SHAKE BECOMES A PUMP)
-> patent (1920), phone (INSIDE A PHONE), last.

Film convention: forwards is always UP, backwards always DOWN; blue with white threads is the ordinary stream, crimson is water that a loop
has turned back.

## How it works
- **The channel** (`tools/valve2d.py`): signed distance fields for the main zigzag and the eleven loops. The simulation, the steel block, the
  milling cutter's path and the patent sheet all read the same plan, so they always fit. `python3 -m tools.flow plan` writes `assets/valve/`.
- **The water** (`tools/lbm.py`, `tools/flow.py`): a 2D lattice-Boltzmann simulation, one recorded sequence per situation (fwd, rev, pipe, finsdown,
  finsup, onefwd, onerev, flap, pulse) in `renders/cache/flow/` (6.5 GB, not in Git). `python3 -m tools.flow run <name>` makes one in 1 to 7 min;
  they must exist before anything can be rendered. White dye, crimson dye, speed and vorticity per frame, plus tracer particles.
- **The block** (`lib/valve.js`): the front face is ray-marched in the fragment shader (depth, glass, walls, water) and writes its depth;
  `uCut` opens the loops one by one along the cutter's path.
- `lib/parts.js`: stand, feed, spout, jar, gauges, shaker, end mill, chips, flap. `lib/sets.js`: patent sheet, phone. `lib/studio.js`: the hall.
- `tools/export.py`: the flap's slams and angle (`slams`, `flap_angle`) and the shaker's clock (`phase`), read by picture, simulation and sound.

## Decisions
- No people and no face: Tesla is only named, and the patent sheet stands for him (the user wanted a face only if it was really needed).
- "Only about twice as hard" is said out loud, although the patent speaks of 200 times: the measured value is the honest one, and it makes problem 5.
- Hooks not used: "This valve has no moving parts, yet water can only race through it one way." and "Tesla's strangest valve has nothing
  inside it that can break."

## Measurements
- Final (captioned): 4156 frames, 69.27 s, 1080 x 1920, 60 fps, H.264 + AAC, 92 MB; a clean version (no captions) beside it. -14.0 LUFS, loudness
  range 1.8 LU, highest true peak -3.5 dBTP. The captions are the script word for word (229 words).
- `tools.scan`: no black frame, no frozen step, no jump that isn't a cut; the loop seam is 2.31 against an ordinary step of 2.28.
  `tools/pops.py`: what is left is cuts, the cutter coming in, the loop counter, the thrown flap and the camera's climb in the pump shot.
  `tools/flash.py`: at most 3 % of the picture flashes. The sound steps by 0.0004 at the loop (up to 0.05 elsewhere nearby).
- Full render: 71 min with 4 workers (2 to 10 s a frame). The nine recordings take about 25 min, four at a time.
- `python3 build.py facts`: ALL PASS.

## Fixed late (worth knowing for the next one)
- White dye let in along a hard edge drew a straight line across the water, in the hook too; only adding dye washed the threads out. Now every
  needle replaces the passing dye gradually (`reach`).
- Things that only showed in the first or last frame of a shot: the phone's pipes poked through its closed back, and the back vanished in one
  frame while still in the picture. Squares in the satin steel came from the coarse environment map. A crease in the flap chamber's water was the
  distance field's ridge (wider `e` in `faceMaterial('flap')`).

## Simplified or exaggerated (also in upload.md)
The order of the problems is a teaching order. The simulation is flat (two-dimensional). The flap wears out in seconds. The patent sheet is
redrawn from the film's valve. The phone cooler was a prototype shown in 2021. One valve and one piston stand for the laboratory's loop of
several valves. Sources were read through search summaries, since the pages couldn't be opened from the session.
