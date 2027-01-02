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
  A pasted brief (often written by another AI) gives the topic, not the script: write it in this style anyway, about a minute long, like `ram_short`
  and `seedvault_short`. The first rattleback followed its brief in 40 s of separate captions, and it read as "AI slop, not connection between sentences".
- **Quality:** "don't compromise with animations... give me the best video possible". Detailed, finished 3D with top
  colour, texture and detail, motion blur, a glow pass, film grain and careful lighting. Every visual beat lands on
  its word.
- **People:** never "stick and ball" figurines. **Faces: "proper good detailed texture face animation like Zack D. Films", not the
  old sculpted heads:** any face seen close uses `nostril_short/scenes/3d/lib/human.js` (textured skin, strand hair, wet eyes, face
  muscles, four ages). Whole people with that face: `windscreen_short/scenes/3d/lib/crew.js`; plainer bodies: `quiet_short/scenes/3d/lib/person.js` in modern dress, `tunguska_short/scenes/3d/lib/human.js`
  in period dress and for crowds. The older hero head (`quiet_short/scenes/3d/lib/head.js`) only a few metres away.
  "Try to show the expression on face too": act each close-up on its words with `MOOD` mixes and skin folds (`lightbulb_short/scenes/3d/lib/hero.js`, `human.js`).
  **Never mix male and female faces**: a woman or girl must not get the man's face, stubble or moustache paint.
- **Colour: calm, like the magnetic gears film** (`magnetgear_short`), "not black and white and nor extra colourful. specially in machine and
  engineering related shorts". A plain neutral stage (wall, floor, bench, stand), real materials in their own quiet tones (steel, iron, muted brass, copper, oak,
  plaster), and one or two signal colours only on the parts where they mean something (north and south, hot and cold). Colour was never meant for
  everything: no patterned or tinted floors, coloured shelves, clamps or props. Nature keeps its own colours, never pushed; water is deep natural blue, never turquoise. No neon,
  indigo, cyan or yellow, "don't use brown too much".
- **Surfaces: matte to satin.** "Everything too much shine and glossy. Don't make like this again": no lacquer, polished gold, mirror floors or strong bloom; only glass, water and eyes
  may shine. The kit does both rules (`kit/look`: studio, materials, `calm()`; `kit/look/sample.jpg` is what it looks like); `python3 tools/colours.py <video>` must say OK.
- **Type: the magnetic gears captions, exactly** ("lower one was perfect", `tools/captions.py`): Gelasio Bold, white with a dark edge, one line of up to three
  words, a crimson edge on the spoken word, nothing moves. **Upper titles: the same type with no background** ("remove the big red background"): white capitals,
  two lines at most, a dark edge, on a calm part of the picture (`type.js`, `overlay.css`). No boxes, plates, cards or pills behind anything.
- **Reasoning:** the script explains why, step by step, and every step gets its own animated shot (about 25 shots in 70 s).
  Machines: "how it was built, solve one problem, then the next problem occurs"; no people if none are needed, and no formulas or
  derivations. Put "PROBLEM n" on screen over each new problem, so the structure reads without sound (`ram_short`).
- **Voice:** Kokoro **`af_heart`** ("kokoro heart female voice"), speed 0.95, en-us. Never another voice unless asked.
  "Try to make your voice more expressive": direct it phrase by phrase in `config/direction.py` (pace, stress, pitch, pauses), as in `lightbulb_short`.
- **Length and format:** about 60 to 70 s, 1080 x 1920, 60 fps, and it **loops** (the last frame flows into the first).
- **Audience:** "everyone, not only science people". Informative, but **no high-level maths** a viewer has to follow.
- **Truth:** every claim is sourced and checked in `config/facts.py` -> `facts.md` (ALL PASS) before anything is built.
  Say plainly in the delivery message what is simplified or exaggerated, and label exaggerations on screen. When a topic's headline
  fact can't be confirmed (the SR-71's "4,000 missiles" has no official count), **stop and ask** before building.
- **Topic and hook:** if the user gives a hook, use it word for word. Topics come from the user (sometimes as a
  screenshot of an idea card), from `IDEAS.md`, or from ideas you offer when asked. When a trend runs (`ram_short` reached 5.4 M views in the ram pump
  week of December 2026), the hook may play on it in our own words (`spiralpump_short`), never in another channel's.
  A format to come back to: the real-world limits of machines that seem impossible, answering a film's own comments (`vortexac_short`).
- **Caption line:** "Follow Visual Curve for bite-sized science!" in the Reels caption.
- **Delivery:** send the captioned `.mp4`, `cover.png` and `upload.md` (titles, description with sources, Reels
  caption, pinned comment) with SendUserFile, then commit, push and open a pull request into `main` (see "Git").
- The user has their own copy once they've downloaded it; they say when it's uploaded.

## The pipeline (same in every `*_short/` folder)

```
python3 kit/new_short.py <topic>_short     # new folder: the best current pipeline (BEST in kit/new_short.py) with the house look (kit/look) on top
python3 build.py facts     # config/facts.py -> facts.md, must say ALL PASS
python3 build.py tts       # Kokoro af_heart -> audio/voice.wav + renders/cache/timings.json (word times)
python3 build.py export    # word anchors, shots, cues -> renders/cache/scene.json
python3 build.py stills 0 3.5 20      # PNG stills (Q="ss=1" for fast ones; STILLS=<dir> PFX=<prefix> to keep sets apart)
bash tools/look.sh out.png 0 3.5 20   # the same in 4 processes on one sheet with the caption band drawn on (Q="ss=1&samples=1", ~40 s for 12)
python3 tools/quickview.py 6       # every 6th frame, small, with the voice (~5 min), and every shader error; tools/framesheet.py lays it out
python3 tools/colours.py renders/preview/quick.mp4   # too colourful? measured against the gears film (8 s): must say OK before the full render
nohup python3 -m tools.render_shots 4 > renders/render.log 2>&1 &   # the real render, shot by shot (`redo leak` redoes one)
python3 -m tools.scan      # every frame: black or frozen frames, things that pop in or out, the loop seam
python3 tools/pops.py      # the finer scan: every small thing that jumps in a single frame
python3 tools/glint.py renders/scene.mp4   # finer still: a thin line that exists for one frame only (`vortextube_short`)
python3 tools/flash.py     # flash safety: no large area may flash more than 3 times a second
python3 -m tools.assemble  # mix, master (-14 LUFS, -1 dBTP), captions -> renders/final/ (each final kept under 95 MB)
python3 -m tools.cover     # cover.png
python3 tools/verify.py    # the finished files: frames, length, loudness, captions against the script, loop, sizes (ALL OK)
node tools/capture.js eval 7.8 "dbg.cam(7.8)"   # inspect scene state at a time (window.dbg)
node tools/capture.js eval 7.8 "shaderErrors()" # every shader program that failed to compile
Q="ss=1.25" node tools/capture.js cost          # seconds a frame in every shot, and what the full render will take
```

