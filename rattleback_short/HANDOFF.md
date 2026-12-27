# Rattleback Short: handoff

**Hook (the user's words):** "This stone can reverse its own spin. Watch closely."
40.05 s (2403 frames), 1080 x 1920, 60 fps, 104 words. It loops: the last shot's camera and stone meet the hook's first frame.

The brief: 35 to 45 s, premium, dark polished stone on a warm stone table, most effort in the first 2-3 seconds, real rigid-body motion, no formulas, no
people, a Georgia-like bold serif (Gelasio Bold) in warm white with one accent, name only after the strange behaviour, notes for YouTube, Instagram and Facebook.

## Story and shots (`tools/export.py`, `shots()`)
hook (top-down: clockwise, rocks, stops at 1.82 s of the run, anticlockwise) -> both (two identical stones, one spun each way: only one turns back) -> under
(from below through a glass plate: height rings of the bowl, then the stone goes see-through and the base's axis and the weight's axis show 5.3 degrees) ->
wrong, contact (macro of the contact point, friction arrow) -> rock -> drain (two bars: spin and rocking) -> still (the stop) -> back -> name (RATTLEBACK;
a copper bead taps one end and the stone starts to turn).

## How it works
1. `python3 tools/rattle.py runs` simulates the stone and writes `assets/sim` (wrong, right, glass, tap at 480 Hz, the mesh, the grains). `check` tests it.
2. The stone is one implicit solid. The same function gives mass, inertia, contact (Python) and shadow, reflection and shape (GLSL, `lib/stone.js`), so they can't disagree.
3. Everything that moves reads the recording: pose, friction arrow, bars, bead, and the sound (`stone_track` in `tools/sfx.py`: contact speed gives the slide, load peaks give the rock).
4. `run` in `export.py` maps film time to simulation time in every shot (that is the slow motion).

Order: facts, tts, export, `tools/rattle.py runs`, `tools.render_shots 4`, `tools.typelayer`, `tools.assemble`, `tools.cover`, `tools/verify.py`.

## Measured
- Simulation: half the time step changes the heading by at most 0.15 degrees in 4 s; the stone stays on the table (the bead's tap lifts it 27 micrometres) and sinks
  in at most 6; energy never rises. With an untwisted base it doesn't reverse; the mirror image reverses from the opposite spin.
- Stop at 1.82 s, 61 % of the starting energy is then rocking; the new spin holds at most 38 %. The bead (9 g, 11 cm) gives 1.8 rad/s.

- Finished files: `tools/verify.py` ALL OK (2403 frames, -14.0 LUFS, true peak -3.9 dBTP, 27 MB); flash check 2 % at worst (limit 25 %); loop seam 0.62 against an ordinary step of 2.62.
  `pops.py` lists the window glint crossing the polished top as it rocks (hook, still) and the bead tap: all meant.

## Decisions
- The narration never says energy or angular momentum of the stone alone is kept. Friction and the table's push are what turn it round.
- "Only when spun in one direction" is true for this stone and most others; the weak second reversal of some is in `upload.md`, not in the film.
- The window's mirror direction lies at camera azimuth about -39 degrees: from there the reflection washes out the copper marker, so no camera looks from there.
- The bead's tap runs at 0.4 x speed, or it is over in two frames.
- Sources were read through search summaries (the pages are not on the cloud session's network list).
