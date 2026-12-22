# Tacoma Narrows Short: handoff

**Hook:** "Everyone says resonance tore this bridge apart, but the wind that morning had no rhythm at all."
Promotes the long video "The Bridge Collapse That Changed Engineering Forever" (link in `renders/final/upload.md`).
Length 70.6 s, 1080 x 1920, 60 fps, loops (the last line "...and yet, to this day," flows into the hook, and the
final shot is back on the old deck where frame 0 starts).

## Story and shots
deck (driver's eye, the road twisting) -> aerial (TACOMA NARROWS BRIDGE, 1940) -> thin (ONLY 8 FT DEEP) -> cars
(GALLOPING GERTIE, 4 MONTHS) -> film / tilt / grow (NOV 7 1940, sepia archive look, the twist grows, RISING / FALLING)
-> swing (resonance = pushing in time: a father pushes his daughter in a 1940 park at dusk) -> section (studio
cutaway, streamlines, swirls ~1/s vs twist ~1 per 4.5 s, 5x FASTER, NOT IN TIME, THE BRIDGE SETS THE BEAT,
SIMPLIFIED) -> collapse (11:02 AM, panels fall, splashes) -> carfall (TUBBY THE DOG) -> new (1950 open truss in
colour, FLUTTER / NOT RESONANCE) -> back (the old deck; FULL STORY ON THE CHANNEL -> in the last 2 s, not spoken).

## Decisions
- No 3D bridge or project for the long video exists in the repo or its archive tags: the bridge was built new
  (`lib/bridge.js`), and the look follows the long video's thumbnail (sepia archive) and the channel banner (navy
  with cyan/purple, used for the studio explainer).
- The 1950 bridge reuses the 1940 towers and cables with a new 33-ft green truss deck (simplified).
- Font: Gelasio Bold (OFL, metric-compatible with Georgia) for overlays, captions and cover, at the user's request
  ("bold, Georgia bold"); colours restrained: ivory text, muted brass for dates, red only for the busted myth.
- People: `human.js` figures with the Tesla hero head: the father has the man's face and moustache; the girl has her
  own face (`buildHead({girl: true})`: round cheeks, small nose and chin, long hair, no stubble or moustache paint).
- Twist clock: 16 twists over the film (period 4.41 s) so the motion loops; the shedding shown 5x faster.
- Music bar locked to the twist clock (32 bars), drums from "stopped" to "and yet", hush under the swing.

## Simplified or exaggerated (also in the delivery message and upload.md)
Steady wind (really a fairly even 38-42 mph blow with gusts); "about five times faster" is an estimate; the
flutter mechanism is left for the long video; twist size and speed stylised; streamlines labelled SIMPLIFIED.

## Measurements
- 4236 frames, 70.600 s, 1080 x 1920, 60 fps; render 57 min on 3 workers (ss 1.5; the section and collapse shots
  are the slowest, ~0.4 frames/s per worker).
- Master -14.0 LUFS integrated, true peak -3.8 dBTP. SRT text = the script (212 words).
- Loop seam (last frame vs frame 0) 8.1 levels outside the CTA plate vs 6.5 for an ordinary frame step; the CTA
  plate disappearing on the loop is intended.
- Finals at crf 23 (the sepia film grain made crf 18 156 MB and crf 22 98 MB): captioned 81.0 MB, clean 81.0 MB,
  silent 78.7 MB. The encode was run by hand after `tools.assemble` mixed and mastered (its crf ladder is now
  18/20/22/23/24).