| File | What |
|---|---|
| `config/narration.py` | the script, one paragraph per beat; captions show it verbatim |
| `config/facts.py` | every claim, its source and a check; `facts.md` is generated |
| `config/style.py` | palette, voice, caption band, safe areas |
| `tools/captions.py`, `scenes/3d/lib/type.js` | the captions (they group themselves from the word times, burnt in by `assemble.py`); titles, labels and counters (`problem`, `show`, `label`, `foot`, `count`), rendered as a layer by `tools/typelayer.py` |
| `scenes/3d/lib/studio.js`, `materials.js`, `geo.js` | the neutral matte studio, satin materials and `calm(set)`, machine parts |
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
- Clamp side labels by `el.offsetWidth` so none run off the frame; wide titles shrink to fit.
- Overlay widths: a title (98 px) fits ~15 capitals a line, `long` (82 px) ~18.

## Lessons learned (don't relearn these)

### Voice, timing and anchors
- Kokoro reads years and some numbers badly ("1173" -> "one thousand..."): put the spoken form in `SAY`; fix stress with `IPA_FIXES` (check with
  `python3 -m tools.tts --phonemes`).
- A missing anchor in JS gives `NaN` and a **black frame**: check every `A.xxx` used exists in `scene.json`. Shot names
  are not anchors (use `startOf(shot)`), and an anchor must never share a name with a beat, which overwrites it. A word that
  occurs twice in its beat needs `"single |one."` (the word after the bar; without it two anchors silently get the same time, as `cr1` and `cr2` did in `geothermal_short`).
- Something that repeats all film (a heartbeat, breathing) runs on one clock with a whole number of cycles per film,
  solved in `export.py` so that one beat lands on its word (`heart_clock()`, `quiet_short`); picture, sfx and music read it.
- `ramp()` is eased; for constant speed write `clamp01((t - a) / (b - a))`. A `ramp(t, a, b)` with a > b is 1 before
  a, not 0: check every ramp whose ends come from two different anchors.

### Camera, shots and the loop
- Camera hard cuts: a `'cut@T'` entry in the key list (`derinkuyu_short`) splits the spline into segments, each eased
  on its own. Cut instead of whip-panning through walls, or wherever a backdrop has to change. A camera that starts to
  ride along on a turning wheel eases its **speed** in, not its angle, or it whips round (`same` in `magnetgear_short/scenes/3d/MagnetGear.js`).
- Look at the **first and last frame of every shot** on one sheet (`tools/look.sh out.png $(python3 tools/mids.py .03 .97)`): a lid whose insides poked
  through it, and a jump between two shots meant as one take, showed only there. A cut between two nearly equal framings reads as a hiccup: make it one move.
- Check every camera move that passes near people, walls or girders over its whole length (stills every 3-4 frames). A camera that dives into a
  set must not pass through its walls: clip them with the same moving cut plane as the cutaway (`uCutZ`, `damascus_short`).
- Several shots in a row of the same machine: give each its own angle and size, or run on in one take with the machine's angle carried over. Two frontal
  views that differ by a few per cent, with the wheel jumping to another angle, read as a mistake (`cameraFor` in `spiralpump_short`).
- A pull-back from a detail to the whole must keep that detail in frame on the way: tie the target to the distance, or a few key points let the subject slide out and leave a title over nothing (`ell` in `geothermal_short/scenes/3d/Geothermal.js`).
  A counter that runs while the thing it counts grows outside the picture says nothing: ride along with the growing end (`tipX`, the same file).
- The loop: make the hook and the last shot one take. Run hero, camera (position **and lens**), water, clouds and any changing level on one clock,
  u = t in the hook and u = t - D in the last shot, after a hard cut that hides the switch (`jellyfish_short`, `ram_short`). `tools.scan`
  measures the seam against an ordinary step.
- Never switch a big backdrop piece on or off with `.visible` mid-shot: fade it, and fade it back before the loop. The same goes for a light's shadow mask (`blendMap`, `inksticker_short`). To turn one body into another,
  dissolve two whole pictures (`look.mix` with `camera2: camera` and `select`, `quiet_short`). A hero or a uniform shared between sets: reset
  pose, `.visible` and every value whenever the set changes (a door-cut uniform left on cut a field in half in `seedvault_short`).
- Micro and molecular shots in portrait read best as a **cutaway** seen from the side (`gecko_short`), framed on its working end.
- x264 starves the last frames of a film, so the picture softens and snaps sharp at every loop although the render is seamless: give the end more bits (`zones` in
  `vortextube_short/tools/assemble.py`). A camera that arrives and then drifts back before the cut reads as a bounce: let it settle one way.
- A promo Short for a long video: "FULL STORY ON THE CHANNEL →" on screen in the last 2 s, link in the description.
- A pan from one thing to the next: blend two cameras that each hold their own thing (`cam` in `soundbeam_short/scenes/3d/sets/museum.js`); a spline through both swings past the second and comes back.
- A label that states a number appears only once the counter on screen has passed it, and never covers that counter. What the words promise
  ("catches hold again", "5½ to 1") finishes on screen before the cut and stays up about half a second. Lettering on a prop must lie
  inside the sharp range of the depth of field.
