# Vortex ring Short: handoff

**Hook:** "This ring is made of nothing but water, and it's flying through more water, so why doesn't it just fall apart?"
70.73 s (4244 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (`heroCam(u)`, u = t in the hook, u = t - D at the end).

The user asked for pure fluid mechanics: an almost impossible first picture, then every mystery solved in turn (the push, the fast middle and the
still edge, the shear layer rolling up in cross-section, the section becoming a 3D ring, spin and travel at once, old age and breakup, bubble rings
and smoke rings). No people, no weapons, no equations, and never a solid torus pretending to be fluid.

## Story and shots
hero (JUST WATER), swirl (WHY DOESN'T IT FALL APART?) -> tube (ONE ROUND OPENING), pulse (ONE QUICK PUSH) -> race (FAST), scrape (FAST / STILL, THE EDGE
SCRAPES PAST) -> slice (SLICED OPEN, SLOW MOTION) -> curl (HELD BACK... CURLS OVER... ROLLS UP), wrap (WRAPS STILL WATER IN) -> sweep (TWO WHIRLS -> ONE
RING) -> drop (IT SPINS), glide (...AND GLIDES) -> engine (SPIN IS THE ENGINE, EACH SIDE CARRIES THE OTHER) -> wheel (ROLLS LIKE A WHEEL) -> long ->
swallow (IT SWALLOWS STILL WATER), old (IT GROWS... SLOWS DOWN...), wobble (WOBBLES... UNRAVELS) -> bubble, smoke, etna -> last (WATER THAT KEEPS TURNING).

Colours: crimson is water that came out of the tube, white is water that was standing still round the opening (or a thread to show the motion).

## How it works (nothing is a torus; every ring is the solved flow)
1. `python3 -m tools.ring2d` solves the push, the roll-up and the ring's life (axisymmetric Navier-Stokes, tube bore = 1, piston speed = 1, Re 2600,
   a push 2.15 bores long) -> `renders/cache/ring/vel_*.npy`, one moment every 1/40.
2. `python3 -m tools.ringmap track | maps | threads | tracers | drops`: where the core is, flow maps (where each bit of water came from), the threads'
   maps (dashes let in twice, taking turns), 9,000 drifting specks, a few marked drops and the speed across the lip.
3. `python3 -m tools.dyelines 0 110 205 318 378 652`: the dye of the cross-sections, drawn from its own edges (see below).
4. `python3 -m tools.ring3d run`, then `dye N t0 t1`: the same ring in full 3D (192^3 pseudo-spectral) with small unevenness, until waves grow
   round it and it breaks up; its dye is carried on a 256^3 grid.
5. `python3 -m tools.measure` -> `assets/ring_facts.json`, read by `config/facts.py`.
- `lib/ring.js` marches rays through that water (volume, sheet of light, knife). `lib/water.js`: open water with light shafts and specks.
  `lib/tube.js`, `lib/bubble.js` (toroidal bubble), `lib/etna.js` (real relief), `lib/marks.js` (drops, trails, arrows of constant screen width).

All of `renders/cache` is remade by these commands (about 1.5 h); it isn't in Git.

## Decisions
- **Nothing is a solid ring.** The ring's body, its threads and its specks all follow the solved flow. The outline is soft and the streaks see-through, because
  sharper dye and a ragged edge read as fur ("feather boa") at Short size.
- **The cross-sections use the dye's own edges** (`tools/dyelines.py`): the border between crimson and clear water is a line carried forwards by the flow, gaining
  points where it stretches, and filled exactly. The flow map alone (trace each pixel back) turned dotted once the spiral had wound more than about ten times.
- **The breakup** needs half the time step of the calm part (1/320) and a drain at the smallest eddies; at 1/160 it blew up. Its dye is carried on a 256^3
  grid that is read anew only once per unit of time, so it hardly smears.
- Rays skip empty and cut-away water in whole steps, so each keeps its own random offset (else stacked slices show). Skipping the cut-away water took
  the close section shots from 31 to 5 s a frame.
- Trails of the specks have 15 points (7 looked angular near the core, where the water turns fastest).
- Music in A major loses its beat when the ring wobbles; the lowest sounds are the turning water itself, on the ring's clock.
- Other hooks that would fit: "You can push a ring of water across a pool, and it will hold together all the way." /
  "Dolphins, volcanoes and a drop of ink all make the same impossible ring."

## Simplified or exaggerated (also in upload.md and facts.md)
- The young ring is solved as perfectly round (axisymmetric), with a one or two per cent wobble in shape added; the breakup is a separate full 3D run, at a somewhat higher
  speed and with a small unevenness given at the start.
- The white threads on the ring are dashes of dye let in again and again so that the motion stays visible; dye let in once would be smeared even.
- The roll-up is slow motion, the ring's old age is time-lapse. The two big arrows of EACH SIDE CARRIES THE OTHER stand for a push that every part of the
  ring gives every other part.
- The wheel is a comparison: there is little rubbing at the rim, not none.
- Etna: real relief (AWS Terrain Tiles), but the vent is modelled and the rings are bigger than life; they are mostly water vapour.

## Measurements (final export, 2026-12-27)
- 4,244 frames, 70.733 s, 1080 x 1920, 60 fps, H.264 + AAC 48 kHz; captioned 76.4 MB, clean 75.7 MB, silent 73.2 MB.
- Master -14.0 LUFS, true peak -3.5 dBTP. SRT text equals the script. Facts: 14 claims, ALL PASS.
- `tools.scan`: no black or frozen frames, no jumps that aren't cuts, loop seam 1.43 (an ordinary step there: 1.43). `tools/flash.py`: 0 %, OK.
- The jump `tools/pops.py` reports at 18.8 s is meant: the slice passes through the tube's glass wall and then into the bore.
- Full render about 3 h with 4 workers (the first hour of it beside the breakup's dye run).

## Late fixes
- The light shafts ran on the film's clock, so the loop seam jumped (10.8 against 1.4): in the last shot they run on t - D, like everything else.
- The breakup's first dye was a round tube, which filled the hole within one turn and looked like a candy cane. It now lies along the ring's own streamlines, with
  fine threads under a soft skin. Its picture per frame is one stored map (`Math.round`): blending two maps printed ladders.
- The sound was checked by measurement only, not by ear.
