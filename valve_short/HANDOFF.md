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

## Simplified or exaggerated (also in upload.md)
The order of the problems is a teaching order. The simulation is flat (two-dimensional). The flap wears out in seconds. The patent sheet is
redrawn from the film's valve. The phone cooler was a prototype shown in 2021. One valve and one piston stand for the laboratory's loop of
several valves. Sources were read through search summaries, since the pages couldn't be opened from the session.