- A title has nothing behind it, so leave it a calm part of the picture (plain wall or sky, never across the horizon or a busy part): tilt or pull back the camera to make room.

### Sets and coordinates
- Keep every set within a few km of the origin (far sets break shader noise), interiors below the sea (y = -1000). A set moved far down must
  shade with positions relative to the set (`uOrigin`), and any shader test against a world coordinate must add the set's offset.
- A mesh moved in `onBeforeRender` (a sky dome following the camera) must update its own matrixWorld and
  modelViewMatrix there. Compute cameras after the objects they follow are posed; `scene.updateMatrixWorld(true)`
  before `localToWorld`.
- A custom `ShaderMaterial` inside a moved group must use `modelMatrix` in its vertex shader.

### Shaders (GLSL on SwiftShader)
- A shader that fails to compile draws nothing and says little: `shaderErrors()` sees only what has compiled, so read `quickview.py`'s last line.
- Reserved words in GLSL ES: `half`, `flat`; three.js defines `PI`, `PI2`, `EPSILON`... itself, so don't name a constant that. Text put in before an `#include` needs its own line break. `pow` of a negative is NaN: write `x * x`, `pow(max(1. - ndv, 0.), k)`.
- Never hash an interpolated varying (it speckles): round it first. Noise whose direction turns with position draws
  contour lines like wood grain: blend a few fixed directions instead (wool, foam, fibres).
- A depth pre-pass for a glass or see-through body must run the very same vertex shader, or the surface flickers. The same goes for shadows: a part bent in its vertex shader needs a `customDepthMaterial` with the same bend, or it sinks into the
  shadow of its own unbent copy and flashes grey (`bendDepth`, `soundbeam_short/scenes/3d/sets/engine.js`). A thing hidden once it is out of the picture may still throw a shadow into it: slide it away first.
- A front that changes a colour (blue water turning red) reads its time from `frameT`, not from each blur sample's `t`, sits at the same place in
  every mesh that shows it, and fades as a moving edge: anything else mixes the two into a third colour, purple (`ram_short`); where red has to pass over blue, let the blue go grey first (`hand()` in `vortextube_short/scenes/3d/lib/air.js`).
- `patch()` in `lib/common.js` injects `NOISE` into the fragment shader only: a vertex patch that needs it adds it to `vHead`. A patch by plain
  string can silently match nothing: match with `\s+` and throw (`must()` in `nostril_short/scenes/3d/lib/human.js`).
- A texture painted by numpy on (u, v) = (column, row) needs `flipY = false`, or the mesh reads the unpainted filler: streaks and seams.
- A fragment patch that reads `vNormal` fails under `flatShading: true`: use `normal`.
- A black dot in a bloom halo, or a coloured dot on a tiny highlight, is a NaN/Inf pixel: copy forward `gecko_short`'s `patch()` and the
  clamp in `opaque_fragment` (`damascus_short/scenes/3d/Damascus.js`, before any material compiles). A ray-marched box gives one where the view ray is square to a face (0 / 0): nudge
  the direction by 1e-5 (`vortexac_short/scenes/3d/lib/rooms.js`); `ok()` in its `runtime.js` stops the lens blur from spreading what is left.
- Grazing-angle specular (F90 = 1) turns land and dark liquids into a mirror of the sky: lower `specularF90` and tint
  `specularColorBlended` (r186 reads the blended one), as in `MATTE` (`tunguska_short/scenes/3d/lib/world.js`).
- See-through streaks and ribbons: clamp their coverage to 1 (more subtracts what lies behind: white patches with black edges), and give each a twin that
  writes only depth, drawn last, or the lens blur smears everything inside a glass (`depthTwin`, `vortextube_short/scenes/3d/lib/air.js`) and a jet of sprites turns into a white blob (`jetCone`, `trompe_short/scenes/3d/Trompe.js`); the glass itself too, a hair **wider** than it is, or its edge gets a ghost.
- A depth twin that writes too solid a streak cuts star shapes into whatever it crosses once the lens blur runs: let it write only the core (`cut: .08`, `buildStream` in `ionwind_short/scenes/3d/lib/air.js`).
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
- A baked occlusion map only fits the pose it was baked in: the fist's finger shadows printed blotches on the open palm (`uOpenHand` in `windscreen_short`).
- Interiors inside a hull poke through it at the nose: subdivide floors and panels and cut them with `trim()` (`windscreen_short/scenes/3d/lib/jet.js`), then raycast any dark wedge to find its mesh.
- A face at rest looks drowsy or smug when the lids cover the iris: raise them (`eyeWide*` 0.5-0.6) and drop the gaze a little, then judge it at full size.
- A hand that holds something needs its palm aimed at it (`armTo`), not only its wrist put there: check it at every blow or lift.
- The walls of holes drilled through brushed (anisotropic) metal break up into bright dots: make them rough by their normal (`ext` of `alu` in `muscle_short/scenes/3d/lib/mats.js`).
- Flat satin steel shows the coarse environment map as squares: give it its own pre-blurred one (`setSteelEnv`, `valve_short`), and turn its noise off the grid.
- Brushed (anisotropic) steel on something that spins lights every flat edge at once for two frames, because its grain turns with the wheel: plain satin steel there (`plant.js` in `geothermal_short`).
- Polished steel reads black unless its mirror direction sees a light (`knife.js` in `inca_short` paints a window into it); an
  edge-on blade against black vanishes: put a soft glowing card behind it.
- An eyeball never fills the lids at the outer corner: put a wider white shell just behind it, or the white stops at a straight edge.
- Depth of field on a face looking up: focus on the nose, not the camera's target, or the strand hair is sharp and the face soft.
- Rounding the end of a sweep by shrinking its rings to a point only works if the point is inside the outline: a curled outline gives a
  sharp notch, so fill its hollow first (`relax` in `nostril_short/scenes/3d/lib/nose.js`).
- A machine to cut open: write each casting as one signed-distance function, and take the mesh, the hatched cut face and the water's flow map
  from it (`tools/castings.py`, `ram_short`), so they always fit. Draw the cut face as soon as the cut starts to open. Look at joints at 1:1
  from outside too and count each mesh's separate pieces: a valve body floated 4 cm above its foot, in the hook. Crop every place where something hangs, screws in or is tied on: a crane hook hung loose below its shank and tendons ended beside the bone (`muscle_short`).
