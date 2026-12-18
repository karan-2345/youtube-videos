# CLAUDE.md: read this first in every new chat

This repo is a small studio for **vertical science/history Shorts** (YouTube Shorts and Instagram Reels). Each Short
lives in its own folder (`<topic>_short/`) with a complete, reproducible pipeline: script, facts, voice, a three.js 3D
scene captured frame by frame, synthesized sound and music, mix and master, captions, cover and upload notes.

You don't need to ask the user to explain any of this again. To make a new Short, follow the `/new-short` skill
(`.claude/skills/new-short/SKILL.md`). Ideas not yet made are in `IDEAS.md`.

## What the user wants (standing preferences, in their words where possible)

- **Voice:** Kokoro **`af_heart`** ("kokoro heart female voice"), speed 0.95, en-us. Never another voice unless asked.
- **Length and format:** about 60 to 70 s, 1080 x 1920, 60 fps, and it **loops** (the last frame flows into the first).
- **Hook:** "we only have the first seconds to catch people's attention, so put everything on the hook". The first
  sentence carries the whole promise, and something is already moving in frame 0. The hook is **storytelling**:
  "don't break the line suddenly, use prepositions and conjunctions" (so, and, because, when, until...). No fragments,
  no mic-drop kickers.
- **Audience:** "everyone, not only science people". Informative, but **no high-level maths** a viewer has to follow.
- **Animation:** "don't compromise with animations... give me the best video possible". Detailed, finished 3D
  (three.js), with motion blur, a glow pass, film grain and careful lighting. Every visual beat lands on its word.
- **Truth:** every claim is sourced and checked in `config/facts.py` -> `facts.md` (ALL PASS) before anything is built.
  Say plainly in the delivery message what is simplified or exaggerated, and label exaggerations on screen.
- **Delivery:** send the captioned `.mp4`, `cover.png` and `upload.md` (titles, description with sources, Reels
  caption, pinned comment) with SendUserFile, then commit the finals and push.
- The user has their own copy once they've downloaded it; they say when it's uploaded.

## The pipeline (same in every `*_short/` folder)

```
python3 build.py facts     # config/facts.py -> facts.md, must say ALL PASS
python3 build.py tts       # Kokoro af_heart -> audio/voice.wav + renders/cache/timings.json (word times)
python3 build.py export    # word anchors, breath/event clocks, cues -> renders/cache/scene.json
python3 build.py stills 0 3.5 20      # PNG stills (Q="ss=1" for fast ones)
OUT=renders/preview/preview.mp4 Q="ss=1&blur=0" node tools/capture.js render --workers 2   # fast motion check
nohup node tools/capture.js render --workers 2 > renders/render.log 2>&1 &                  # the real render
python3 -m tools.assemble  # mix, master (-14 LUFS, -1 dBTP), captions -> renders/final/
python3 -m tools.cover     # cover.png
node tools/capture.js eval 7.8 "dbg.cam(7.8)"   # inspect scene state at a time (window.dbg)
```

| File | What |
|---|---|
| `config/narration.py` | the script, one paragraph per beat; captions show it verbatim |
| `config/facts.py` | every claim, its source and a check; `facts.md` is generated |
| `config/style.py` | palette, voice, caption band, safe areas |
| `tools/tts.py` | Kokoro synthesis; `IPA_FIXES` (pronunciation) and `SAY` (how numbers are spoken; captions keep digits) |
| `tools/align.py` | word times without a recogniser: phoneme share, commas pinned to pauses in the audio (about +-0.1 s) |
| `tools/export.py` | `ANCHORS` (named word times the scene and sound sync to), event clocks, cue list |
| `scenes/3d/<Scene>.js` + `lib/` | the scene: `setup(ctx)` returns `{scene, camera, update(t), post, look, blurSamples}` |
| `scenes/web/runtime.js` | deterministic `setTime(t)`, supersampling, motion blur, HDR bloom, ACES, grain, vignette |
| `tools/capture.js` | headless Chromium (SwiftShader) capture: stills, render, range, eval |
| `tools/sfx.py`, `tools/music.py` | synthesized effects and music (no samples, no licences) |
| `tools/assemble.py` | stems, ducking, two-pass loudnorm, ASS word captions + SRT, encodes |

## Lessons learned (don't relearn these)

