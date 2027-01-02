# Trompe Short: handoff

**Hook (the user's, word for word):** "What if I told you that falling water can compress air without a motor or a single moving part?"
66.55 s (3993 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one dive into the bell mouth of the pipe (camera, water and bubbles on u = t in the
hook, u = t - D at the end). The script's last words, "ask them," run into "What if I told you...".

The user asked for a Short "same as" the ram pump, magnetic gears, Tesla valve and vortex tube films: problem by problem, the viewer invents the machine, a realistic
installation in nature, see-through pipes, air that is visibly squeezed, underground works, a camera that follows the water, rich but not neon colours, no unneeded
people, and satisfying water and air sounds.

## Story and shots
dive (the whole machine in one fall: pool, pipe, chamber) -> nomotor, noparts (NO MOTOR, NO MOVING PARTS) ->
1. piston (AIR WON'T SQUEEZE ITSELF) -> river (TRY A RIVER), pipe, tubes (IT SUCKS IN AIR), breaks
2. rise (BUBBLES FLOAT BACK UP) -> faster (MAKE IT FALL FASTER), deeper, one (DEPTH and SIZE count down beside one bubble)
3. stuck (STUCK IN THE WATER) -> carve (CARVE A CHAMBER), slows, gather (THE AIR GATHERS)
4. wayout (NO WAY OUT) -> climb (A SECOND SHAFT), weight (ITS WEIGHT KEEPS THE AIR SQUEEZED)
-> valve, drill, mines (YEAR 1910 to 1981, RAGGED CHUTES) -> notfree (NOT FREE ENERGY), pays (THIS DROP PAYS) -> deep (A FALLING RIVER, A VERY DEEP SHAFT),
few (FEWER THAN 20 EVER BUILT) -> switch (the piston compressor starts up) -> last.

## How it works
- **One plan** (`lib/plan.js`): every level, radius and the river bed in metres. Landscape, cut face, bubbles and sound all read it.
- **The cut** (`lib/section.js`): one sheet at z = c. Where it meets rock it is strata, concrete and hatched steel; where it meets a hole it follows a ray to the wall
  behind, through water or air. Chamber, passage and second shaft grow by uniforms (`uCh`, `uPas`, `uRis`), so the machine is dug on screen. It writes depth, so bubbles
  and ironwork sit inside the holes.
- **The air** (`lib/bubbles.js`): every bubble is a function of time alone. It falls with the water minus its own rise, shrinks by Boyle's law (the width by the cube root)
  and turns from white to crimson with the pressure; in the chamber it drifts out, rises and joins the air under the roof.
- **The place** (`lib/world.js`, `lib/nature.js`): `spiralpump_short`'s hillside rebuilt round a river, a pool, a five-metre fall and a gorge; spruces, golden larches, snow.
- **Ironwork** (`lib/rig.js`: glass pipe, ring of air tubes, cone, air main with valve; `lib/comp.js`: a piston compressor cut open; `lib/works.js`: a rock drill cut
  open, timber headframes with a pipeline).
- **Sound**: water, tubes that suck, bubbles whose pitch rises as they shrink, cavern drips, the valve's jet, the drill. Music: E flat major, a falling piano (water)
  against a rising marimba (air), intervals that close up while the one bubble is squeezed.

## Decisions
- Blue is water, white is free air, crimson is squeezed air (and the drop that pays for it). Everything else keeps its own quiet colour.
- The mines really were near Cobalt, Ontario; the headframes here are typical ones, not copies. The plant itself (Ragged Chutes) is named on screen.

## Simplified or exaggerated (also in upload.md)
The valve and the drill that use the air do move; the compressor itself has no moving part. The order of the problems is the logical one. Our shaft is 43 m deep and our
pressure close to that of the first big plant (Magog, 1896, 52 psi); Ragged Chutes went down 107 m. The one bubble is drawn bigger (labelled), SIZE is its volume, and the
hook's dive runs faster than the water. "Fewer than twenty" counts the big plants of 1896 to about 1929 (lists give 17 or 18). Every source was read through search
summaries, since the pages couldn't be opened from the session.

## Measurements (2027-01-01, the delivered film)
- 3993 frames, no black or frozen ones; loop seam 4.10 against 4.07 for an ordinary step there.
- Flashing: worst 8 % of the picture (limit 25 %). Before `uRush` the two fast runs past the rock layers came to 32 and 40 %.
- Colour: 28 % coloured (limit 30), backdrop 16 % (22), three or more colours 0 % (10).
- Sound: -13.9 LUFS, true peak -3.8 dBTP; water and air 6.5 LU under the voice and spread round the listener (`wide()`), music 10 LU under.
- `tools/scan.py` lists jumps between 48 and 52 s: the seasons going by over the mines, as meant.
- Cost: about 10 to 16 s a frame for the landscape shots with 4 workers, 3 to 5 s underground; the whole render takes about 3 hours.

## Corrected after the first full render (don't bring these back)
- Everything that turns up has to grow or arrive: the concrete collar (`uBell`), the white of the whirl (`uFun`), the air tubes (they come from above the frame) and the cone and
  hangers (`rig.deep.userData.grow`) each appeared in one frame.
- The pool's water, the funnel and the hole in the river open on one value (`uFun`), or the pool looks empty for a third of a second.
- SIZE on screen follows one atmosphere more every 10 m, so 1/5 comes with 40 m and has time to be read.
- Foam and ripples on the river follow a slope that is blended from one reach to the next, or a line crosses the water.