- A tube cut off by `discard` in the shader still has long triangles that run up past the camera: seen edge-on, one flashes as a pale line for a single frame. Clamp the
  vertices to the cut as well (`glassMat` in `vortextube_short/scenes/3d/lib/rig.js`).
- Cutting a building open: back faces give a wrong section. Count faces in the stencil buffer and draw one cap plane
  where the count is not zero (`buildCap`, `taj_short/scenes/3d/lib/taj.js`); every part must be a closed solid.
- A mirror pass (water reflections) must draw its own shadow map (`shadowMap.autoUpdate` on): with none drawn yet, the
  first frame's reflection comes out wrong, and frame 0 is the loop seam.
- Normals: `IcosahedronGeometry` has no shared vertices, so `computeVertexNormals` gives flat facets (set them yourself). Thin dotted "scratches" on a flat
  face mean `toCreasedNormals` smoothed it into its bevel: keep the angle under the first bevel facet's (0.33, `geo.js` in `magnetgear_short`).
- Whatever wilts, bends or swings must turn round the point that holds it (a rose at its neck, not at the model's origin, or the stem leaves
  the vase): look at four frames in a row of every time-lapse.
- Steam and smoke: small billows of warped gradient noise, fast fade, low alpha (`PUFF` in `vortextube_short/scenes/3d/lib/fx.js`), not soft white sprites; they must reach zero inside their card, or it shows as flat-topped clouds.
- Things under a floor seen from a low camera need an x-ray window. Lines narrower than a pixel vanish: widen them for wide shots, and say
  so on screen ("PIPE DRAWN THICKER"). Macro through foliage: discard fragments near the lens (`uNear`).
- Build each set the first time a shot needs it (`update(t)` may be async, `seedvault_short`): stills and chunks start faster.
- `Math.hypot` is slow in V8 hot loops: write `Math.sqrt(dx*dx+...)`. Thousands of separate meshes cost seconds per
  frame: merge static pieces (`freeze()` in `tunguska_short/scenes/3d/lib/common.js`). Grass, trees and stones as instances: keep
  only those the camera or the shadow map sees, every frame (`set.cull` in `ram_short/scenes/3d/lib/world.js`), draw the ground after what
  hides it (`renderOrder`), and branch round dear texture lookups that have no weight: 10 s a frame became 6.
- A magnetic (or any linear) field: solve it once per harmonic, add the solutions up on the GPU for the angles of the instant, and draw contours
  as lines (`tools/magnet.py`, `field.js`, `magnetgear_short`). Planes stacked in depth turn a gap to milk: one sharp plane in close-ups.
  **Any fine repeating pattern that moves about half its spacing a frame strobes**, and stills never show it: measure it before the full render (`tools/strobe.py`),
  then slow the shot, space the lines wider or drop two in three as it speeds up (`lodOf` in `field.js`).
- "Everything now moves one way" doesn't show in a crowd of balls that merely drift: run them fast, let them shrink, and bring in the next shot's streaks among them before the cut (`flow`, `ionwind_short`). One ball that must be followed through a crowd needs everything between it and the eye to shrink away (`run()` in its `gas.js`). Air paths made of few points bend in corners: 120 points and a small blur (`ease()` in its `rig.js`).
- Chains (tentacles, ropes) solved node after node buzz at the tips unless each node's correction is taken off the velocity of the node before it
  (`ftl` in `jellyfish_short/scenes/3d/lib/medusa.js`). Stills hide it, so measure the motion per frame (`tools/tips.sh`).
- Water in a channel: simulate it and play the recording back (`tools/lbm.py`, `tools/flow.py`, `valve_short`). Keep the fastest cell under ~0.2 a step (`hold`,
  or it ripples), let the dye in as **dashes** at several places (washed-out dye hides the motion), each place replacing what drifts by **gradually** over
  about one channel width (a hard end draws a straight line across the water), sample dye a little inside the walls, and measure the change per frame of every recording: a stopped clock left the whole shaker scene standing still, and stills didn't show it.
- Dye in a fluid that turns many times (`vortex_short`): paint it once and trace every pixel back (flow map), never smear it on a grid. In a cross-section carry the
  **edges** of the dyed water forwards instead and fill the outline exactly (`tools/dyelines.py`): a spiral stays clean to its centre. In 3D read the dye grid anew only once per turn.
- Air blowing into a room: streaks with a hard front end read as bristles, and few paths as strings. Fade both ends, use 250 paths and lay a few wide, faint bands behind (`soften()`, `breeze()` in
  `vortexac_short/scenes/3d/lib/home.js`).
- Air in a glass tube reads as a whirl with a few hundred streaks and about six whole streamlines with running pulses; thousands of streaks merge into fog. Let its colour
  mean one thing only (heat, `vortextube_short`).
- A spectral or grid flow solver that is fine for the calm part blows up when the flow breaks up: halve the step, drain the smallest eddies, and watch the peak vorticity.
- A rippled river that mirrors clouds reads as camouflage: give water its own environment map of plain soft sky, and keep the ripples' normals low (`trompe_short/scenes/3d/Trompe.js`).
  Seen through a cut, every rock and bank under water needs the water's tint too, or the river seems to float over dry stone (`DROWN` in its `nature.js`).
- Ray-marched dye: skip empty space in **whole steps** (or the jitter is lost and stacked slices show), and use `textureLod` inside branches (or dotted red contours appear).
  A soft cloud needs no supersampling: `SOFT` in `vortex_short/tools/render_shots.py`. A ring of fluid must have a smooth outline and see-through streaks, or it reads as fur.

### Rendering
- Always review stills, then the preview video, before the full render, and **measure the cost of a frame in every shot first** (`node tools/capture.js
  cost`, `prof()` and `window.PROF` in `inca_short`): about 6 s a frame with 4 workers is 2 h, and more workers than cores don't help. What helped: `post.jitter` +
  `shadowOnce` at ss 1.25 with 2 blur samples (looks like ss 2 with 3), triangles in vertex-cache order (`tidy()`, `tools/walls.py`), one mesh per stone
  (unseen ones cost nothing), sky drawn last, and never computing what a cutaway hides (31 -> 5 s a frame in `vortex_short`).