- Kokoro reads years and some numbers badly ("1173" -> "one thousand..."): put the spoken form in `SAY`; fix stress
  with `IPA_FIXES` (check with `python3 -m tools.tts --phonemes`).
- A missing anchor in JS gives `NaN` and a **black frame** with only the overlay visible. After editing the scene,
  check every `A.xxx` used exists in `scene.json` (a 5-line Python check).
- three.js draws opaque materials before transparent ones whatever the `renderOrder`: a depth pre-pass that must
  come after transparent objects needs `transparent: true`.
- `Math.hypot` is slow in V8 hot loops; write `Math.sqrt(dx*dx+...)`.
- Anything that moves must be periodic over the video length (or end where it started) for a seamless loop.
- Never switch a big backdrop piece (a floor, a sky) on or off with `.visible` mid-shot: it pops. Fade it, and fade it
  back out before the loop point. Before the full render, compare a still at the last frame with one at t = 0
  (mean pixel difference should be a few levels, not 10+).
- To fix a few seconds of a finished render, re-render only those frames (`node tools/capture.js range f0 f1 out.mp4`,
  end exclusive) and splice them into `renders/scene.mp4` with ffmpeg trim + concat at crf 12, then re-run assemble.
- Keep effects under the voice: SFX are normalised 8 LU under it and ducked 5 dB; music 12 LU under and ducked 6 dB.
- The render is slow (SwiftShader on 4 CPUs): about 0.8 frames/s per worker at ss=1, roughly half that at ss=1.5.
  Always review stills, then a fast preview video, before the full render (1.5 to 2 h).
- `rm` with wildcards on renders can be blocked by the sandbox: write to a fresh directory instead.
- `.gitignore` in each Short keeps frames, stills, caches, stems and audio out of git; finals under 100 MB are committed.
- An anchor must never share a name with a beat (`mud`, `lab`, `end`...): `anchors()` writes the beats' start times
  into the same dict and silently overwrites it. A `ramp(t, a, b)` with a > b is 1 before a, not 0: check every ramp
  whose ends come from two different anchors.
- In GLSL `pow(x, 2.)` with x < 0 is undefined (NaN on SwiftShader): write `x * x`. A shader that fails to compile
  does NOT print an error in the capture log (only "program not valid"); `window.shaderErrors()` in
  `pyramid_short/scenes/3d/Pyramid.js` lists every failed program: run it with `capture.js eval <t>` after a change.
- `node tools/capture.js preview 5 renders/preview/preview.mp4 3` (pyramid_short) renders every 5th frame with the
  voice, about 20 minutes: the cheapest whole-film motion check.
- Keep the music in whole phrases over the video: lock the tempo to a scene clock that is a whole number of bars
  (pyramid_short: 8 strides = 4 bars), and wrap the reverb tail and the SFX tail round onto the start.
- Keep every set within a few km of the origin. Sets 40 km out (pyramid-style offsets) broke all shader noise in the
  ice Short (float precision: the pond went blank white, sawdust lost its grain). Put interiors below the sea instead
  (y = -1000), since only one set is visible at a time.
- A mesh moved in `onBeforeRender` (a sky dome following the camera) must update its own matrixWorld and
  modelViewMatrix there, or it lags a frame and far sets see past it (a black sky). Compute cameras after the objects
  they follow are posed, and call `scene.updateMatrixWorld(true)` before `localToWorld`.
- Measure the loop seam on the exact last frame (`-vf select=eq(n\,N-1)`), not with `-sseof -0.05`: that lands about 3
  frames early and reads 2-3x too high. Compare it with an ordinary frame step (frames 0 -> 1).
- 3 capture workers at ss=1.5 worked in the ice Short (1.15 frames/s, a 69 s film in 1 h) with no lost contexts.
- Captions are burnt in only by `tools.assemble`, so stills never show them. Before the full render, draw the caption
  band (y 1330 to 1470) onto the review stills: in the sail Short a 3D-anchored label (PULL) sat in the band and a
  side label ran off the frame edge, which meant a re-render and splice. Clamp side labels by `el.offsetWidth`.
