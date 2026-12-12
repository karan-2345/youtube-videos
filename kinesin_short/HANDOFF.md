# HANDOFF: "Tiny walkers" (the kinesin Short)

## Status

**Delivered 2026-12-12** (captioned mp4, `cover.png`, `upload.md` sent; finals committed). The user hasn't said yet
whether it is uploaded.

Measured on `renders/final/kinesin_short.mp4`: 1080 x 1920, 60 fps, 4196 frames, 69.93 s; -14.0 LUFS integrated,
true peak -1.9 dBTP, LRA 2.1 LU; SRT equals the script (200 words); loop seam (exact last frame vs frame 0) 5.9 levels
against 4.9 for an ordinary frame step; master lag against the premix 0. The full render took 1 h 32 min (3 workers,
ss=1.5, 0.76 frames/s). Finals are encoded at crf 20 (crf 18 gave 137 MB, over GitHub's 100 MB limit; `assemble.py`
now re-encodes a step lighter if a file still comes out over 99 MB). The audio was checked by measurement only.

Known and left: the far background tubes show their lattice as hard-edged light and dark blocks (the far version of
the tubulin lattice), most visible on the cover's top tube; softening it would mean re-rendering most of the film.

The user asked for a biology cut-away "on kinesis functions" (kinesis means movement; the protein is kinesin) and
picked it from the biology ideas in `IDEAS.md`. The hook is my own, built on the idea's line.
Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 200 words, 69.9 s)

| Beat | Starts | What happens on screen |
|---|---|---|
| hook | 0.3 s | Inside a cell: a kinesin walks on a microtubule under a huge vesicle ("INSIDE YOUR CELLS / RIGHT NOW"); close on its two heads ("2 LEGS"); a low shot along the track ("TRACK"); the parcel fills the frame ("PARCEL"); it breaks into a burst of fast steps on "a hundred steps a second" ("100 STEPS / EVERY SECOND"). |
| walk | 11.85 s | Close on the heads stepping hand over hand ("KINESIN / A MOTOR PROTEIN", "BACK FOOT PASSES THE FRONT"); a glass human walks beside it in step ("just like yours"); an ATP flies in and docks with a flash ("ATP / 1 MOLECULE OF FUEL PER STEP"); one tubulin dimer lights up with a ruler ("8 nm"). "SHOWN ABOUT 50× SLOWER" stays at the bottom through the walk. |
| cargo | 24.52 s | The vesicle cuts open on its fresh proteins ("VESICLE / PACKED WITH FRESH PROTEINS"); a mitochondrion carried by three kinesins on a neighbouring track cuts open on its cristae ("MITOCHONDRION / THE CELL'S POWER PLANT"). |
| nerve | 32.06 s | The pull-out: the hero walks toward the camera, the camera backs out of the cut end of its nerve fibre to the nerve's cross-section ("INSIDE A NERVE"); a glass human, its nervous system lit; one nerve cell from the spine to the big toe ("ONE NERVE CELL", "CELL BODY", "ABOUT 1 METRE LONG"); the walker slows to a stand and the camera holds on the toe as deliveries arrive ("DELIVERIES"). |
| scale | 40.96 s | The Earth: a glowing trail walks twice round it ("IF A KINESIN WERE YOUR SIZE", "1 METRE = 125 MILLION STEPS", "≈ 2× AROUND THE EARTH"), then three days and nights pass ("DAY 1..3", "FASTEST PARCELS: 2½–4 DAYS"). |
| dynein | 49.11 s | Back in the cell, dynein walks the other way under the hero's track and passes it ("DYNEIN"), with a bag of old parts that cuts open ("WORN-OUT PARTS → RECYCLING"). |
| broken | 55.83 s | A red, faulty kinesin stalls and lets go; vesicles pile up behind it ("FAULTY KINESIN / DELIVERIES PILE UP"); the glass human: the long leg nerve dies back in red from the toe, the walk goes stiff ("THE LONGEST NERVES / SUFFER FIRST", "HEREDITARY SPASTIC PARAPLEGIA · RARE"); healed again on "every step". |
| end | 64.61 s | "So every step you take is built on countless tinier steps": the camera pushes into the calf and dives back into the cell, landing on frame 0. |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): 8 nm steps, one ATP each, about 100 a second; hand over hand
  (Yildiz 2004); microtubules of 13 protofilaments; cargo (vesicles, mitochondria 1-3 um against a 40-60 nm motor);
  the longest axons about 1 m; fast transport 250-400 mm a day; dynein carries autophagosomes back; KIF5A / SPG10 in
  HSP. "Twice around the Earth": 1 m / 8 nm = 125 million steps x 0.64-0.82 m = 2.0-2.6 laps. Web pages could not be
  fetched from the cloud session; every source was read through search summaries (said so in facts.py).
