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

(filled in after the render)

### PAUSED 2026-12-18 (user asked to stop; resume in the next session)

- Done: full render (4147 frames, 69.12 s; joined from 5 pieces, the joins checked seamless), assemble (-14.0 LUFS,
  TP -2.0 dBTP), cover (t 9.75, "TESLA'S / EARTHQUAKE"), SRT == script (206 words), loop seam 3.4 vs 3.6 for a normal
  step, no black frames. The captioned and clean finals and the cover are committed (pre-fix); renders/scene.mp4 is only in the container.
- Bug found on the contact sheets: in the `bridge` shot, around 55.45 s (frames ~3326-3333), the pull-back from the
  shaker to the wide view passes THROUGH the tester standing beside the shaker. Fix in `Tesla.js` (uncommitted until
  now): the camera follows a curve through `via = V3(-9, 10, -1)` (a crane up over the testers, out through the
  middle of the truss panel). Its stills were not reviewed yet.
- To finish: review stills 55.3-56.4 s (`PFX=br2_ Q="ss=1&blur=0" node tools/capture.js stills ...`), then
  `node tools/capture.js range 3316 3388 renders/fix/bridge.mp4`, splice into renders/scene.mp4 (trim + concat,
  crf 12), re-run `python3 -m tools.assemble`, re-check frames 3316-3388, fill in the numbers here, commit the
  finals, send the mp4, cover.png and upload.md. If the container was reclaimed, renders/scene.mp4 is gone, but the
  pre-fix finals are committed: splice the re-rendered frames into renders/final/tesla_short_clean.mp4 (same trim +
  concat) and use that as renders/scene.mp4 before assembling again (the audio is rebuilt from the stems' sources).

### Known weak spots (if it is ever revisited)

- The crowd and the police are stylised figurines; only Tesla has a sculpted face.
- The head costs about 2 s a frame at full quality; it is only visible in the lab shots.
- The street is a reconstruction of East Houston Street, not a survey.