- The sail Short rendered in 35 min (3 workers, ss=1.5, 2.0 frames/s in all), so the speed varies a lot by session.
- `half` is a reserved word in GLSL ES (shader fails, only "program not valid" in the log).
- `venice_short/scenes/3d/lib/` has: a cut-open "glass tank" medium (water over mud, everything under the water line
  shaded through one analytic Beer-Lambert pass, `withMedium(mat)`), an instanced forest of posts that are also trees
  and ghost crowns, a procedural Santa Maria della Salute with a rising "build seam", Venetian palazzi, a gondola with
  a rowing gondolier, a pile-driving raft, a rotting garden fence post, and a microscope set of wood cells and bacteria.
  Lesson: 2,600 instanced trees with crowns + 3-sample motion blur render at ~0.15 frames/s per worker: put heavy
  stretches across several workers' ranges, or fewer instances.
- `ice_short/scenes/3d/lib/` has: a Gerstner sea with a ship's wake and shore foam, a sailing ship with a cutaway
  hold, 1800s figurine people (top hats, turbans, laugh/amazed poses), a harbour town, melting ice blocks, an antique
  globe with real coastlines (`tools/landmap.py`), and formant-synth crowd laughter / "ooh" in `tools/sfx.py`.
- Dark glossy liquids (molasses, oil) read as grey-blue water because three.js reflects the sky at grazing angles with
  a white F90. `molasses_short/scenes/3d/lib/common.js` `syrupGloss(mat)` / `SYRUP_SPEC` patches
  `lights_physical_fragment` to lower `specularF90` and tint `specularColor` **and `specularColorBlended`** (r186
  reads the blended one; tinting only `specularColor` does nothing).
