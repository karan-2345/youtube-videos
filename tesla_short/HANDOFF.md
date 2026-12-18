# Handoff: Tesla's Earthquake Machine Short

Status: delivered 2026-12-18 (captioned mp4, cover, upload notes). The user gave the topic and asked for the hook to
carry everything. The hook:
"Nikola Tesla once shook a whole New York neighborhood with a machine small enough to fit in his pocket, and when the
police came running, he was smashing it with a sledgehammer."

## What's on screen

| Beat | Shots | What happens |
|---|---|---|
| hook | hookA-E | frame 0 is close on the brass oscillator already beating, the lab shaking ("AS TESLA TOLD IT"); from above, the night street with the buildings swaying and windows lighting up; the pocket-sized machine ("you could put it in your overcoat pocket"); people running out, police lanterns coming; Tesla swings the sledgehammer and it lands with sparks on "smashing" |
| machine | est, cut, bolt | the loft building on East Houston Street (1898); the oscillator cut open, the piston beating at a steady pace (patent 1894); the camera pulls back to the iron beam it is bolted to |
| swing | sway, swingS | the street's buildings each swaying at their own rhythm (labelled exaggerated); a swing in a night square pushed in time, "+" on each push |
| shake | dial, block | Tesla turns the speed up while two beats (machine, building) drift together in the top band and lock "IN TIME"; the block shakes and people run out |
| smash | hammer, door | the second sledgehammer blow; the police at the door, "IT MUST HAVE BEEN AN EARTHQUAKE." |
| claim | tower | a 1930s skyscraper at dusk (after the Empire State Building) with pulse rings, "TESLA'S CLAIM, 1935 / NEVER DEMONSTRATED" |
| truth | paper, bridge, hold, heat | a 1935 evening paper under a lamp (reconstructed page, fictional masthead), "1898 -> 1935"; the 2006 test: a small shaker clamped to a steel truss bridge, rings felt far away; the bridge holds ("NO CRACKS"); a thermal view where each push turns to heat (labelled exaggerated) |
| end | ret | back in the lab; the camera returns to frame 0 on the beating machine, and the last words run into the hook |

## How it works

- `scenes/3d/lib/lab.js`: the 1898 loft lab (oak floor, brick, arched windows, bench of glassware, dynamo, Tesla coil,
  hanging lamp, door); everything rattles with one `shake` value.
- `scenes/3d/lib/oscillator.js`: the steam oscillator after US patent 514,169 (brass, cut-away view, beating piston).
- `scenes/3d/lib/street.js`: East Houston Street at night; every building sways in one shared GLSL function
  (`quakeMat`), either as a wave out from the lab or each at its own rhythm.
- `scenes/3d/lib/sets.js`: the park swing, the Art Deco tower, the 1935 paper, the truss bridge with the shaker.
- `scenes/3d/lib/figures.js`: 1898 figurines (police with lanterns, people in nightclothes, Tesla in a dark suit).
- `scenes/3d/lib/head.js`: **Tesla's own sculpted head** (added after the user said the face looked bad). An SDF head
  (cranium, gaunt cheeks, brow ridge, eye sockets with lids, nose with wings and nostrils, nasolabial folds, lips,
  ears with folds, neck) meshed with surface nets (`lib/sdf.js`), with finer patches round the eyes and the
  nose/mouth. Skin shader: pores, warmth on cheeks, nose and ears, beard shadow, painted hairline and eyebrows, wrap
  lighting, baked cavity AO. Eyes with an iris, pupil and clearcoat. Hair and moustache are shells over the face
  with strand shading and edges that fade into single strands. `buildHead()` takes about 11 s and makes about 306k
  triangles; it is placed on the figure's head matrix (`ppl.headMat`) and the figurine's own head, hair and
  moustache are hidden with `hero: true` in its dress. Review views: `face=R,az,el,fov` orbits the head,
  `headdbg=face,hair,moust` hides parts.
- Sound: `tools/sfx.py` (205 cues: piston ticks on the machine's clock, rattles and rumbles, breaking glass,
  hammer smashes, crowd, police whistle, the door, lanterns, the swing's chain, pings on the bridge). Music: `tools/music.py`, 28 whole bars (about 97 bpm) in E minor,
  strings, pizzicato, a bell and a clockwork pulse; drums build from "shook" to the second hammer blow, then a hush;
  circular reverb so the end flows into the start.

## Checks

See the delivery numbers below.

### Delivery numbers (2026-12-18)

- Render: 4147 frames, 69.12 s, 1080x1920 at 60 fps, ss 1.5, about 1 h 35 min wall. The hook range (Tesla's head,
  the street from above) ran at only 0.13-0.16 frames/s per worker, so it was split across helper workers by hand
  (`capture.js range`) and the five pieces joined with ffmpeg trim + concat at crf 12; every join checked seamless.
- Fix after review: in the `bridge` shot (55.3-56.4 s) the pull-back from the shaker went straight through a tester.
  It is now a cubic curve (`c1`, `c2` in `cameraFor('bridge')`): a slide toward the deck's middle, out from under the
  second tester's raised hand, then a crane up and out through the middle of a truss panel. Frames 3316-3388 were
  re-rendered and spliced (joins 1.6 and 2.3 levels, like ordinary steps).
- Audio: -14.0 LUFS integrated, true peak -2.0 dBTP (voice -22.1, sfx 8 LU under, music 12 LU under, both ducked).
- Captions: the SRT equals the script word for word (206 words, 18 cards).
- Loop seam: mean difference last frame -> frame 0 is 3.4 levels; an ordinary step (frame 0 -> 1) is 3.6.
- No black or blown frames (darkest frame average 49/255; every brightness jump is a cut or the smash flash).
- Cover: t = 9.75 s (the first hammer blow, sparks), "TESLA'S / EARTHQUAKE".
- Audio was checked by measurement only, not by ear.
- Lesson: before the full render, check every camera move that passes near people or girders for its whole length
  (a strip of stills every 3-4 frames), not only its ends.

### Known weak spots (if it is ever revisited)

- The crowd and the police are stylised figurines; only Tesla has a sculpted face.
- The head costs about 2 s a frame at full quality; it is only visible in the lab shots.
- The street is a reconstruction of East Houston Street, not a survey.
- "TESLA'S CLAIM, 1935" is red on a red-brick tower for about a second (readable thanks to its shadow).
- The bridge pull-back passes close in front of the red-jacket tester (a foreground pass, no clipping).