- Landscapes: rock and grass textures sampled once per axis, noise with `LinearMipmapNearestFilter`, and trees and grass drawn nearest first (`rockCol`, `addCull` in `trompe_short/scenes/3d/lib/nature.js`) took more than a
  third off every frame (water keeps trilinear noise, or a line crosses the river where the detail level changes). Shots that get 4 or more blur samples anyway can render at ss 1.0 (`FAST` in `render_shots.py`).
- `tools/render_shots.py` renders shot by shot: `redo`, `skip` and `only` take shot names; `FAST`/`SOFT` list shots that need less supersampling.
  A few bad frames: `python3 -m tools.patch_frames jets_0:82,85` renders only those and puts them into the finished piece (`vortextube_short`, minutes).
- Render the picture without its lettering (`type=none`) and the lettering as transparent layers (`tools/typelayer.py`, `inksticker_short`): words can then be
  changed in minutes, not hours, and the film without captions comes free. That mode builds no sets: a label that points at a moving part must build and pose it itself (`poseMotor`, `muscle_short`).
- Blur samples from how far the picture moves while the shutter is open (`blurSamples`, `valve_short`): 2 where it is calm, 8 in a fly-by, or every bubble shows twice. Count what moves by itself too (electrons became bead strings). A scene that returns no `blurSamples` gets 2 everywhere: copy `pxMove` from `spiralpump_short/scenes/3d/SpiralPump.js` (it works with any camera).
  Focus, light and set belong to the frame's own shot, never to the blur sample's, or the frame next to a cut is half blurred (`cur`, `inksticker_short`).
- A big floor or wall made of two triangles can flip for one frame, a pale mirror flash, when a corner crosses the camera's plane: cut it into tiles (`buildCounter`, `inksticker_short`).
- A tiny bright glint or a swarm of small balls far out of focus turns into clusters of dots, like little flowers (one per blur tap): cap its brightness (`fish.js`, `props.js`) or
  keep the blur small (`electrons` in `inksticker_short`).
- Never put a `//` comment in the middle of one of our long lines: it silently swallows the rest (a meter lost its disc, and no check complained). Use `/* */`.
- Generated geometry that looks thin or washed out may be inside out, so only its edges are drawn (`trace()`, `inksticker_short`). Metal also needs something dark under
  it and its own dark environment with a few warm strips (`metal` in `inksticker_short/scenes/3d/lib/studio.js`), or copper turns pale pink.
- A fast dive into a black-and-white pattern fails the flash check (47 % of the picture): aim it at a calm area and lower the contrast on the way in (`uSoft`, `inksticker_short`), and test it at ss 0.4 first.
  A fast camera run along striped rock flickers too (40 %): even out the layers' brightness, not their colours, while it races (`uRush`, `trompe_short/scenes/3d/lib/section.js`).
  A 10 fps `quickview` tells `flash.py` nothing (false alarms, and real flicker missed): **run `python3 tools/quickview.py 1` once before the full render** (every frame, ~25 min) and put it
  through `flash.py` and `pops.py`. In the trompe film they found six mistakes only after three hours of rendering (parts that appeared in mid-air, a cone that popped up, the flicker).
- Before the full render, look at one still per shot **at full size (1:1 crops)**: contact sheets hide dotted lines, bands and sparkles. Look at
  the first pieces while the rest renders. After it, `tools.scan` finds pops (a `.visible` that switches mid-shot) and `tools/pops.py` the
  small ones: check that each is a cut or meant. Every glow, arrow and highlight has to rise from nothing over a few frames, and a wheel needs a run-up and a
  slow-down. Interpolate a slow-motion simulation between its steps, or it stutters.
- A shot that shows a movement (rocking, tipping) needs the whole object in frame and two or more full swings: the hook's stop cut the stone in half, and only a strip of the preview showed it.
- Polished tops facing a window: work out the camera azimuth of the window's mirror image first (`rattleback_short`: -39 degrees) and keep every camera off it, or the marker washes out.
- A jet of water drawn as a chain of rings: each ring must be one bit of water that falls with the clock (born on a fixed grid of moments), with finer ones where the water starts, stops and lands. Rings at
  fixed ages make every tail flicker or fall in steps (`streams.js`: take it from `spiralpump_short`, `ram_short` has the old one).
- Something that spins fast outside the picture still throws its shadow into it, and that flickers: turn the unseen part slowly (`wring` in `spiralpump_short`).
- `colours.py` can also say NEARLY BLACK AND WHITE: give the real thing its real tones (from photographs) and the room some low sun, never a tinted stage (`ionwind_short`). A floor made of a ring needs an inner radius of 0, or its hole shows as a black dot.
- Something the eye must follow (a ball of heat through a wall) needs an even speed (`steady()` in `vortexac_short/scenes/3d/VortexAC.js`), 1.5 s or more and 5 blur samples: cubic easing along a long pipe
  did it in six frames of ghost dots, which stills hid. Look at 8 frames in a row of every shot with a fast part.
- Something that drops into a shot exists only from the top of its fall: the same parabola run further back throws it up out of nowhere (the bead in `rattleback_short`; only frame-by-frame strips of the finished shot showed it).
- What goes slack or buckles must not bow out by the plain square root of its slack: that is infinitely fast at first, so the bend stands there in one frame. Ease the first bit of slack
  (`bow` in `muscle_short/scenes/3d/lib/joint.js`). `tools/pops.py` shows it as a jump whose frames **after** it stay as calm as those before.
- A film that `colours.py` calls nearly black and white, or that looks dull, needs no new render: `GRADE` in `config/style.py` (`muscle_short`) gives `assemble.py` and `cover.py` a little more colour and lighter
  middle tones under the lettering. Never ffmpeg's `eq=saturation`: it tints everything green.
