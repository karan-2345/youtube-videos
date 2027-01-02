# The artificial muscle (McKibben): handoff

**Hook (ours):** "Pump air into this tube and it pulls itself shorter, like a muscle, hard enough to lift a car engine." Runners-up: "Blow up a balloon and it gets bigger, but blow air
into this tube and it gets shorter ..." and "This tube is nothing but rubber, thread and air, yet it can lift a car engine ...".
69.37 s (4162 frames), 1080 x 1920, 60 fps, loops: the last shot and the hook are one take (u = t, and u = t - D), the robot's own gripper opens the valve just before the seam, and the
sentence runs over it ("... and it all starts when you" -> "Pump air into this tube ...").

## Story and shots
hook -> motor (exploded), **PROBLEM 1 motors are stiff and heavy** stiff (a steel ball bounces off), flesh -> hose, **PROBLEM 2 rubber only swells** bulge, stays -> **PROBLEM 3 how can swelling
pull?** braider, spiral, thread (rubber against thread), swing, diamond (the heart of the film), quarter (side by side), inside (cut open) -> bolt, rise, limp, **PROBLEM 4 it can't push** push,
second, body, both -> robot (three pairs fly home), bump (the same steel ball, and this arm gives way), last.

Colour: crimson is the rubber that pulls (and the flesh it copies), blue the threads we follow, white streaks compressed air. Everything else is a quiet neutral.

## How it works
- `lib/braid.js`, `buildMuscle`: **every thread is a strip of yarn whose place is fixed by how far along the thread you are**, not along the tube. It turns k = sin(21 deg) / r0 radians per unit
  of its own length; where the tube is wide, more of each unit goes into going round and less is left for going along, so the muscle shortens by exactly what the threads dictate.
  Nothing is scaled. 25 % shorter means threads at 45.6 degrees and 1.99 times wider, as on Festo's 40 mm muscle (40 -> 80 mm). The same table can follow any centre line (limp, buckled), take a
  length instead of a contraction (`len`), let a front of air run down it (`front`), be cut open (`cut`) and turn single threads blue (`hi`). `buildEnd` crimps a fitting on it, `buildAir` draws air.
- `lib/braider.js`: a maypole braider whose 40 bobbins, ring and sleeve all follow from one number, how much thread has been laid, so the weave in the picture really comes off those bobbins.
- `lib/joint.js`, `lib/robot.js`: the muscles' lengths follow from the joints' angles through pulleys and cables; nothing is keyed by hand.
- `lib/sets.js` (bare rubber, macro with the measured diamond, rubber against thread, twins, cutaway, push bench), `lib/motor.js` (motor with planetary gears, stiff arm, ball), `lib/engine.js`
  (four-cylinder engine), `lib/flesh.js` (upper arm with biceps and triceps), `lib/hall.js` (the hall), `lib/rig.js` (the hook), `lib/marks.js` (arrows and outlines that write depth).
- Sound: `tools/sfx.py` (air in, inside and out, threads that creak, the braider's bobbins, one ball that clacks and one that thumps), `tools/music.py` (F major, a reed organ that breathes once a
  bar, two marimbas that cross like the two families of threads, clarinet and cello that take turns like the two muscles).

## Decisions
- **Lift a car engine:** Festo's 40 mm muscle at 6 bar has about 2160 N left after 16 %, an engine of 150 kg needs 1472 N. The muscle in the hook is drawn 68 mm wide at rest, so it is on the safe side.
- **"Up to a quarter"** is the maker's limit; the geometry alone would stop at 38 %.
- The script says McKibben wraps the tube in the 1950s, not that he was the first: his design drew on an older German one (named in upload.md).
- "The compressed air does the work" is said aloud, so nothing looks like free energy.

## Simplified or exaggerated (also in upload.md and facts.md)
- The air is drawn as white streaks (on screen) and fills the muscle more slowly than in reality. The engine's sling hangs slack first.
- The robot arm is our own design. Air muscles are harder to control precisely than motors, and the pull fades as they shorten (upload.md, not in the film).
- The sources were read through search summaries; the pages themselves couldn't be opened from the cloud session.

## Measurements
- Full render 119 min with 4 workers (4162 frames); about 120 frames were rendered again afterwards with `tools/patch_frames.py`: one pale flash of the wall (frame 367, a wall made of two triangles),
  the moments the muscle goes slack (it used to bend in a single frame), and the shot with the 5 kg weight (its lettering lay under the captions).
- Picture: no black or frozen frame, no jump that isn't a cut, the loop seam moves as much as any ordinary frame (13.3 against 12.9), flashes cover at most 5 % of the picture, no single frame that
  differs from both its neighbours.
- Colour: a light grade (`GRADE` in `config/style.py`, 1.18 times the colour and slightly lighter middle tones) over the picture, not the lettering.
- Sound: -14.0 LUFS, true peak -3.3 dBTP in the finished file. Checked by measurement only, not by ear.
