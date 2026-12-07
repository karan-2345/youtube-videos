# CLAUDE.md: how to make a "Cut-away" Short in this repo

Read this first in every new chat. The user makes short 3D-animated "how it works" videos for YouTube Shorts and
Instagram Reels: the same genre as Zack D. Films (one surprising fact, about 30-40 s), but in our own look, with our own
characters and scripts. Never copy another channel's characters, style, scripts or titles.

The user writes short messages in simple English. Answer in short, plain sentences. Show pictures (stills, contact
sheets) instead of describing them.

## Where things are

| Folder | What |
|---|---|
| `tattoo_short/` | Short 1: why tattoos don't wash off (done) |
| `wrinkle_short/` | Short 2: why fingers wrinkle in water (done, v2 with the realistic finger) |
| `shrimp_short/` | Short 3: the pistol shrimp's snap (done) |
| `gpu_short/` | Short 4: how a GPU works, CUDA and AI (the newest; copy from this one: v2 quality kit, male voice, engagement ending) |
| repo root (`build.py`, `scenes/`, `config/`, ...) | an older, longer chess Short on a different pipeline: leave it alone |

Each Short folder has `README.md` (what happens, commands), `HANDOFF.md` (status, measurements, decisions, gotchas),
`research/notes.md` (every claim with its source and FLAGs) and `final/` (the delivered video, clean video, .srt,
cover and upload notes, kept in git).

## The workflow (stop for the user's OK at the two marked steps)

1. **Topic.** Offer 4 topics with AskUserQuestion. For each, give the hook sentence, the mechanism in one line, what we
   would show, and mark one "(Recommended)". Prefer solid, surprising science that the "Cut-away" look can show (the
   real thing first, then a slice of it). Check that Zack D. Films hasn't made it: search their channel
   (`@zackdfilms`) with vidIQ if it has credits, otherwise web search, and say that a web search isn't conclusive.
   Already covered by them (drop): knuckle cracking, bruises, onions, goosebumps, quicksand.
   If the user names the topic, skip the options and go straight to research.
2. **Research.** Find the primary papers and write `research/notes.md`: one row per claim, the source, and FLAGs for
   anything contested or estimated. The script must not say more than the sources do.
3. **Script, STOP 1.** Write `config/narration.src.md` (about 95-100 words, 4-5 beats, one scene per beat, about 35 s)
   and `research/beat_plan.md` (what each scene shows). Rules: the hook lands in the first sentence; every sentence
   starts with a connective or an explicit link to the one before; no fragments, colon reveals or mic-drop kickers;
   every spoken number is a `{{fact}}` token from `config/facts.py`. Send the script as a table (scene, narration,
   what you see) with the careful-wording notes, commit it, and wait for "approved".
4. **Look test.** Before building every scene, render one 4-5 s look test of the hook at full quality (see
   `gpu_short/scenes/3d/LookTest.js`) and send it with a v-old/v-new frame comparison; the user judges quality from
   pictures, not descriptions.
5. **Build.** Copy the newest Short folder (see "Starting a new Short" below). `python build.py tts` measures the
   voice; put phrase anchors in `scenes/3d/export.py`; write the actors in `scenes/3d/lib/<topic>.js` and one file per
   scene (`scenes/3d/S0x_*.js`, every event on a phrase anchor). Check key moments with
   `python build.py stills <scene> t1 t2 ...` and look at the PNGs before rendering anything.
6. **Render.** `python build.py scenes --workers 3`, run in the background (about 1-1.5 h on the cloud machine's
   software WebGL). Then contact sheets of every scene, `build.py final`, and check: loudness about -14 LUFS (ebur128
   on the final file), caption text == script, the loop (first frame vs last frame of the _clean video), a contact
   sheet of the captioned final. Then `build.py cover`, `build.py upload` (fix the .srt path in upload.md to
   `<name>.srt`), copy the deliverables to `final/`, write the Final section of `HANDOFF.md`.
7. **Deliver, STOP 2.** Commit, push, send the video and the cover with SendUserFile, and summarise in a few lines.
   Changes the user asks for afterwards go in as v2 (keep the HANDOFF honest about what changed).

## Hook and engagement (the user's priority: reach dies when people skip in the first 2-3 s)

- The first sentence is the hook, under about 4 s, with the shocking half first. Offer 2-3 hook options at STOP 1.
- Frame 1 is already moving (no fade-in, no logo, no title card) and the hook is on screen too, for muted viewers.
- Something big happens by about 1.5 s (a reveal, a dive, a cut-away opening).
- End with an easy question everyone can answer (comment), a "send this to a friend who..." line (share), like /
  comment / share icons on screen, and a loop back to the first frame. Put a reply-bait pinned comment in upload.md.