- When the voice names one of two mixed things, let the other fade into the background for those words (`uFoc` in `inksticker_short/scenes/3d/lib/micro.js`).

### Sound
- Effects under the voice: SFX normalised 8 LU under it and ducked 5 dB; music 12 LU under and ducked 6 dB.
  Where water or machines are the star: 6.5 LU, and spread round the listener (`wide()` in `trompe_short/tools/assemble.py`; mono stays the same).
- Keep music in whole phrases: lock the tempo to a scene clock that is a whole number of bars, and wrap the reverb
  and SFX tails round onto the start. The limiter delays the sound by 5 ms, which clicks at the loop: `master()` in `inksticker_short` feeds it the loop and cuts the delay off.
- A simulated object can play its own sound: slide from the recorded contact speed, knocks from the load's peaks (`stone_track` in `rattleback_short/tools/sfx.py`), so sound and picture can't drift.

### Files and Git
- If a brief requests unrestricted video size, use quality-based encoding and deliver oversized masters in the workspace. Keep the reproducible project and smaller publishing assets in Git.
- `.gitignore` in each Short keeps frames, stills, caches, stems and audio out of git. Finals are committed, but GitHub refuses files over
  100 MB: `tools/assemble.py` keeps them under 95 MB. Never `git add -A` while it runs.

## The library: what each Short built (reuse it)

