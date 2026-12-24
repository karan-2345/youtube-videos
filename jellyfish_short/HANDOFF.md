# Jellyfish Short: handoff

**Hook (given by the user, word for word):** "This tiny jellyfish can return to an earlier stage of its life."
Length 71.9 s, 1080 x 1920, 60 fps, loops: the last line ("But while almost every other animal can only grow older,")
runs into the first, while the jellyfish that swims back over the reef is already the one in frame 0.

## Story and shots
turn (the promise in four seconds: jellyfish, ball, polyp; IT CAN GROW YOUNG AGAIN) -> nailcu (on a little fingernail:
UNDER 5 mm) -> three (HURT, STARVING, OLD) -> again (IT STARTS OVER ring) -> flutter (A BUTTERFLY IN REVERSE) ->
stalk1, grow (MOST JELLYFISH: the marker runs POLYP, YOUNG, ADULT, DEATH) -> sink, curl, root (THIS ONE: the marker runs
back, DAY 1-3) -> inball (MUSCLE CELL, NERVE CELL, TRANSDIFFERENTIATION) -> copy (IDENTICAL COPIES) -> dish (Shirahama,
ten tally strokes) -> wild1 (EATEN) -> sick (ILL) -> home (back to frame 0).

## How it works
- `lib/medusa.js`: the jellyfish. Bell, stomach and velum are posed on the CPU from a state `S` (contraction, fold, clover,
  ball, wrinkle, wound...), and the tentacles are simulated once per clip (240 steps/s) and played back at any time, so
  frames can be rendered in any order. `keep(medusa, { name: [pose, t0, t1, opts] })` and `m.use(name)` hold several clips.
- The hook and the last shot are one take: hero, water and camera run on u = t - D in `home` and u = t in `turn`.
- `lib/reef.js`: rock, turf, polyps with buds (`Tubes`, `Colony`). `lib/water.js`: sea, light shafts, marine snow.
  `lib/cells.js`: glassy cells, a striped muscle cell that rounds up and grows into a nerve cell. `lib/dish.js`: lab bench with
  a magnifier and a tally card. `lib/fish.js`: a fish with a jaw. `lib/finger.js`, `lib/butterfly.js`.
- Test bench: `Q="scene=TestSet&set=cells|dish|fish|finger|butterfly&x=&y=&z=" node tools/capture.js stills 0`.
- `tools/quickview.py 6`: the whole film small and fast in 4 processes; `tools/quickview.py sheet t0 t1` lays it out.
  `tools/look.py`: stills side by side with the caption band. `tools/tips.sh t...`: how far tentacle tips move per frame.

## Decisions
- Colours are ivory, brown, amber and a dark, warm-lit sea; all type is Gelasio Bold (Georgia's metrics), at the user's
  request: no Inter, no indigo, cyan or yellow.
- The tentacle simulation is "follow the leader": without taking the chain's pull off the node before it (`ftl` = 0.9)
  the tips buzzed 1-2 mm a frame. It only showed as fans in the motion blur; `tools/tips.sh` measures it.
- The tune is played forwards for "most jellyfish" and note for note backwards for "this one".

## Simplified or exaggerated (also in upload.md)
Egg and larva are left out; cells changing jobs in the ball is inferred (the script says "seem" and "could"); Kubota's
animal was a Turritopsis from Okinawa; time-lapse shots are labelled; the jellyfish on the nail, the fish and the
butterfly are staged; colours are approximate. Every source was read through search summaries, since the pages couldn't be
opened from the session.

## Measurements
- 4315 frames, 71.92 s, 1080 x 1920, 60 fps. Full render 78 min on 4 cores (4 workers); fixed pieces redone afterwards.
- `tools.scan`: no black or frozen frames, no jumps that are not cuts; loop seam 2.58 against 2.47 for an ordinary step.
- Captioned mp4: -13.9 LUFS, true peak -3.5 dBTP, 92.0 MB (clean version 92.0 MB). SRT text = the script (215 words).
- The sharpest sample steps in the mix are the voice's "s" sounds, level with the four Shorts before it. Nobody has listened
  to the mix: it was checked by measurement only.

## Fixed after the first full render
- The bite: the jellyfish shrank to 0.16 in view of the camera; now it is pulled deep into the mouth at 0.32 and the jaws shut
  on it. Its tentacles are hidden once they are behind the cheek (they poked out under the jaw), with 14 blur samples there.
- The butterfly's wings beat three times (`wingOpen`), then hold open on "torn wing"; the flap sounds sit on the beats.
- The polyp's tentacles crossed "DAY 3": wider, lower framing in `root`.
