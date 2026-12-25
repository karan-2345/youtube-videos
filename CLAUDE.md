# CLAUDE.md: read this first in every new chat

This repo is a small studio for **vertical science/history Shorts** (YouTube Shorts and Instagram Reels) for the
channel **"Visual Curve"**. Each Short lives in its own folder (`<topic>_short/`) with a complete, reproducible
pipeline: script, facts, voice, a three.js 3D scene captured frame by frame, synthesized sound and music, mix and
master, captions, cover and upload notes.

This file is the **one source of context**. Older Shorts are archived (see "The archive") and
their old notes no longer apply. Don't ask the user to re-explain any of this. To make a new Short, follow the `/new-short`
skill (`.claude/skills/new-short/SKILL.md`). Ideas not yet made are in `IDEAS.md`.

## What the user wants (standing preferences, in their words where possible)

- **The hook is everything:** "we only have the first seconds to catch people's attention, so put everything on the
  hook". The first **2-3 seconds** get the most attention of anything in the film. The first sentence carries the
  whole promise, and something is already moving in frame 0.
- **Storytelling, in words and pictures:** "don't break the line suddenly, use prepositions and conjunctions" (so,
  and, because, when, until...). No fragments, no mic-drop kickers. The animation is joined up too: shots flow into
  each other by camera moves or clean hard cuts, never jumps that feel random.
- **Quality:** "don't compromise with animations... give me the best video possible". Detailed, finished 3D with top
  colour, texture and detail, motion blur, a glow pass, film grain and careful lighting. Every visual beat lands on
  its word.
- **People:** never "stick and ball" figurines. **Faces: "proper good detailed texture face animation like Zack D. Films", not the
  old sculpted heads:** any face seen close uses `nostril_short/scenes/3d/lib/human.js` (textured skin, strand hair, wet eyes, face
  muscles, four ages). Whole bodies: `quiet_short/scenes/3d/lib/person.js` in modern dress, `tunguska_short/scenes/3d/lib/human.js`
  in period dress and for crowds. The older hero head (`quiet_short/scenes/3d/lib/head.js`) only a few metres away.
  "Try to show the expression on face too": act each close-up on its words with `MOOD` mixes and skin folds (`lightbulb_short/scenes/3d/lib/hero.js`, `human.js`).
  **Never mix male and female faces**: a woman or girl must not get the man's face, stubble or moustache paint.