| Folder | What's in `scenes/3d/lib/` and `tools/` |
|---|---|
| `geothermal_short` | **a cut through the ground from the desert to hot granite** (`deep.js`: 1 unit = 100 m, wells that bend anywhere, grow with a bit at the tip and fill with cold or hot water, up to 30 cracks that open one by one, rock that heats with depth and cools round given places), **water that seeps through a rough crack between two wells** (`tools/seep.py`: Darcy flow with stream lines and heat; branching cracks for close-ups), a six-blade drill bit that turns a corner, a hole that fills and cracks solid rock (`bore.js`), sand that props a crack (`sand.js`), a dial, a cut-open vessel in which a second liquid boils, vapour and a radial turbine (`plant.js`), a server hall with a wave of light (`hall.js`), oven with cookies, cast-iron radiator (`home.js`), Nevada desert from real relief, drilling rig, wind turbine, solar panels, binary plant, day to night (`desert.js`). Music: A minor to C major, a felt piano that runs down (cold) and a marimba that runs up (hot). SFX: grinding bit, plunge down a pipe, cracks of any size, straining pump, sand, seeping water, pipes near and deep, boiling, turbine run-up, server hall, relays |
| `ionwind_short` | **MIT's ionic wind aeroplane** (`plane.js`: skin that comes off the ribs, pod that opens from the nose, charged wires and strips), a sports hall with track, curtains, trusses and low sun through far windows (`hall.js`), a rail cart with a propeller engine or an electrode frame, a turbofan cut open (`rig.js`), one wire and one strip with computed field lines and ions that run along them (`pair.js`, `tools/field.py`), **a gas of real collisions** whose list of bumps drives picture, counter and notes alike (`tools/gas.py`, `gas.js`), thousands of balls as impostors with true depth, cheap (`balls.js`), batteries, inverter, transformer and voltage ladder (`conv.js`), charged plates, soda can, seat (`bits.js`), even lines of air over a wing, launcher with a team, ten flight paths (`extras.js`). Music: B minor to D major, a felt piano that hands its notes on to harp, strings and flute. SFX: propeller and jet that a strike cuts off, soft ionic hiss, big hall, electrons, a push on each bump |
| `trompe_short` | **an underground machine and its landscape from one plan** (`plan.js`: levels, radii, river bed, rock profile, shared by JS and GLSL), a cut face that follows a ray into every hole it meets (`section.js`: strata, concrete, hatched steel, water, air; a pipe, a chamber, a passage and a second shaft that are dug on screen), 3500 bubbles that sink, shrink by Boyle's law and turn crimson, drift out in the chamber and gather under its roof (`bubbles.js`), a mountain river with a pool, a whirl into a bell mouth, a five-metre fall and a gorge, spruces, golden larches, snow that comes and goes with the years (`world.js`, `nature.js`), glass pipe with a ring of air tubes, air main with valve and jet (`rig.js`), a piston compressor cut open (`comp.js`), a rock drill cut open, timber headframes and pipeline (`works.js`). Music: E flat major, a falling piano (water) and a rising marimba (air). SFX: river, falls, funnel, water in a pipe with bubbles whose pitch rises with depth, tubes that suck, cavern, air jet, rock drill, compressor |
| `spiralpump_short` | **a spiral pump from solver to screen** (`plugs.js`: plugs of water and pockets of air as a chain of manometers for any number of loops, angle and height, with spilling; `tools/plugcheck.mjs`), a clear pipe bent in the vertex shader that grows loop by loop and shows water, crimson air, a running push or one pocket alone (`buildCoil` in `wheel.js`), timber paddle wheel with buckets that fly off, scoop, bearing, a rotary sleeve cut open with twine packing, a clear hill pipe with slugs, a hose that wrings itself (`wheel.js`), `ram_short`'s hillside with a cliff, a tank and **a stream that can be cut open** (`world.js`: `cutOpen`; `dull(k, material)` takes colour out of a meadow), a wet cabbage field (`field.js`), a ram's beat in 8 lines (`rambeat.js`). Music: D major 6/8, a harp that goes round, one more for each loop. SFX: paddles on the wheel's real angle, a mouth that gulps water and air, slugs, a hose being wrung |
| `rattleback_short` | **a rigid-body stone from solver to screen and sound**: one implicit solid gives mass, inertia, stiff contact with friction (`tools/rattle.py`: `runs`, `check` with half-step, energy, mirror-image and untwisted tests) and the GLSL shape with its own soft shadows, reflections and occlusion (`stone.js`, up to six stones at once); **a body that changes shape on screen** (flat, round, twisted: `shape.js`), axes of jade, flint, slate and jasper on green baize with tags, a printed page whose figure draws itself (`papers.js`), polished basalt, limestone slab with window light, a view from below through a glass plate with height rings, a see-through mode with two axes, a live push arrow, energy bars read from the simulation, a copper bead that taps (`marks.js`), numbered "tries" as titles and a word that is struck out (`type.js`). Music: D dorian marimba, harp and reed whose figure runs backwards after each reversal and thins out as the spin drains. SFX: `stone_track` (slide and rock from the simulated contact speed and load), stone being worked, pen, paper, bead |
| `vortex_short` | **a real vortex ring from solver to screen**: axisymmetric Navier-Stokes with a glass tube and piston (`tools/ring2d.py`), flow maps, threads, drifting specks and marked drops (`tools/ringmap.py`), dye outlines for perfect cross-sections (`tools/dyelines.py`), 3D breakup into turbulence (`tools/ring3d.py`), a ray-marched volume of dyed water that can be sliced by a sheet of light and turned back into 3D (`ring.js`), open deep-blue water with light shafts and streaking specks (`water.js`), glass tube, piston and clamp (`tube.js`), toroidal bubble seen from below (`bubble.js`), smoke ring, Mount Etna's crater from real relief with steam rings (`etna.js`), arrows, trails and lit drops of constant screen width (`marks.js`), `tools/st.sh` (a few stills side by side). Music: A major, a turning harp circle with celesta, cello and clarinet that loses its beat when the ring does. SFX: deep water, turning water, push, blade of light, rising bubble ring, puff |
| `vortextube_short` | **a compressible gas that spins and splits into hot and cold** (`tools/vt2d.py`: 2D swirling Navier-Stokes with energy, 3 min; `tools/bake.py`: streamlines and flow maps), drawn as ribbons, pulsing streamlines and haze inside glass, a cross-section whose six rings lift out, rub and hand on energy, a parcel of air that swells and cools, streams in any pipe (`air.js`), a vortex tube that explodes into its parts, grows frost and can be cut, with bolted plates, split clamps and a dial (`rig.js`), pipes that mix two streams, a milling cutter with chips, a whirlpool with a leaf (`sets.js`), drops that hiss away on hot metal, steam, cold mist, a trail (`fx.js`), the house look throughout since the remake (its first version, a green workshop with brass, was too colourful and too glossy for the user), numbered clues, struck-out words and temperatures that count (`type.js`). Music: B minor to D major, celesta (cold) and cello (hot) that start on one note and move apart. SFX: air that circles (`whirl`), flame, ice, frost, sizzling drop, jet, clue, layers that rub, milling, dial needle |
| `inksticker_short` | **a sticker built layer by layer** (`sticker.js`: adhesive, copper coil and chip on dark film, electrodes, ink, clear skin; opens, bends, turns clear along a scan line) with **e-paper that is written pixel by pixel** and shows its capsules up close (`EPAPER`), a modern phone with a live screen and a back that turns clear (`phone.js`), real magnetic field lines of a coil (Biot-Savart, `field.js`), ink capsules between electrodes with simulated pigment (`micro.js`, `tools/capsim.py`: swap, flip, drift), polymer chains that press particles together (`nano.js`), labelled tins, coffee beans, a big copper toggle switch (`shelf.js`), chip memory that fills bit by bit (`buildMemory`), 1-bit pictures and price labels (`tools/picture.py`), green linoleum desk in sunlight, dusk or night with a window's leaf shadow, cup and plant (`studio.js`), cafe shelf with wood, tins, copper scoop (`shelf.js`), titles as a transparent layer (`tools/typelayer.py`), colour versions of the one-bit pictures (`tools/colour.py`), before-and-after sheets (`tools/compare.py`). Music: E minor to G major, a low and a high piano note that take turns until both ring together. SFX: haptic tap, pixels turning over, field hum, electrons, code blips, oil, toggle switch |
| `ram_short` | **a hydraulic ram that can be cut open anywhere** (`ram.js`, `tools/castings.py`: SDF castings with matching hatched sections), water that flows, spurts and carries pressure inside it (`flow.js`, `sim.js`: strokes by hand or a beat clock), pipes that open along any stretch (`pipe.js`), jets and drops of water (`streams.js`, `drops.js`), an alpine hillside in daylight with stream, weir, spruces, grass, chalets, water tank, snow and day-night (`world.js`; far peaks from real relief, `tools/range.py`), a Montgolfier balloon (`balloon.js`), old pipes on a kitchen wall (`house.js`). Music: G major alpine workshop (zither, plucked bass, short strings, horn) that gains a layer with every new part. SFX: ram beat, water hammer, pipe knock, rush in a pipe, brook, balloon burner |
| `magnetgear_short` | **computed magnetic fields** (`tools/magnet.py`: 2D magnetostatics of a pair of wheels, a coupling, and a coaxial gear with or without its steel; torque, push on each magnet, flux in each piece; `field.js` draws live field lines with running pulses for any angle), magnet wheels, a rotor, rings of magnets that fly home one by one, 26 laminated steel pieces that light up with their flux, a housing that opens on hatched cut faces, brake jaws, flying arrows (`gears.js`), **the look and captions the user wants (now `kit/look`)**, involute gears that glow, wear and take oil (`geo.js`: `toothRing`, `contacts`), brushed and turned steel with anisotropy, enamel magnets with pole letters (`metal.js`), dark studio (`studio.js`), one clock table for every angle (`clocks()` in `export.py`). Music: E major, two glass voices that never sound together, then eleven notes to two. SFX: hum from a wheel's own clock (`spin`), tooth clicks, grinding, oil, magnet snaps, attract, repel, slip, hop, brake |
| `valve_short` | **real 2D fluid simulation of any channel** (`tools/lbm.py` lattice Boltzmann, `tools/flow.py`: one recorded sequence per shot with white dye, crimson dye for water a loop has turned back, and tracer particles), channel plans as distance fields (`tools/valve2d.py`), a milled steel block behind glass that shows the recording at depth (`valve.js`, ray-marched face, loops that can be cut one by one with `uCut`), stand, spout, jar, gauges, glass piston shaker with a crank, end mill with chips, flap valve that wears and is thrown out (`parts.js`), patent sheet that fills with water, phone whose back lifts off (`sets.js`), dim test hall in daylight (`studio.js`). Music: D major clockwork (harp runs that rise for forwards and trip over their echo for backwards, clarinet, marimba). SFX: milling, chips, flap slam, piston stroke, tangled water, pen, phone lid |
| `inca_short` | walls of any cut from one tool (`tools/walls.py`: jigsaw, twelve-angled stone, cyclopean, square courses, paving, niches, broken plaster) as rigid stones moved by a small texture (`stone.js`, with an `ext` hook for other surfaces), rigid-body quakes and a collapsing building (`tools/shake.mjs`, Rapier, played back from `assets/sim`), colonial Cusco street with tiles, balcony and plaster (`street.js`), church front with bells and tiles that falls (`church.js`), Inca masons in woven tunics (`people.js`) who grip a stone in both palms, bend as far as they need and let it rebound (`mason()`, `swing()` in `Inca.js`, `armTo` in `body.js`), rough block that flakes into a dressed one, river cobbles, iron tools that rust away (`yard.js`), trial fitting with crushed-dust marks (`fit.js`), knife with a bending blade (`knife.js`), egg in a straw nest (`egg.js`), Andean sky, hills and bunch grass (`world.js`). Music: E minor pentatonic (quena, charango, bombo). SFX: stone knocks and seats, grinding, blade on stone, tremor, church bell |
| `nostril_short` | **a realistic textured human** (`human.js`; MakeHuman CC0 base, built by `tools/human.py`, `mh.py`, `body.py`): 4K painted skin with light under it, nostrils you can fly into, strand hair, brows and lashes, wet eyes, face-muscle morphs, baby, child and old man, pointing hand, T-shirt, arms; inside of a nose with folds that swell, dry and crack, and a cutaway (`nose.js`, `tools/nasal.py`), vein with flowing red cells (`vein.js`), beating hairs with mucus and dust (`cilia.js`), glass head with a grown brain and nerve pulses (`xray.js`, `tools/brain.py`), visible air (`air.js`), rose, bed with a roll-over, 700 balloons (`props.js`, `tools/balloons.py`), white-and-red plaques. Music: A minor, marimba and plucked strings that trade places. SFX: sniffs (open or blocked), swelling tissue, balloons, bed sheets |
| `windscreen_short` | **whole realistic people in uniform** (`tools/crew.py` -> `crew.js`: the textured head of `human.js` on a boned body with shirt, trousers, belt, shoes, flying tie, frost, and hands that grip, cup, pinch or point; three faces; poses with IK in `acting.js`), a 1960s jet with real window cut-outs and a cut-open side (`jet.js`: `hull(z, a)`, `depthIn`, `trim`), cockpit with dials and levers (`cockpit.js`), sky from orbit-blue to a land of fields under broken cloud (`sky.js`), runway and tyres, visible wind, papers and mist (`fx.js`), window cutaway with pressure arrows (`section.js`), threaded countersunk bolts and a slipping thread (`bolt.js`), night hangar with a mechanic (`hangar.js`). Music: D minor bed locked to the cuts. SFX: decompression, gale, flapping cloth, ratchet, slipping bolt, tyres |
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
| To help power Google's data centers, engineers drilled a mile and a half underground, then turned the drills sideways, but why? (enhanced geothermal wells, four problems: solid rock, too few cracks, too cool for steam, rock that cools down) | `geothermal_short/` | 73.5 s | in progress (final render running 2027-01-02) |
| Pump air into this tube and it pulls itself shorter, like a muscle, hard enough to lift a car engine (the McKibben artificial muscle, four problems: stiff motors, rubber that only swells, turning swelling into pulling, a muscle can't push) | `muscle_short/` | 69.4 s | delivered 2027-01-02 |
| This plane can fly without a propeller or a conventional jet engine, so what's pushing it forward? (MIT's ionic wind aeroplane, 2018, four problems: nothing may spin, air has no charge, so few ions, every gram counts) | `ionwind_short/` | 69.3 s | delivered 2027-01-02 |
| If this tiny tube can produce freezing air without a single moving part, why aren't we using it instead of air conditioners? (vortex tube against air conditioner, three problems: the hidden compressor, cold isn't cooling, the bill; answers the vortex tube film's comments) | `vortexac_short/` | 66.8 s | delivered 2027-01-01 |
| If you've seen a hundred ram pump videos, this one is for you (the Wirtz spiral pump, four problems: height, one loop, shrinking air, twisting pipe) | `spiralpump_short/` | 68.8 s | delivered 2026-12-31 |
| How can the same air produce both heat and cold? (the Hilsch vortex tube, three clues: spin, pressure, friction) | `vortextube_short/` | 71.4 s | delivered 2026-12-28; remade in the calm house look 2026-12-29 |
| This stone refuses to spin clockwise, so it stops, shakes and turns itself around (the rattleback, built in three tries: flat, round, twisted) | `rattleback_short/` | 64.9 s | delivered 2026-12-28 (new script and cut; the first, 40 s, was 2026-12-27) |
| This ring is made of nothing but water, so why doesn't it fall apart? (vortex rings, bubble rings, Etna's smoke rings) | `vortex_short/` | 70.7 s | delivered 2026-12-27 |
| These two gears never touch, yet one is turning the other (magnetic gears, four problems and the ring of steel) | `magnetgear_short/` | 72.0 s | delivered 2026-12-26 |
| This sticker has no battery, yet the picture stays (battery-free E-ink sticker, three problems: power, picture, memory) | `inksticker_short/` | 72.5 s | delivered 2026-12-26; new look as `inksticker_short_v2.mp4` 2026-12-27 |
| Tesla invented a valve with no moving parts (the Tesla valve, five problems and five fixes) | `valve_short/` | 69.3 s | delivered 2026-12-26 |
| In 1990, a pilot was sucked halfway out of his cockpit window, and he lived (British Airways Flight 5390) | `windscreen_short/` | 71.9 s | delivered 2026-12-25 |
| This pump pushes water up a mountain with no motor, no fuel and no electricity (the hydraulic ram pump, six problems and six fixes) | `ram_short/` | 72.4 s | delivered 2026-12-25 |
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
