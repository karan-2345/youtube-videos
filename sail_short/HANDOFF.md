# HANDOFF: "This light is secretly braking a spaceship at 75% light speed" (the light-sail Short)

## Status

**Delivered 2026-12-03.** `renders/final/sail_short.mp4` (captioned), `sail_short_clean.mp4`, `cover.png`, `upload.md`,
`captions/sail_short.srt`. Measurements are at the bottom of this file.

The user gave the topic and the hook, used word for word: "Lasers are supposed to push this sail to the stars. At 75%
light speed, they start pulling it back." Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 201 words, 69.8 s)

| Beat | What happens on screen |
|---|---|
| hook | The sail (a 4 m film with hex panels and a rainbow metagrating) rides a blue laser column; the speed counter climbs 62% → 75% on "75%"; a cyan PUSH arrow on "push"; a red PULL arrow and a shudder through the film on "pulling" ("ARROWS NOT TO SCALE"). |
| plan | The laser array at night on a desert plateau ("BREAKTHROUGH STARSHOT · A REAL PLAN · ANNOUNCED IN 2016"); on "beam" the emitters fire and their beams converge into one ("100 GIGAWATTS"); the sail above Earth's night side ("≈ 1 GRAM", "A SAIL ABOUT 4 METRES ACROSS"); looking up past the sail at Alpha Centauri, ringed, while the sail pulls away ("≈ 20 YEARS AT 20% OF LIGHT SPEED"). |
| redshift | THE SAIL'S VIEW: looking back down the beam from the sail's rim; as the counter climbs 20% → 75% the beam goes blue → green → orange → red and dims, its crests stretch apart ("1 WAVE" ruler, "EACH WAVE 2.6× LONGER"), the sky behind empties and reddens (aberration and Doppler); then from the side the push arrow shrinks to a seventh of its ghost ("PUSH ÷ 7"). "COLOURS NOT TO SCALE · THE REAL LASER IS INFRARED". |
| scatter | At rest: the beam mirrored back ("MIRRORED BACK"); a spray of scattered light off the matte film ("SCATTERED"); a small push arrow ("+ A LITTLE PUSH"). |
| sweep | SEEN FROM EARTH: the counter climbs and the scattered spray folds forward ("SWEPT FORWARD"); a train at dusk from the air, a glowing ball tossed sideways out of a window flies off at a slant ("TOSSED SIDEWAYS", "…BUT IT STILL GOES FORWARD"); back at the sail, past 75% the scattered light heads forward ("SCATTERED LIGHT NOW HEADS FORWARD"), the recoil arrow shrinks to nothing and flips to a red drag; a shudder on "kick" ("A SMALL DRAG · DRAWN MUCH BIGGER THAN LIFE", "SHEN & LI, 2026 (PREPRINT)"). |
| fight | Freeze-frame: the light's clock stops (flash, cooler colour, a glassy ring), the camera circles the frozen sail: PUSH (cyan), PULL (red), NET (white, "STILL FORWARD", shrinking a little); push and pull strain against each other on "fighting" ("LIGHT FIGHTING ITSELF", "ARROWS NOT TO SCALE"). |
| mirror | Time restarts (flash); the film turns into a perfect mirror, the scatter and the pull vanish ("A PERFECT MIRROR · ALL OF THE LIGHT PUSHES"); the camera swings back onto the hook's first frame (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): the paper is a 2026 preprint (Shen & Li, arXiv:2606.04052),
  read only through search summaries (phys.org, Universe Today, ScienceDaily): web pages could not be fetched from the
  cloud session. Starshot numbers from Wikipedia/SciAm/IEEE summaries and Parkin 2018. The physics is checked in code:
  Doppler stretch sqrt((1+b)/(1-b)) = 2.65 at 0.75; mirror push x (1-b)/(1+b) = 1/7; aberration; the diffuse-scatter
  recoil crosses zero at b = 3/4 for a cos^2 scattering law (2/3 for a Lambertian one); for a 90% mirror sail at 0.9 c
  the drag is 0.8% of the net push.
- **Simplified (said in the delivery and on screen):** only the scattered part turns into a drag, only in the ground
  frame's accounting, and it is small (arrows not to scale); the crossover depends on the scattering law; Starshot
  aims at 20%, 75% is a future sail; the real laser is infrared (colours are a stand-in, the shift exaggerated); the
  train is an analogy.
- **Colour of light:** `displayWl(stretch)` maps the real stretch to a display wavelength, 458 nm (blue) at rest to
  690 nm at 75% (`lib/beam.js`, `lib/photons.js`), drawn with a CIE fit (`lib/sky.js` SPECTRUM).
- **Sky:** a baked Milky Way (4096x2048 half float) and 14,000 point stars at infinity, with aberration and Doppler
  in the shaders (`lib/sky.js`); aimed per shot (fixed within a shot). Alpha Centauri sits 44° from the galactic
  centre, in the plane, as it really does.
- **Sets:** space at the origin (Earth below in the launch shot), the array at x = +4000, the train at x = -4000;
  each shown only in its shots.
- **Freeze-frame:** `lightT(t)` holds the light's clock (beam crests, scatter streaks, dust, ripples, arrow bands)
  from 0.35 s into the fight shot until the cut to the mirror shot; the jump back is hidden in a flash.
- **Loop:** every periodic thing repeats a whole number of times in D (crests 300, scatter streaks per streak,
  ripples, dust 12 passes, chip blink 33); the last shot's camera blends (in polar coordinates) onto the hook camera
  evaluated at t - D. Music: 36 bars at ~124 bpm; reverb and effect tails wrap onto the start.
- **Sound:** a laser hum under every space shot (in the sail's view it glides down 2.6x and fades, like the light);
  counter ticks on every step of the speed counter; metal groans on "pulling" and "kick"; a tape-stop and glassy ring
  for the freeze; ignition and a boom for the array; a train pass. Music: Am-F-C-G synth pad, pluck arpeggio with a
  ping-pong echo, drums from the plan to the freeze, a hush (pad and a glass drone) during the freeze.

## Final measurements

- Video: 1080 x 1920, 60 fps, 4187 frames, 69.78 s; captioned final 79 MB.
- Render: 3 workers at ss=1.5, motion blur 2 samples (space) / 3 (array, train): 2086 s wall (35 min, 2.0 frames/s
  in all). Much faster than the older Shorts' 1.5 to 2 h on this machine.
- After the render, captions showed two overlaps the stills could not (captions are burnt in only by assemble): the
  PULL label sat in the caption band during the freeze, and TOSSED SIDEWAYS ran off the left edge in the train shot.
  Fixed in `Sail.js` (PULL beside the arrowhead below the band, y >= 1538; the toss label clamped by its real width),
  re-rendered frames 2621-2804 and 3545-3878 with `capture.js range` and spliced them in (frame steps at the joins
  2.59 and 2.20 against 2.5 and 2.0 for ordinary steps).
- Loudness: -13.9 LUFS integrated, true peak -2.0 dBTP, LRA 1.8 LU. Stems: voice -22.2 LUFS, effects x0.417, music
  x0.243.
- Captions: the SRT has the script's 204 words exactly.
- Loop seam on the captioned final (last frame vs frame 0, caption band excluded): 1.60 against 1.18 for frame 0 -> 1.
- Shaders: `window.shaderErrors()` empty in every set.
- Audio was checked by measurement only (nobody listened).