- **Type and colour:** "no AI slop fonts and colour like Inter font and indigo and cyan... instead use Georgia bold":
  Gelasio Bold (Georgia's metrics, free to bundle; `mediterranean_short/assets/fonts`). No indigo, cyan or yellow, and "don't use brown
  too much": **white and red** where it fits (`nostril_short`: white type on crimson plaques). Water is deep natural blue, never turquoise.
- **Reasoning:** the script explains why, step by step, and every step gets its own animated shot (about 25 shots in 70 s).
- **Voice:** Kokoro **`af_heart`** ("kokoro heart female voice"), speed 0.95, en-us. Never another voice unless asked.
  "Try to make your voice more expressive": direct it phrase by phrase in `config/direction.py` (pace, stress, pitch, pauses), as in `lightbulb_short`.
- **Length and format:** about 60 to 70 s, 1080 x 1920, 60 fps, and it **loops** (the last frame flows into the first).
- **Audience:** "everyone, not only science people". Informative, but **no high-level maths** a viewer has to follow.
- **Truth:** every claim is sourced and checked in `config/facts.py` -> `facts.md` (ALL PASS) before anything is built.
  Say plainly in the delivery message what is simplified or exaggerated, and label exaggerations on screen.
- **Topic and hook:** if the user gives a hook, use it word for word. Topics come from the user (sometimes as a
  screenshot of an idea card), from `IDEAS.md`, or from ideas you offer when asked.
- **Caption line:** "Follow Visual Curve for bite-sized science!" in the Reels caption.
- **Delivery:** send the captioned `.mp4`, `cover.png` and `upload.md` (titles, description with sources, Reels
  caption, pinned comment) with SendUserFile, then commit, push and open a pull request into `main` (see "Git").
- The user has their own copy once they've downloaded it; they say when it's uploaded.

## The pipeline (same in every `*_short/` folder)

```
python3 kit/new_short.py <topic>_short     # new folder from the best current pipeline (see kit/new_short.py BEST)
python3 build.py facts     # config/facts.py -> facts.md, must say ALL PASS
python3 build.py tts       # Kokoro af_heart -> audio/voice.wav + renders/cache/timings.json (word times)
python3 build.py export    # word anchors, shots, cues -> renders/cache/scene.json
python3 build.py stills 0 3.5 20      # PNG stills (Q="ss=1" for fast ones; STILLS=<dir> PFX=<prefix> to keep sets apart)
tools/shots.sh renders/test/a.png 0.2 a 3.5 20   # stills in 4 browsers at once on one sheet (BAND=1 draws the caption band)
tools/errs.sh              # shader errors and missing anchors in every shot (90 s)
python3 tools/mixcheck.py  # voice, effects and music levels in every shot, without the picture
python3 tools/quickview.py 6       # every 6th frame, small, in 4 processes, with the voice (~5 min); `sheet t0 t1` lays it out
nohup python3 -m tools.render_shots 4 > renders/render.log 2>&1 &   # the real render, shot by shot (`redo leak` redoes one)
python3 -m tools.scan      # every frame: black or frozen frames, things that pop in or out, the loop seam
python3 tools/pops.py      # the finer scan: every small thing that jumps in a single frame
python3 tools/flash.py     # flash safety: no large area may flash more than 3 times a second
python3 -m tools.assemble  # mix, master (-14 LUFS, -1 dBTP), captions -> renders/final/ (each final kept under 95 MB)
python3 -m tools.cover     # cover.png
node tools/capture.js eval 7.8 "dbg.cam(7.8)"   # inspect scene state at a time (window.dbg)
node tools/capture.js eval 7.8 "shaderErrors()" # every shader program that failed to compile
Q="ss=1.25" node tools/capture.js cost          # seconds a frame in every shot, and what the full render will take
```

| File | What |
|---|---|
| `config/narration.py` | the script, one paragraph per beat; captions show it verbatim |
| `config/facts.py` | every claim, its source and a check; `facts.md` is generated |
| `config/style.py` | palette, voice, caption band, safe areas |
| `config/direction.py`, `tools/director.py` | how each phrase is performed (`*strong*`, `_light_`, `~dark~`, `^open^`, rate, pitch, pause); the Kokoro graph cut in two, so length and pitch can be directed |
| `tools/tts.py` | Kokoro synthesis with exact word times; `IPA_FIXES` (pronunciation) and `SAY` (how numbers are spoken; captions keep digits). `align.py` (estimated times) is only for older Shorts |
| `tools/export.py` | `ANCHORS` (named word times the scene and sound sync to), `shots()` (named cuts), cue list |
| `scenes/3d/<Scene>.js` + `lib/` | the scene: `setup(ctx)` returns `{scene, camera, update(t), post, look, blurSamples}` |
| `scenes/web/runtime.js` | deterministic `setTime(t)`, supersampling, motion blur, HDR bloom, ACES, grain, vignette, depth of field (`look(t).dof`), cross-dissolve between two cameras (`look(t).mix`, `camera2`, `select`) |
| `tools/capture.js` | headless Chromium (SwiftShader) capture: stills, preview, render, range, eval |
| `tools/sfx.py`, `tools/music.py` | synthesized effects and music (no samples, no licences) |
| `tools/assemble.py` | stems, ducking, two-pass loudnorm, ASS word captions + SRT, encodes |

## Safe areas and framing

- Top text in y 240 to 700; captions in y 1330 to 1470; bottom labels ("SWAY EXAGGERATED") at y 1625 at most;
  keep numbers inside the 3:4 crop (y 240 to 1680).
- Captions are burnt in only by `tools.assemble`, so stills never show them: draw the caption band onto review stills,
  and clamp side labels by `el.offsetWidth` so none run off the frame.
- Overlay widths: `title` (132 px) fits ~12 capitals, `mid` (100 px) ~16. Overlap the windows of two dark title plates.

## Lessons learned (don't relearn these)

### Voice, timing and anchors
- Kokoro reads years and some numbers badly ("1173" -> "one thousand..."): put the spoken form in `SAY`; fix stress
  with `IPA_FIXES` (check with `python3 -m tools.tts --phonemes`).
- A missing anchor in JS gives `NaN` and a **black frame**: check every `A.xxx` used exists in `scene.json`. Shot names
  are not anchors (use `startOf(shot)`), and an anchor must never share a name with a beat, which overwrites it. A word that
  occurs twice in its beat needs `"single |one."` (`inca_short/tools/export.py` anchors the word after the bar).
- Something that repeats all film (a heartbeat, breathing) runs on one clock with a whole number of cycles per film,
  solved in `export.py` so that one beat lands on its word (`heart_clock()`, `quiet_short`); picture, sfx and music read it.
- `ramp()` is eased; for constant speed write `clamp01((t - a) / (b - a))`. A `ramp(t, a, b)` with a > b is 1 before
  a, not 0: check every ramp whose ends come from two different anchors.

### Camera, shots and the loop
- Camera hard cuts: a `'cut@T'` entry in the key list (`derinkuyu_short`) splits the spline into segments, each eased
  on its own. Cut instead of whip-panning through walls, or wherever a backdrop has to change.
- Check every camera move that passes near people, walls or girders over its whole length (stills every 3-4 frames),
  not only its ends. A camera that dives into a set must not pass through its walls: clip them with the same moving
  cut plane as the cutaway (`uCutZ`, `damascus_short`).
- The loop: make the hook and the last shot one take. Run hero, camera (position **and lens**), water, clouds and any
  changing level on one clock through the loop point, u = t in the hook and u = t - D in the last shot, after a hard cut
  that hides the switch (`jellyfish_short`, `mediterranean_short`, `tw` in `taj_short`). `tools.scan` measures the seam
  against an ordinary step (frames 0 -> 1).
- Never switch a big backdrop piece on or off with `.visible` mid-shot: fade it, and fade it back before the loop.
  To turn one body into another, dissolve two whole pictures (`look.mix` with `camera2: camera` and `select`,
  `quiet_short`): a see-through mesh still hides what is behind it, and the new body pops in when the old one is gone.
  A hero or a uniform shared between sets: reset pose, `.visible` and every value whenever the set changes (a door-cut
  uniform left on cut a field in half in `seedvault_short`).
- Micro and molecular shots in portrait read best as a **cutaway** seen from the side (`gecko_short`), framed on its working end.
- A promo Short for a long video: "FULL STORY ON THE CHANNEL →" on screen in the last 2 s, link in the description.
- A label that states a number appears only once the counter on screen has passed it, and never covers that counter. Lettering on a prop must lie
  inside the sharp range of the depth of field.
- A title must sit wholly on sky or wholly on ground, never across the horizon: tilt the camera to make room for it.

### Sets and coordinates
- Keep every set within a few km of the origin (far sets break shader noise). Put interiors below the sea
  (y = -1000), since only one set is visible at a time. A set moved far down must shade with positions relative to
  the set (`uOrigin`), and any shader test against a world coordinate (a scan plane) must add the set's offset.
- A mesh moved in `onBeforeRender` (a sky dome following the camera) must update its own matrixWorld and
  modelViewMatrix there. Compute cameras after the objects they follow are posed; `scene.updateMatrixWorld(true)`
  before `localToWorld`.
- A custom `ShaderMaterial` inside a moved group must use `modelMatrix` in its vertex shader.

### Shaders (GLSL on SwiftShader)
- A shader that fails to compile prints only "program not valid": run `shaderErrors()` at a time in **every** shot
  (and after objects appear), since it only sees programs that have compiled.
- Reserved words in GLSL ES: `half`, `flat`. `vNormal` fails under `flatShading: true`: use `normal`. `pow` of a negative is NaN: write `x * x`, `pow(max(1. - ndv, 0.), k)`.
- Never hash an interpolated varying (it speckles): round it first. Noise whose direction turns with position draws
  contour lines like wood grain: blend a few fixed directions instead (wool, foam, fibres).
- A depth pre-pass for a glass or see-through body must run the very same vertex shader, or the surface flickers.
- `patch()` in `lib/common.js` injects `NOISE` into the fragment shader only: a vertex patch that needs noise adds it
  to `vHead` (and an `fHead` that adds it again fails with "function already has a body").
- Patching a three.js chunk with a plain string can silently match nothing (the built chunk's blank lines differ), and the skin then loses
  its light: match with `\s+` and throw when nothing matches (`must()` in `nostril_short/scenes/3d/lib/human.js`).
- A texture painted by numpy on (u, v) = (column, row) needs `flipY = false`, or the mesh reads the unpainted filler: streaks and seams.
- A fragment patch that reads `vNormal` fails under `flatShading: true`: use `normal`.
- A black dot in a bloom halo, or a coloured dot on a tiny highlight, is a NaN/Inf pixel: `gecko_short` `patch()` and
  `damascus_short/scenes/3d/Damascus.js` (clamp in `opaque_fragment`, NaN -> 0, max 48, patched before any material
  compiles) fix it. Copy both forward.
- Grazing-angle specular (F90 = 1) turns land and dark liquids into a mirror of the sky: lower `specularF90` and tint
  `specularColorBlended` (r186 reads the blended one), as in `MATTE` (`tunguska_short/scenes/3d/lib/world.js`).
- Additive blending: a point shader writes `vec4(rgb, a)` (three.js multiplies by alpha again). Clamp `gl_PointSize`
  (0 when `mv.z > -0.3`, and a maximum) or sprites near the camera fill the screen.
- Fade every noise octave (and any weave) by its wavelength against the pixel's footprint (`fw = length(dFdx(vP))`), or it shimmers.
  Glitter from `h21(floor(p))` falls into rows and squares: use a better hash and a round falloff.
- Screen-space AO (`look.ao`) needs near/far tight around the set: outdoors its depth is too coarse and shows bands (off there).
- Baked bounced light (`gi.js`) holds a mean colour and a **direction**: never add the direction vector as a colour.
- A texture or noise projected from one side smears into "hair" on steep faces: give those faces their own noise, or wrap the
  uv round the edge by its true length (`mesh()` in `inca_short/tools/walls.py`). Stretch only shows in full-size close-ups.
- A simulated water edge needs soft alpha and a blurred depth lookup, or it shows the grid as teeth.

### three.js scene building
- three.js draws opaque before transparent whatever the `renderOrder`; a transparent object with `depthTest: false`
  draws over everything: give backdrops `depthTest: true` and push them far away.
- `LatheGeometry` faces point outward only when the profile runs bottom-up. Start every `THREE.Path` hole with `moveTo`.
- Clothes: each garment its own closed SDF mesh round the body, skinned together (`person.js`). Two legs must be cut
  apart in the field **and** follow only their own side's bones, or the inner thigh shreds in a stride. Judge a walk
  from the film's own camera: a high camera makes wide shoulders and splayed arms look like a bodybuilder's.
- A hand that holds something needs its palm aimed at it (`armTo`), not only its wrist put there: check it at every blow or lift.
- Polished steel reads black unless its mirror direction sees a light (`knife.js` in `inca_short` paints a window into it); an
  edge-on blade against black vanishes: put a soft glowing card behind it.
- An eyeball never fills the lids at the outer corner: put a wider white shell just behind it, or the white stops at a straight edge.
- Depth of field on a face looking up: focus on the nose, not the camera's target, or the strand hair is sharp and the face soft.
- Polished steel lying flat reads black unless its mirror direction sees a light; an edge-on blade against black
  vanishes: put a soft glowing card behind it.
- Rounding the end of a sweep by shrinking its rings to a point only works if the point is inside the outline: a curled outline gives a
  sharp notch, so fill its hollow first (`relax` in `nostril_short/scenes/3d/lib/nose.js`).
- Cutting a building open: back faces give a wrong section. Count faces in the stencil buffer and draw one cap plane
  where the count is not zero (`buildCap`, `taj_short/scenes/3d/lib/taj.js`); every part must be a closed solid.
- A mirror pass (water reflections) must draw its own shadow map (`shadowMap.autoUpdate` on): with none drawn yet, the
  first frame's reflection comes out wrong, and frame 0 is the loop seam.
- `IcosahedronGeometry` has no shared vertices, so `computeVertexNormals` gives flat facets: set the normals yourself.
- Whatever wilts, bends or swings must turn round the point that holds it (a rose at its neck, not at the model's origin, or the stem leaves
  the vase): look at four frames in a row of every time-lapse.
- Steam and smoke: noise billows, small, fast fade, low alpha (`tesla_short/scenes/3d/lib/fx.js`), not soft white sprites.
- Things under a floor seen from a low camera are hidden by its top: open an x-ray window. Glow ribbons narrower than a
  pixel vanish: widen them for wide shots. Macro through foliage: discard fragments near the lens (`uNear`).
- Build each set the first time a shot needs it (`update(t)` may be async, `seedvault_short`): stills and chunks start faster.
- `Math.hypot` is slow in V8 hot loops: write `Math.sqrt(dx*dx+...)`. Thousands of separate meshes cost seconds per
  frame: merge static pieces (`freeze()` in `tunguska_short/scenes/3d/lib/common.js`); narrow instanced trees to the
  view, add low-detail versions, no shadows from far trees.
- Chains (tentacles, ropes) solved node after node buzz at the tips unless each node's correction is taken off the velocity
  of the node before it (`ftl` in `jellyfish_short/scenes/3d/lib/medusa.js`). Stills hide it: it shows as fans in the motion
  blur, so measure the motion per frame (`tools/tips.sh`).
- A tiny bright glint far out of focus turns into a cluster of dots (one per blur tap): cap its brightness (`fish.js`, `props.js`).

### Rendering
- When renders are slow, measure first: `prof()` and `window.PROF` (`inca_short`). What helped: triangles in vertex-cache order
  (`tidy()`, `tools/walls.py`), one mesh per stone (unseen ones cost nothing), sky drawn last, blur samples by how fast things move.
- Always review stills, then the draft preview video, before the full render. Plan about 2 h for a 70 s film: it is CPU-bound
  (0.6-1 frames/s on 4 cores in all; lit cities ~3x slower), so more workers than cores doesn't help.
- **Measure the cost of a frame in every shot before the full render** (`node tools/capture.js cost`): the first try at the
  textured face took 21 s a frame, a day for the film. `post.jitter` + `shadowOnce` (`nostril_short` runtime) at ss 1.25 with 2 blur
  samples looks the same as ss 2 with 3, and brought it to 2 h.
- `tools/render_shots.py` renders shot by shot: `redo`, `skip` and `only` take shot names, and `FAST` lists the shots with
  heavy motion blur or soft backgrounds that need less supersampling (1.5 looks the same as 2 there).
- Day-and-night time-lapses and trembling particles can flash more than 3 times a second, unsafe for photosensitive viewers: run `tools/flash.py`
  on a small test render of such shots before the full one (five days in 3 s passes, nine failed).
- Before the full render, look at one still per shot **at full size (ss=2, 1:1 crops)**: contact sheets hide dotted
  lines, bands and square sparkles. After it, `tools.scan` finds pops (a `.visible` that switches mid-shot), and
  `tools/pops.py` the small ones (one object, a stutter): check that each is a cut or meant. Interpolate a slow-motion
  simulation between its steps, or it stutters.
- Titles over a busy or pale picture (skin above all) go on a plaque: crimson `.plq` in `nostril_short/scenes/web/overlay.css`.

### Sound
- Effects under the voice: SFX normalised 8 LU under it and ducked 5 dB; music 12 LU under and ducked 6 dB.
- Keep music in whole phrases: lock the tempo to a scene clock that is a whole number of bars, and wrap the reverb
  and SFX tails round onto the start.

### Files and Git
- If a brief requests unrestricted video size, use quality-based encoding and deliver oversized masters in the workspace. Keep the reproducible project and smaller publishing assets in Git.
- `.gitignore` in each Short keeps frames, stills, caches, stems and audio out of git. Finals are committed, but GitHub
  refuses files over 100 MB: `tools/assemble.py` uses crf 18, or two passes aimed at 92 MB when that is too big. Never `git add -A` while it runs.

## The library: what each Short built (reuse it)

| Folder | What's in `scenes/3d/lib/` and `tools/` |
|---|---|
| `lightbulb_short` | film noir in black, crimson and white: light bulbs, single and by the hundred (`bulb.js`: glass, coiled filament, heat, snap, soot, hour counter with rolling drums), men in suits with bulbs for heads, gloves (`men.js`, `tools/bust.mjs`), a realistic engineer in glasses that mirror the filament, who acts eight moods (`hero.js`; face with skin folds `human.js`; `tools/faces.sh` compares faces), round table with a world map centred on any city (`cartel.js`, `tools/map.py`), sitting room, shop, wall of bulbs (`life.js`), test racks, dial, conveyor (`works.js`), glowing tungsten coil that wears thin and snaps, atoms, carbon thread (`micro.js`), man sinking into black oil with a mirror pass, 1901 bulb over a fire engine (`late.js`), wood, lacquer, snow, type on canvas (`noir.js`). **Directed voice** (`tools/director.py`). Music: C minor noir at 120 (upright bass, vibraphone, brushes, brass). SFX: counter, filament hum, wire snap, bulb burst, stamp, mire |
| `inca_short` | walls of any cut from one tool (`tools/walls.py`: jigsaw, twelve-angled stone, cyclopean, square courses, paving, niches, broken plaster) as rigid stones moved by a small texture (`stone.js`, with an `ext` hook for other surfaces), rigid-body quakes and a collapsing building (`tools/shake.mjs`, Rapier, played back from `assets/sim`), colonial Cusco street with tiles, balcony and plaster (`street.js`), church front with bells and tiles that falls (`church.js`), Inca masons in woven tunics (`people.js`) who grip a stone in both palms, bend as far as they need and let it rebound (`mason()`, `swing()` in `Inca.js`, `armTo` in `body.js`), rough block that flakes into a dressed one, river cobbles, iron tools that rust away (`yard.js`), trial fitting with crushed-dust marks (`fit.js`), knife with a bending blade (`knife.js`), egg in a straw nest (`egg.js`), Andean sky, hills and bunch grass (`world.js`). Music: E minor pentatonic (quena, charango, bombo). SFX: stone knocks and seats, grinding, blade on stone, tremor, church bell |
| `nostril_short` | **a realistic textured human** (`human.js`; MakeHuman CC0 base, built by `tools/human.py`, `mh.py`, `body.py`): 4K painted skin with light under it, nostrils you can fly into, strand hair, brows and lashes, wet eyes, face-muscle morphs, baby, child and old man, pointing hand, T-shirt, arms; inside of a nose with folds that swell, dry and crack, and a cutaway (`nose.js`, `tools/nasal.py`), vein with flowing red cells (`vein.js`), beating hairs with mucus and dust (`cilia.js`), glass head with a grown brain and nerve pulses (`xray.js`, `tools/brain.py`), visible air (`air.js`), rose, bed with a roll-over, 700 balloons (`props.js`, `tools/balloons.py`), white-and-red plaques. Music: A minor, marimba and plucked strings that trade places. SFX: sniffs (open or blocked), swelling tissue, balloons, bed sheets |
| `jellyfish_short` | posable glass jellyfish with 84 simulated tentacles that swims, sickens, folds into a ball (`medusa.js`), dark warm sea with light shafts and marine snow (`water.js`), reef rock with polyps, buds and roots (`reef.js`), glassy cells, striped muscle cell that becomes a nerve cell (`cells.js`), butterfly, chrysalis and caterpillar (`butterfly.js`), fingertip with a water drop (`finger.js`), lab bench with a magnifier (`dish.js`), fish that bites (`fish.js`), a life line with a marker that runs backwards, `quickview.py`. Music: E minor waltz (harp, piano, celesta) with its tune played backwards. SFX: bell stroke, reversed time, gulp, nerve signal |
| `kailasa_short` | Three.js scene compiler with offscreen OpenGL capture on the Cloud CPU, independent fixed and animated shadow maps, animated basalt excavation, a stoneworker rig with hand targets, sculpted elephants, editorial phrase captions and ink-bound checks (`tools/safe.py`). Full-size MP4s are separate workspace downloads. |
| `seedvault_short` | baked bounced light for interiors (`tools/gi.py` path tracer -> `gi.js`), the Seed Vault: tunnel, cold hall with labelled boxes, doors (`vault.js`, one plan in `tools/layout.py`), entrance and Platafjellet from real relief with a frozen-rock cutaway (`outside.js`, `tools/relief.py`), wheat field that grows, ripens, burns, and an ear that turns to dust (`field.js`), genebank room that is shelled, drowned, burnt (`room.js`), polar globe with seed arcs (`arctic.js`), rigid-body seeds (`tools/seedsim.py`, `seeds.js`: spill, foil pouch, cut grain that sprouts), padded polar worker with trolley, and meltwater (`life.js`). Music: D minor felt piano, strings, cello. SFX: seeds, vault door, power down, trolley, shutter |
| `mediterranean_short` | the real Mediterranean from orbit with a movable sea level, salt and a closing strait (`globe.js`; relief from AWS Terrain Tiles baked with sun shadow by `tools/relief.py`, `tools/bake.py`), a shallow-water flood simulated on real relief and played back in 3D (`tools/flood.py`, `breach.js`), salt desert with an island cliff (`desert.js`), river canyon that cuts, fills and gets a city (`nile.js`), 1970 drill ship and sea-floor section (`drill.js`), robed walker (`robe.js`). Music: D minor, oud, flute. SFX: `torrent`, `saltstep` |
| `quiet_short` | seamless dressed people (`person.js`), hero heads for a man, a woman or a girl (`head.js`), a posable glass body with beating heart, breathing lungs, stomach, skeleton and brain (`body.js`, `organs.js`, `anatomy.js`, `brain.js`), an anechoic chamber whose wedges grow out of plaster walls (`chamber.js`), a room where every step's ring comes back from the walls (image sources, `echo.js`), a live 2D sound-wave simulation between two wedges and glass fibres that warm up (`slit.js`), a room on springs in concrete with a city round it (`float.js`), knob, breath and phantom rings (`fx.js`), wood planks, SDF mesher (`sdf.js`), `?cam=` close-up camera. Music: felt piano and cello on the heartbeat. SFX: heartbeat, echoing steps, stomach, joints, volume knob, phantom sounds |
| `derinkuyu_short` | cut-away underground city from one plan (`layout.js`), SDF rock with baked per-floor light and 4 soft-shadow dynamic lights (`city.js`), Cappadocian village at golden hour (`village.js`), figurines with walk/run/pick/bake/lantern/haul/ride poses, horses, sheep, goats, donkey (`figures.js`, `animals.js`), light beam down a well, dust and motes (`fx.js`). Music: D Hijaz (oud, ney, darbuka). SFX: hooves, bleats, chisel, rolling stone door, splash |
| `gecko_short` | posable SDF gecko (88 bones, FK/IK, toe pads), gait with peel and a one-toe pendulum hang (`gait.js`), night room with bulbs and moths (`room.js`), micro forest of setae with a cutaway (`micro.js`), nano spatulae (`nano.js`), atom lattice with electron clouds (`mol.js`), space-station module with a robot gripper (`iss.js`), the NaN-safe `patch()`. SFX: peel, pat, chirp |
| `tesla_short` | sculpted hero head with skin, eyes, hair and moustache (`head.js`: hide the figurine head with `hero: true`, pose on `ppl.headMat[i]`; review with `face=R,az,el,fov` and `headdbg=`), 1898 loft lab with a Tesla coil, brass steam oscillator, night street of swaying tenements (`quakeMat`), park swing, Art Deco skyscraper, 1935 newspaper, steel truss bridge |
| `forest_short` | walker in jeans and laced boots with cloth legs and IK (`hiker.js`), Douglas-firs with roots (`trees.js`), cut-open soil with x-ray window (`soil.js`), glowing fungal network (`web.js`), forest-floor life (`floorlife.js`), macro hyphae and root tip (`macro.js`), seedling lab and greenhouse (`lab.js`), the under-95-MB `assemble.py`. Music: E-dorian kalimba. SFX: forest ambience, footsteps, plings, scan sweep |
| `damascus_short` | curved sword with a living wootz pattern (`sword.js`), baked cloth sim of a falling silk scarf (`clothsim.js`, `cloth.js`), crucible furnace with cutaway (`furnace.js`), Persian smithy with anvil, hammer, sparks, acid ewer, self-drawing map (`forge.js`, `tools/mapart.py`), micrograph set (`micro.js`), 1990s lab with CRT (`lab.js`), anisotropic wood (`materials.js`). Music: Hijaz drone, oud, frame drum. SFX: anvil, blade shing, silk, fire |
| `tunguska_short` | **sculpted textured people** (`human.js`: faces, hands with fingers, cloth folds; for period dress and crowds), taiga terrain with blast-driven shading (`world.js`, `MATTE`), instanced conifers that bend, snap and flatten (`trees.js`), meteor, fireball, shock bubble, dust wall (`blast.js`), 1908 trading post, London terraces at night (`london.js`), asteroid, comet, black hole (`rocks.js`, `stars.js`), Earth (`earth.js`), `freeze()` mesh merging |
| `vostok_short` | frosted thermometer, polar station with lit windows, masts, tractor (`station.js`), polar-night sky with ray-marched aurora (`sky.js`), snow with sastrugi, glitter and diamond dust (`snow.js`), rigged polar worker, boiling-water-to-ice cloud, snapping pipe (`life.js`), Antarctica relief map (`map.js`, `tools/antmap.py`), ice-sheet cutaway with subglacial lake (`cut.js`) |
| `taj_short` | the Taj Mahal as closed solids that rise in brick, take their marble skin and can be cut open (`taj.js`: double dome, leaning or falling minarets, stencil section face), river bank with cut-away soil, terrace and river wall that sink and topple, river with a mirror pass, trees (`world.js`), wells with timber lining and rubble, brick scaffold, elephant and wagon, iron clamp and sinking block close-ups, flying bricks, a building as points of light (`props.js`), wound turban and mourning shawl. Music: D Charukeshi (tanpura, sitar, flute, tabla). SFX: elephant, bricks, anvil, collapse, birds |
| `pisa_short` (older, from 2026-11; check its code against the lessons above before reusing) | a diorama world with soil cross-sections (`world.js`) and a procedural Leaning Tower (`tower.js`) |
| `tacoma_short` | 1940 suspension bridge with GLSL bounce/torsion and per-panel collapse, mirrored in JS (`bridge.js`), 1950 open-truss bridge, 1930s sedan, splashes, Narrows land with bluffs and firs (`land.js`), studio cutaway with stream-function streamlines and a vortex street (`section.js`), 1940 park swing with father and daughter, `head.js` with `girl: true`, sepia archive grade in `runtime.js` (`look.sepia`), Gelasio Bold. SFX: steel groan, cable snap, big splash, gale with cable whistles, projector, swing chain. Music: D minor bed locked to the twist clock |
| `antikythera_short` | gear-train builder checkable in Node (`train.js`), the Antikythera Mechanism with engraved plates and dials (`machine.js`), bronze with corrosion / restoration / x-ray / dust dissolve (`bronze.js`), concretion lump (`lump.js`), shipwreck seabed with caustics, god rays and a diver (`sea.js`), museum storeroom, night-sky studio, eclipse, Kepler orbit (`cosmos.js`), Gothic astronomical clock (`clock.js`), STILLS/PFX in `capture.js` |

## The archive (older Shorts)

The older Shorts (Buffon, fat, pyramid x3, Ice King, Venice, tardigrade, light sail, molasses, Pompeii, Lake
Nyos, Opera House, ants, bees, termite, eye, kinesin, flytrap, Pantheon, banana, brain, CUDA, GPU, pistol shrimp,
tattoo, wrinkly fingers, rolling shutter, paper folding, chess, Starlink) are not on `main` (Pisa is: see below). They are kept as git
tags `archive/<name>` (list them with `git tag -l 'archive/*'`; `archive/main-before-cleanup` is `main` as it was).
Their old notes are retired: don't follow them. To borrow one file without touching your branch:
`git show archive/sail:sail_short/scenes/3d/lib/sky.js > sky.js`. Unfinished ideas live on `draft/*` branches.

## Environment

Python 3 with numpy, scipy, numba, soundfile, pillow, kokoro-onnx, onnx; Kokoro model files in `/home/user/models`
(`kokoro-v1.0.onnx`, `voices-v1.0.bin`, from github.com/thewh1teagle/kokoro-onnx/releases/model-files-v1.0);
Node 22 with Playwright (preinstalled) and `npm ci` in each `scenes/web` for three.js; ffmpeg with libass. Start
cloud sessions on the personal environment **"youtube-videos"**: its setup script installs these. If something is
missing anyway, `bash kit/setup.sh` does it by hand (about a minute).

Web pages (Wikipedia, phys.org, university sites) often can't be fetched from cloud sessions; WebSearch summaries
work. Say so in `facts.py` when a source was read only through search.

## Git

- Work on the branch the session names, commit with the attribution lines the session gives, and push.
- **When a Short is delivered, open a pull request from that branch into `main`** (title: the Short's name), so it
  lands on `main` and the next session starts from it. Don't merge it yourself; the user merges.
- Commit only your own Short's folder plus shared files you deliberately changed (`CLAUDE.md`, `IDEAS.md`, `kit/`,
  the skill). Never commit another Short's folder.
- No model names or IDs in commits or files.

## Shorts on `main`

| Short | Folder | Length | Status |
|---|---|---|---|
| This light bulb is about to die right on time (the Phoebus cartel and the 1,000-hour bulb, 1924) | `lightbulb_short/` | 72.0 s | delivered 2026-12-25 |
| These massive stones fit together so tightly that even a blade struggles to enter the gaps (Inca walls without cement) | `inca_short/` | 71.5 s | delivered 2026-12-24 |
| One of your nostrils is blocked right now, and your brain is doing it on purpose (the nasal cycle) | `nostril_short/` | 70.8 s | delivered 2026-12-24 |
| This tiny jellyfish can return to an earlier stage of its life (Turritopsis dohrnii) | `jellyfish_short/` | 71.9 s | delivered 2026-12-24 |
| The deeper they dug, the taller this temple got (Kailasa at Ellora) | `kailasa_short/` | 58.7 s | delivered 2026-12-23 |
| Deep inside an Arctic mountain, humanity is storing the future of food (Svalbard Global Seed Vault) | `seedvault_short/` | 71.0 s | delivered 2026-12-23 |
| It's so quiet that you can hear your heartbeat (the world's quietest room, Orfield Labs) | `quiet_short/` | 69.9 s | delivered 2026-12-23 |
| The Mediterranean Sea dried up into a desert of salt (Messinian salinity crisis, the Gibraltar flood) | `mediterranean_short/` | 68.9 s | delivered 2026-12-22 |
| The Taj Mahal should have sunk into the ground (how it was built: wells, brick core, double dome) | `taj_short/` | 71.5 s | delivered 2026-12-22 |
| It wasn't resonance that tore this bridge apart (Tacoma Narrows, 1940; promotes the long video) | `tacoma_short/` | 70.6 s | delivered 2026-12-22 |
| Imagine discovering an entire city hidden beneath your feet (Derinkuyu) | `derinkuyu_short/` | 69.7 s | delivered 2026-12-20 |
| This tiny lizard hangs from a ceiling by one toe, with no glue (gecko feet, van der Waals) | `gecko_short/` | 70.3 s | delivered 2026-12-19 |
| Tesla shook New York with a pocket-sized machine (Tesla's earthquake machine) | `tesla_short/` | 69.1 s | delivered 2026-12-18 |
| The forest's secret internet (the Wood Wide Web) | `forest_short/` | 68.6 s | delivered 2026-12-18 |
| Damascus steel: the lost recipe (vanadium in Indian ore) | `damascus_short/` | 71.5 s | delivered 2026-12-18 |
| The Siberian blast with no crater (Tunguska, 1908) | `tunguska_short/` | 71.1 s | delivered 2026-12-17 |
| This place on Earth once got colder than Mars (Vostok) | `vostok_short/` | 68.5 s | delivered 2026-12-17 |
| Divers found a 2,000-year-old computer (the Antikythera Mechanism) | `antikythera_short/` | 70.7 s | delivered 2026-12-17 |
| The Leaning Tower of Pisa should have fallen over (older, kept for reference) | `pisa_short/` | 69 s | delivered 2026-11-21 |

Each folder's `HANDOFF.md` has that Short's measurements and decisions. The user hasn't said which are uploaded.

## Keeping this file up to date

This is the user's one context, so keep it tidy rather than letting it grow:
- A new lesson goes as **one bullet in the right section above**, not as a new section or a dated log.
- A new reusable piece goes in **the library table** (one row per Short, a few lines).
- When a Short improves a shared pipeline file (`assemble.py`, `runtime.js`, `capture.js`...), point that file's
  entry in `BEST` in `kit/new_short.py` at the new Short, so every new Short starts with the improvement.
- Add the delivered Short to "Shorts on `main`". If something had to be explained in a chat, write it here.
- If this file passes ~250 lines, merge or drop lessons rather than adding more.