- **Simplified** (in upload.md and the pinned comment): the walk is slowed about 50x (labelled on screen) and tidied up;
  no single kinesin walks a metre (about 100 steps, then teams of motors take over); "much bigger than themselves" is
  true of mitochondria, the smallest vesicles are about the kinesin's size; "a few days" is for the fastest transport;
  KIF5A is one rare cause among 50+ HSP types; molecules are simplified shapes in false colour.
- **Look:** SDF-meshed proteins with bump and rim (`lib/motors.js`, `lib/cargo.js`), an instanced tubulin lattice
  (`lib/cell.js`), a view-space **cutaway corridor** that discards background tubes and filaments between the camera
  and the subject (`setCut`, per-shot radius), a nerve bundle cross-section with myelin rings, the glass human from
  `fat_short` with a nervous system on bone-carried paths (`lib/human.js`), an Earth with clouds, city lights and a
  terminator from Natural Earth land (`lib/earth.js`, `tools/landmap.py`).
- **Clocks:** one step clock drives everything that walks: about 2.0 steps a second, 157 steps over the film (17
  extra in the burst at "hundred"), 140 beats at about 120 bpm, 35 bars. The music's beats fall on the hero's
  footfalls; the glass human walks at the same rate; the tock SFX are on the footfalls.
- **Loop:** the hero's phase and every periodic thing use tau(t) (t in the first half, t - D in the second); the dive
  ends on the hook camera's keys at negative time. Music bars wrap; the reverb and SFX tails wrap onto the start; the
  master's limiter runs on a copy wrapped round by a second each end with its look-ahead delay compensated (it used to
  shift the whole mix 5 ms late and leave silence at the start, a click at the loop).
- **Bugs met:** `n % 2` is negative for negative n in JS (dynein's rings stayed home in the second half); a comment
  insertion swallowed a line (`SETS.cell.add(dynPivot)`), so dynein vanished; the wall built at x 88,000+ (a 1e5 typo)
  broke its noise; a shallow cut through a thick shell drew concentric rings that read as a target (now the cut face
  fades in once the cut is through the membrane); near bokeh points became big "◎" discs (faded under 180 units); the
  foot swings almost a metre a second, so no fixed close-up can hold it (the walker now slows to a stand).

## Files

| Path | What |
|---|---|
| `scenes/3d/Kinesin.js` | the timeline: sets (cell, body, globe), shots, cameras, labels, the step clock |
| `scenes/3d/lib/motors.js` | kinesin (heads, neck linkers, coiled-coil stalk, tail) and dynein (ring of six, stalk, tail), hand-over-hand poses |
| `scenes/3d/lib/cargo.js` | vesicle and autophagosome (cut open, contents), mitochondrion with cristae, ATP |
| `scenes/3d/lib/cell.js` | tubulin lattice, background tubes, wall, nerve bundle cross-section, cytosol, filaments, bokeh, cutaway corridor |
| `scenes/3d/lib/human.js` | the glass human (from `fat_short`'s body.js), nervous system, studio, cameras and labels for body and sick |
| `scenes/3d/lib/earth.js` | the Earth, atmosphere, stars, the trail, days and nights |
| `tools/sfx.py`, `music.py` | footfall tocks, bubbles, chimes, whooshes, the stall, heal; a D major marimba bed with a minor turn for the faulty gene |