- Normal-map noise sampled in world xz smears into vertical "hair" on steep faces (a wave's wall): fade it by slope and
  give the face its own noise in (horizontal, height).
- `molasses_short/scenes/3d/lib/` has: a shallow-water "virtual pipes" flood simulation run at setup (deterministic,
  snapshots, debris paths, building hit times, high-water stain maps), a displaced flood surface with flow-advected
  folds, a riveted steel tank that leaks, pops its rivets with syrup jets and bursts, a 1919 street with an elevated
  railway (with a bend shader), clapboard houses and a firehouse, 1919 figurines (overcoats, flat caps, cloche hats,
  molasses coating), a 1925 desk with a gavel and a blueprint that gets signed and stamped, and a pouring-syrup room.
  `tools/sfx.py` there has rivet pops, a tank burst, a wave roar, house crashes, steel screech, a bell, a gavel.
- A transparent object with `depthTest: false` (a backdrop shell, a glare sprite) draws over everything, because
  three.js draws transparent objects after opaque ones: give backdrops `depthTest: true` and push them far away.
- Shot names are not anchors: `A.<shot>` is `undefined` -> NaN uniforms -> black objects and white bloom. Use
  `startOf(shot)`. The 5-line anchor check catches it only if the name is missing from `scene.json`, so run it.
- Point sprites near or behind the camera blow up into screen-filling squares: clamp `gl_PointSize` (0 when
  `mv.z > -0.3`, and a maximum).
- `pow(1. - ndv, k)` is NaN when `ndv` rounds a hair above 1: always write `pow(max(1. - ndv, 0.), k)`.
- A hero shared between sets: reset `.visible` (and pose, materials) whenever it moves set.
- `tardigrade_short/scenes/web/runtime.js` has a depth-of-field pass: `look(t)` returns `{ dof: { focus, range, max } }`
  (half-res bokeh gather; `range` is in scene units, so scale it with the set: ~1 for a 1-unit animal, ~0.35*focus for
  a set in centimetres). Copy it forward for macro work.
- `tardigrade_short/scenes/3d/lib/` has: a posable SDF water bear (walk, tun, poke) with a translucent cuticle shader,
  an orbit Earth backdrop with real coastlines and a ray-marched atmosphere (placed by lat/lon under the camera; keep
  the sun high or the sea glint fills the frame), a FOTON capsule and re-entry plasma, a darkfield microscope slide,
  a moss forest at micro scale (leaf cells, dew lenses, curling when dry), a real doorstep with moss cushions, a cell
  interior that turns to glass, and a test chamber (heat coils, frost, piston, radiation streaks).
- `sail_short/scenes/3d/lib/` has: a night sky at infinity (baked Milky Way + 14,000 blackbody point stars) with
  relativistic aberration and Doppler in the shaders and `aim()` per shot (`sky.js`), a CIE wavelength-to-RGB fit
  (`SPECTRUM`), a camera-facing laser column with moving crests and a glow sprite (`beam.js`), a light sail with hex
  panels, a rainbow metagrating and a chip (`sail.js`), instanced light streaks with aberration and dust (`photons.js`),
  glossy force arrows (`arrows.js`), Earth from space with real coastlines, clouds and city lights (`earth.js`), a laser
  array on a night plateau (`array.js`) and a train at dusk with a tossed ball (`train.js`). `tools/sfx.py` there has a
  gliding hum, metal groans, a tape-stop freeze, an ignition, a train pass and counter ticks; `tools/music.py` is a
  synth bed (pad, pluck arpeggio with ping-pong echo, electronic drums).
- A custom `ShaderMaterial` (or an instanced one) inside a group that is moved must use `modelMatrix` in its vertex
  shader (`projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * ...`), or it draws at the world origin.
- A freeze-frame: hold a separate "light clock" (`lightT(t)` in `sail_short`) for everything that moves, keep the
  camera on `t`, and hide the jump back at the unfreeze in a flash.
- From a craft above Earth in a portrait frame, Earth is always almost straight down: put the camera above the craft
  looking down about 50 degrees, and let Earth's limb fill the bottom third (R 900 at 1700 below the origin).
- `tesla_short/scenes/3d/lib/head.js` is a **sculpted hero head** for a figurine (made because the user said the
  figurine face "looks so bad, without texture and details"): an SDF face (gaunt cheeks, brow ridge, eye sockets and
  lids, nose wings and nostrils, nasolabial folds, lips, folded ears) meshed by surface nets with finer patches at the
  eyes and the mouth, a skin shader (pores, warm cheeks/nose/ears, beard shadow, painted hairline and brows, wrap
  light, baked AO), real eyes, and hair and moustache as shells whose edges fade into strands. Hide the figurine's
  own head with `hero: true` in its dress and pose the head on `ppl.headMat[i]` every frame. For any named person
  seen closer than a few metres, use it (reshape `face()`) instead of a figurine head. Review it with the URL params
  `face=R,az,el,fov` (orbit the head) and `headdbg=face,hair,moust` (hide parts). It costs about 2 s a frame.
- The figurines copied from `molasses_short` carry a molasses coat level `aMol` in world y: its default must be far
  below every set (-5000), or people in a set below the sea (y = -1000) come out syrup-brown.
- Window glass set back into a solid wall box vanishes inside it: put it just proud of the face (6 mm).
- An additive glow (a Tesla coil's corona) far behind a character's head, lined up from the camera, reads as a
  strange halo round the head: hide it in that shot rather than hunting for a "lampshade" bug.
- Steam or smoke as plain soft sprites turns into a white smudge or a whiteout close up: break each sprite with
  noise billows, keep them small, fade them fast and keep the alpha low (`tesla_short/scenes/3d/lib/fx.js`).
- Bottom labels ("SWAY EXAGGERATED") sit at y 1625 at most, inside the 3:4 crop (which ends at 1680).
- `tesla_short/scenes/3d/lib/` also has: an 1898 loft lab (bench of glassware, dynamo, Tesla coil, hanging lamp that
  swings, everything rattles with one `shake`), a brass steam oscillator after the patent (cut-away, beating piston),
  a night street of tenements that all sway in one GLSL function (`quakeMat`) with windows that wake and break, a
  park swing, an Art Deco skyscraper at dusk, a 1935 newspaper on a desk, and a steel truss bridge with a shaker.
- Workers split the frames evenly, not by cost: in the Tesla Short the hook range (hero head + street from above) ran
  at 0.13 frames/s and the rest at 0.4-0.6, so one worker would have run 2 h longer than the others. A range can be
  split mid-render: start `capture.js range K f1 other.mp4` on a free core, and once the slow worker's log passes K,
  kill only its node process (its ffmpeg sees EOF and finalises the file), then join with trim + concat at crf 12.
  The total throughput is CPU-bound (about 1 frame/s on 4 cores), so more workers than cores doesn't help.
- Check every camera move that passes near people or girders over its whole length (stills every 3-4 frames), not
  only its ends: the Tesla bridge pull-back went straight through a tester standing next to the camera's start.
- The root of the repo (chess Short, `config/`, `scenes/`, `tools/`, `HANDOFF.md`, `ENVIRONMENT.md`) is an older
  Windows-era project. Leave it alone.

## Environment

Python 3 with numpy, scipy, soundfile, pillow, kokoro-onnx; Kokoro model files in `/home/user/models`
(`kokoro-v1.0.onnx`, `voices-v1.0.bin`, from github.com/thewh1teagle/kokoro-onnx/releases/model-files-v1.0);
Node 22 with Playwright (preinstalled) and `npm ci` in each `scenes/web` for three.js; ffmpeg with libass. Start
cloud sessions on the personal environment **"youtube-videos"**: its setup script installs these. If something is
missing anyway, `bash kit/setup.sh` does it by hand (about a minute).

## Git

Work on the branch the session names, commit with the attribution lines the session gives, push, and never open a
pull request unless asked. No model names or IDs in commits or files.

## Where we left off (2026-12-18)

- Tesla's Earthquake Machine (`tesla_short/`, the user's topic; they asked above all for a hook that grabs in the
  first 2-3 seconds, storytelling animation and top texture and detail) was delivered on 2026-12-18; see
  `tesla_short/HANDOFF.md`. Midway the user said Tesla's face looked bad, so he got a sculpted head (`lib/head.js`).
- The Great Molasses Flood Short (`molasses_short/`, the user's own hook) was delivered on 2026-12-04; see
  `molasses_short/HANDOFF.md`. On the Tesla branch `molasses_short/` was present but untracked (listed in
  `.git/info/exclude`) and `sail_short/` and `venice_short/` were absent: they live on other branches. Don't commit
  another Short's folder from a branch that didn't make it. Before it: the light sail (`sail_short/`, 2026-12-03), the tardigrade
  (`tardigrade_short/`, 2026-12-01), Venice (`venice_short/`, 2026-11-28), Ice King (2026-11-27), Pyramid
  (2026-11-23), fat (2026-11-22) and Pisa (2026-11-21); each has a `HANDOFF.md`. The user hasn't said which are
  uploaded.
- The user's channel is "Visual Curve" (they asked for "Follow Visual Curve for bite-sized science!" in the caption).
- Next: whichever idea the user picks from `IDEAS.md` (three older ideas and four landmarks), or the user's own hook,
  used word for word. If the user's message still has a template placeholder instead
  of a hook, ask which idea (offer the list).
- Web pages (Wikipedia, phys.org, university sites) could not be fetched from the cloud sessions (DNS blocked);
  WebSearch summaries worked. Say so in facts.py when a source was read only through search.
- The user wants every new chat to carry on from here without re-explaining. If something in a new chat needs
  explaining anyway, write it into this file before finishing.

## Shorts made so far

| Short | Folder | Length | Status |
|---|---|---|---|
| How fast chess explodes | repo root | 2:42 | done (2026-11) |
| How fast are you moving right now? | (deleted, see git history) | | done |
| You can calculate pi without a single circle (Buffon's needle) | `buffon_short/` | 69 s | uploaded |
| The Leaning Tower of Pisa should have fallen over | `pisa_short/` | 69 s | delivered 2026-11-21 |
| Where does the fat go when you lose weight? | `fat_short/` | 64.5 s | delivered 2026-11-22 |
| How the Egyptians moved stones heavier than a car (water on the sand) | `pyramid_short/` | 69.3 s | delivered 2026-11-23 |
| The man who sold ice to the tropics (the Ice King) | `ice_short/` | 69.0 s | delivered 2026-11-27 |
| Venice stands on a forest (the Salute's million posts) | `venice_short/` | 65.3 s | delivered 2026-11-28 |
| The animal that can't die (tardigrades in space) | `tardigrade_short/` | 69.0 s | delivered 2026-12-01 |
| This light is secretly braking a spaceship at 75% light speed (light sail) | `sail_short/` | 69.8 s | delivered 2026-12-03 |
| A wave of syrup through Boston (the Great Molasses Flood) | `molasses_short/` | 69.3 s | delivered 2026-12-04 |
| Tesla shook New York with a pocket-sized machine (Tesla's earthquake machine) | `tesla_short/` | 69.1 s | delivered 2026-12-18 |
