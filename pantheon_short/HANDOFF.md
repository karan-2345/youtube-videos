# HANDOFF: "The dome of the Pantheon" (the cutaway Short)

## Status

**Delivered 2026-12-09.** Final: 1080 x 1920, 60 fps, 4123 frames, 68.72 s; -14.0 LUFS integrated, true peak
-1.1 dBTP (after AAC), LRA 1.8 LU; the SRT equals the script (210 words); loop seam (last frame -> first) 0.91 mean
levels against 0.64-0.71 for an ordinary frame step. The user hasn't said yet whether it's uploaded.

The user asked for a "cut-away" Short, was offered four ideas (Pantheon dome, Mary Rose, Antikythera mechanism,
Colosseum hypogeum) and picked the Pantheon's dome. The hook was written for it (no hook was given).
Voice: Kokoro `af_heart`, speed 0.95.

## Script (`config/narration.py`, 210 words, 68.7 s)

| Beat | What happens on screen |
|---|---|
| hook | Rome in the late-afternoon sun, birds circling: the Pantheon with a quarter of the rotunda cut away; the section shows the concrete in bands ("AD 125", "STILL N°1 / LARGEST UNREINFORCED CONCRETE DOME ON EARTH"); the camera swings onto the cut face and a glow climbs it from "HEAVY + THICK" at the base to "LIGHT + THIN" at the crown ("LAYER COLOURS EXAGGERATED"). |
| wide | The cutaway from the open quarter: a 43 m line across the rotunda, then a glowing sphere fits inside ("AS TALL AS IT IS WIDE"); the section with a ghost grid of steel bars that dissolves ("0 STEEL BARS INSIDE"); chevrons of force flow down the wall ("EVERY PART PUSHES DOWN"). |
| base | Close on the drum's section: heavy stone pieces drop in and pack the base ("HEAVY STONE", a 6 m dimension). |
| layers | Up the section: tuff and broken brick fill the middle band, pumice the top; a studio tank: heavy stone sinks, pumice floats. |
| coffers | Under the dome: the smooth vault sinks into 140 coffers ring by ring (a counter), the concrete they took out lifts away ("LESS WEIGHT"); the shell at the oculus ("≈ 1.2 m", "6 m AT THE BOTTOM"). |
| oculus | Above the dome: a red cap pulses over the crown ("WEAKEST POINT") and vanishes ("LEFT OPEN / THE OCULUS"); inside, a shower falls through the oculus onto the floor. |
| proof | The section as a stress map ("HOW HARD IT IS SQUEEZED", LOW-HIGH legend); heavy stone climbs the whole dome and it turns red ("+80 % / SQUEEZED ALMOST TWICE AS HARD"); a modern beam's steel rusts, swells, cracks it and a corner breaks off; beside it Roman concrete ("NO STEEL · NOTHING TO RUST"). |
| end | Inside in the rain, then the camera pulls back out through the cut into the sun, onto the hook's own path (loop). |

## Decisions

- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): completed c. AD 125; 43.3 m; the largest unreinforced concrete
  dome; aggregate graded heavy to light; 6.4 m thick at the base, about 1.2 m at the top; 140 coffers (5 x 28); the
  oculus about 8-9 m; Mark and Hutchinson (1986): heavy aggregate all the way up would mean about 80 % higher stresses;
  pumice floats; rebar corrosion cracks modern concrete. Web pages could not be fetched from this environment; facts
  come from search summaries quoting them.
- **Simplified:** "almost two thousand years" (about 1,900); "the biggest of its kind" (unreinforced concrete: the
  screen says so); the dome drawn as purely in compression (the real lower dome has old cracks from outward pull,
  held by the step rings and thick walls); the layers drawn as clean bands (they blend; sources differ on the exact
  stones); "just over a metre" (1.2 m; sources range 0.6-2.3 m); "almost twice as hard" (+80 %, on screen). The cut,
  the sunbeam, the rain and the exaggerated layer colours are illustrations (labelled on screen).
- **Look:** a procedural Pantheon (`lib/pantheon.js`): lathe-profiled drum, step rings and lead cap, the coffered
  inner dome (coffers sink by a vertex displacement, `uCof`), niches with columns, aediculae, the portico with its
  inscription; section faces with a shader that drops in aggregate by band, draws the stress map, the force chevrons
  and the climbing glow. Rome around it (`lib/city.js`): cobbled piazza (anti-aliased fan of setts), merged houses,
  pines, the fountain and obelisk, a sky that can turn to a shower. A studio set at y = -1000 (`lib/lab.js`).
- **Loop:** the finale pulls back out through the open quarter on a Bezier that lands on `hookCam(t - D)`; the rain
  clears before the loop; birds, walkers and the wind bed are periodic over the film. The music is 24 bars of 4/4
  (6 phrases); its reverb and the effects' tails wrap onto the start.
- **Sound:** wind over Rome (crossfading into itself at the loop), the visitors' murmur in a stone room, a distant
  church bell, pigeons, stones dropping into place, splashes, coffers thudding in, rain and thunder, a pressure
  rumble and groan, rust sizzle and cracks; music: organ, harp, flute and a frame drum in the middle.

## Files

| Path | What |
|---|---|
| `scenes/3d/Pantheon.js` | the timeline: sets, shots, cameras, overlays, motion-blur spans |
| `scenes/3d/lib/pantheon.js` | the building: profiles, section shader, coffers, niches, portico, the ghost cap |
| `scenes/3d/lib/city.js` | sky, ground, houses, pines, domes, fountain |
| `scenes/3d/lib/fx.js` | light shaft, dust, rain, splashes, the bird flock |
| `scenes/3d/lib/lab.js` | the tank (heavy stone, pumice), the rusting beam and the Roman block |
| `scenes/3d/lib/figures.js` | people (from the ice Short) with a `tourist` wardrobe |
| `tools/sfx.py`, `music.py` | effects and cue sheet; the organ-and-harp bed |

## Render notes

- The full render (3 workers, ss=1.5) was killed at about 80 % when the cloud session's worker restarted; the
  segment mp4s had no moov atom. Their frames were recovered by walking the length-prefixed NALs in `mdat` with the
  SPS/PPS from a reference encode made with the same x264 settings, and the rest was rendered in resumable 100-frame
  chunks (`capture.js range`) started with `setsid nohup`. All 13 parts were joined at crf 12 into
  `renders/scene.mp4`; every join was checked against an ordinary frame step (no jump).
- One chunk failed at first: `dimension()` in `Pantheon.js` returned `undefined` when its fade was 0 and
  `overlays()` read `.x` from it. It now always returns the midpoint.