- Background music and sound effects on every event, always.

## Quality bar (the user rejected flat, "not clean" v1 animation)

- Use `gpu_short/scenes/3d/lib/gpu2.js`: `studio()` (softbox reflections, a spotlight with soft shadows, a mirror
  floor), `shadows()`, characters (`makeBots`: instanced robots with visors, tiles, poses), `Kinetic` (hook text that
  pops word by word), `back()` easing (overshoot) for pops.
- Post settings per scene: `dof: true` with `look(t)` returning `{focus, aperture}`, `bloom`, `grade` (contrast,
  saturation, split tone, lens fringe), and `blurSamples` 2 normally, 3-4 on fast camera moves (real motion blur).
- The camera is always moving. Join scenes with camera moves (dive, whip, crane) and quick 0.12 s cuts, not long
  crossfades. Avoid long whips through empty space (black frames).
- Tell the story with characters doing things (workers, a crowd, a stadium card stunt), not diagrams alone.
- The three.js skills in `.claude/skills/` (r186, the version used here) cover lighting, materials, post-processing.

## The look ("Cut-away")

- 1080 x 1920, 60 fps. Everything that matters stays inside the middle 3:4 (y 240-1680), Instagram's grid crop.
  Word captions sit in the band y 1330-1490, so labels and subjects stay above it.
- The real thing first, then a clean slice or block cut out of it, lit like a specimen. One idea per scene.
- Labels: Inter ExtraBold, short, uppercase, on dark pills (`.lab` in `scenes/web/overlay.css`). Cinnabar `#E0502F`
  is the one accent: the spoken word in the captions and the one label that matters per scene.
- One concept = one colour in every scene (`config/style.py`), and every coloured thing is also labelled.
- Hedges on screen too: if the script says "might" or "estimated", a label says so (STILL DEBATED, ESTIMATED).
- The last frame equals the first frame (the loop). Drive all ambient motion from a time that is 0 at both ends.
- Voice: Kokoro `af_heart` at 0.95 (Shorts 1-3), or the expressive male voice (Chatterbox, `gpu_short/tools/chatterbox_tts.py`;
  setup in `gpu_short/HANDOFF.md`) when the user wants a male or expressive narrator. Send 3-4 voice samples at STOP 1.
  Check every Chatterbox take with speech recognition (it can slur or skip words) and swap bad takes by seed.
- Music: the series' marimba bed (`tools/music.py`) moved to a new key for each Short (the GPU Short adds a soft kick).
  Every sound effect is synthesized in `tools/sfx.py` (no third-party audio); scenes list their cues as
  `[t, sound, dB, (length)]`.

## Starting a new Short

Copy from the newest folder: `.gitignore`, `build.py`, `config/` (`__init__.py`, `events.py`, `facts.py`,
`style.py`), `tools/*.py`, `scenes/web/` (not `node_modules`), `scenes/3d/export.py`, `scenes/3d/lib/cut.js`,
`assets/fonts/`. Symlink `assets/models` -> `../../tattoo_short/assets/models` and `scenes/web/node_modules` ->
`../../../tattoo_short/scenes/web/node_modules`. Then rename: the output name in `build.py` (`cmd_final`), the title in
`tools/narration.py`, the palette and `SCENE_ORDER` in `config/style.py`, `tools/cover.py` (frame and title lines),
`tools/upload.py` (titles, description, sources, hashtags, pinned comment), `tools/music.py` (new key).

## Technical gotchas

- Rendering is three.js in headless Chromium with SwiftShader (no GPU): about 1.5-3 frames/s on 3 workers for the
  lighter scenes (a full Short renders in 15-25 min; the finger Short took 90). Keep shaders cheap, avoid transmission,
  and check stills before a full render. `post.bloom` (gpu_short's runtime.js) adds glow cheaply.
- Every frame is a pure function of t: no `Math.random`, no clock (use `rng(seed)` from `runtime.js`).
- Motion-blur sub-frames can ask for negative times, so wrap phases as `((x % 1) + 1) % 1`.
- A scene's `setup()` returns `{scene, camera, post, blurSamples, update(t), cues}`; `look(t)` can change exposure.
- Labels and HUD discs are placed in pixels; keep them inside x 64-1016 and y 240-1300.
- `renders/`, `audio/`, `narration.md`, `assets/models` and `node_modules` are git-ignored; `final/` is committed.

## Git and privacy

- Work on the branch the session names, commit with the attribution lines the session gives, and push. Don't open a
  pull request unless the user asks.
- No model names or IDs in commits or files. The user's email and personal details stay private.
