# Rattleback Short: handoff

**Hook:** "This stone refuses to spin clockwise, so it stops, shakes and turns itself around."
64.85 s (3891 frames), 1080 x 1920, 60 fps, 207 words. It loops through the sentence: "...but only ever one way, because" -> "This stone refuses...".

This is the second version. The first (40 s, 104 words, from a pasted brief) had good pictures, but its script read as separate captions: "no connection
between sentences, no prepositions". The user asked for the storytelling of `ram_short` and `seedvault_short`, at the usual length: so one connected story, in which
we build the stone ourselves in three tries, each one failing in a way that leads to the next.

## Story and shots (`tools/export.py`, `shots()`, 26 shots)
- hook, halt, turn: clockwise, stops on the word "stops", shakes, comes back. both, smooth: the other way it just keeps going.
- tray, celt, desk, dive: stone axes in a museum tray, one spins and turns back; the paper of 1896 draws itself; under the axe, where the rings of the base show.
- First try, flat (build1, scrape). Second try, round (swell, spins, never1). Third try, twisted (skew, apart).
- boat, nudge, always1: each rock makes the table push sideways, and always the same way round. drain, pound: spin turns into rocking (two bars).
- halt2, alive, again: spin gone, still rocking, turned round. title, tap: its name, and a copper bead that taps one end.

## How it works
1. `python3 tools/rattle.py runs` simulates four shapes (the stone, the same with an untwisted base, a flat one, an axe) and writes `assets/sim` (nine recordings at 480 Hz, three
   meshes, the grains). `check` tests them. `hook_tilt()` solves the hook's small disturbance so that the stone stands still on the word "stops": after a new voice, run `runs` again.
2. Each stone is one implicit solid. The same function gives mass, inertia, contact (Python), shadow, reflection and shape (GLSL, `lib/stone.js`) and the mesh that changes from
   flat to round to twisted (`lib/shape.js`), so they can't disagree.
3. Everything that moves reads the recording: pose, push arrow, bars, bead, and the sound (`stone_track` in `tools/sfx.py`).
4. `run` in `export.py` maps film time to simulation time in every shot (that is the slow motion, always labelled).

Order: facts, tts, `tools/rattle.py runs`, export, `tools.render_shots 4`, `tools.typelayer`, `tools.assemble`, `tools.cover`, `tools/verify.py`.

## Measured
- Simulation (`rattle.py check`, ALL OK): half the time step changes the heading by at most 0.23 degrees in 4 s; it sinks in at most 6 micrometres; energy never rises. With an untwisted base,
  rocking just as hard, it never reverses; the mirror image reverses from the opposite spin; 17 half rocks from rest and 19 around the stop all turn it the same way.
- Finished files (`tools/verify.py`, ALL OK): 3891 frames, 64.85 s; -14.0 LUFS, true peak -4.0 dBTP; captions 207 of 207 words, the same as the script; 45.9 MB captioned, 42.7 MB clean,
  40.6 MB silent. `tools.scan`: no black or frozen frames, no jumps but the cuts; loop seam 0.58 against 2.87 for an ordinary step there. `tools/flash.py`: 2 % of the picture at worst (limit 25 %).
  `tools/pops.py` lists only real motion (fast rocking, the window's reflection sweeping over the glass plate, the bead).
- Sound (`tools/mixcheck.py`): voice -22.2 LUFS in the mix, effects about 8 dB and music about 16 dB under it. Measured only; nobody has listened to it here.
- The render took 139 minutes with 4 workers.

## Decisions
- "Refuses" is a figure of speech, explained in `facts.md`. The narration never says that energy or angular momentum of the stone alone is kept.
- Only the sideways part of the friction is drawn, because that is the part that turns the stone.
- "Some prehistoric stone axes do the same thing" rests on secondary sources (Linda Hall Library, Iowa's demonstration page, the title of Walker's paper of 1895); 1896 is the first satisfactory analysis.
- The 1896 page is an illustration with our own words, not a facsimile: it says "page re-created" on screen.
- The window's mirror direction lies at camera azimuth about -39 degrees: from there the reflection washes out the copper marker.
- Sources were read through search summaries (the pages are not on the cloud session's network list).
