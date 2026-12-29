---
name: new-short
description: Make a new vertical Short for the user's channel end to end (idea or hook in, finished captioned video, cover and upload notes out) with the repo's house pipeline -- Kokoro af_heart voice, three.js scene, synthesized sound, -14 LUFS master. Use whenever the user asks for a new Short/Reel/video, gives a hook or an idea, or says "let's make this one".
---

# Making a new Short

Read `CLAUDE.md` first: it is the one source of context (preferences, pipeline, lessons, the library of what each
Short built). Then work through these steps without asking the user to re-explain anything.

**A topic alone is enough.** If the user gives only a topic (or just says "make a Short"), don't stop to ask: pick
the angle yourself, write ten hooks in the house style, choose the strongest, and build the whole Short end to end.
Name the hook you chose and two runners-up in the delivery message. Stop to ask only if the user asked to pick the
hook first, or if the topic can't be told truthfully in 60-70 s (then offer two narrower angles). With no topic at
all, take the best idea from `IDEAS.md`. Keep the user posted in a
line or two as each stage finishes; send files only when they're final.

## 1. Set up

- Pick a folder name `<topic>_short` (lowercase, one or two words).
- `python3 kit/new_short.py <topic>_short` copies the current best pipeline: the newest Short's files, plus the
  improved shared files listed in `BEST`, and the house look from `kit/look` on top (captions, titles, neutral matte studio, satin
  materials, palette: see "Colour", "Surfaces" and "Type" in `CLAUDE.md`, and `kit/look/sample.jpg`). It links three.js and writes empty starting points for `config/narration.py`, `config/facts.py`,
  `tools/export.py` anchors and shots, and the scene.
- `tools/sfx.py` and `tools/music.py` arrive with the template Short's sound library **and its placements**: keep the
  synthesizers you need and rewrite every placement for this Short.
- If the Kokoro models or Python packages are missing, run `bash kit/setup.sh`.
- Make a task list: facts, script + voice, scene + stills, preview, sound + music, render + assemble + checks, deliver.

## 2. Facts, then the script

- Research every claim (WebSearch; the web-fetch agent for pages). Write `config/facts.py` with sources and checks;
  `python3 build.py facts` must say ALL PASS. Note anything that is disputed or simplified.
- Write `config/narration.py`: about 185 to 210 words for 60 to 70 s. If the user gave a hook, use it word for word.
  The hook (first 2-3 s) gets the most care of anything. Beats of one or two sentences; sentences flow on
  conjunctions; no maths to follow; end on a line that loops back into the hook.
- `python3 build.py tts`, then `python3 -m tools.tts --phonemes` to check pronunciation; fix with `SAY`/`IPA_FIXES`.
- Direct the voice in `config/direction.py` (each beat split into phrases with pace, stress, pitch and pauses; see `lightbulb_short`):
  the user wants it expressive. A beat that isn't listed is read plainly.

## 3. Anchors and the scene

- Decide the colours first: a neutral stage, real materials in quiet tones, and one or two signal colours; write down what each one means. If a colour means nothing, it
  goes. Build machines from `m` (`materials.js`) in `studio.js`, and run `calm(set)` over every set, borrowed ones too. Nature and interiors keep natural, unpushed colours.
- The captions make themselves (`tools/captions.py`, don't restyle them). Titles, labels and counters go in `scenes/3d/lib/type.js`: few, short, white, no box.
- In `tools/export.py`, list `ANCHORS` (name, beat, phrase) for every word a visual or a sound must hit, and the
  shots in `shots()`. `python3 build.py export`.
- Plan the film as one joined-up story: each shot flows into the next by a camera move or a clean hard cut
  (`'cut@T'` in the camera keys), and frame 0 already moves and shows the promise.
- Build the scene in `scenes/3d/<Scene>.js` (+ `lib/`). Reuse what the earlier Shorts built: see the library table in
  `CLAUDE.md`. People (never ball-and-stick figurines) come from `quiet_short/scenes/3d/lib/person.js` in modern
  dress, `tunguska_short/scenes/3d/lib/human.js` in period dress; faces up close from `nostril_short/scenes/3d/lib/human.js`. Copy the NaN-safe `patch()` (`gecko_short`) and
  the `opaque_fragment` clamp (`damascus_short`). For something only an archived Short has,
  `git show archive/<name>:<path>` (see "The archive" in `CLAUDE.md`).
- Respect the safe areas in `CLAUDE.md` (top text, caption band, bottom labels, 3:4 crop).
- Check that every `A.xxx` in the scene exists in `scene.json` (else black frames), that no anchor shares a beat's
  name, and that `shaderErrors()` is empty at a time in every shot.
- Review stills on contact sheets (`Q="ss=1" node tools/capture.js stills ...`, `python3 tools/sheet.py name.png t...`),
  with the caption band drawn on; fix, repeat. Check camera moves near people or walls every 3-4 frames. Then
  `python3 tools/quickview.py 6` and look at frames from it, especially the hook, beside frames of `magnetgear_short`'s film; `python3 tools/colours.py
  renders/preview/quick.mp4` must say OK (a machine that fails: take colour out of the stage and the props first).

## 4. Sound

- `tools/sfx.py`: synthesize every effect and place it on anchors and the scene's clocks; voice the important moments
  (each myth busted, each reveal, each number), not every small motion.
- `tools/music.py`: a generated bed in a mood that fits; drums only in the middle so the end flows into the start.
- In `tools/assemble.py`, set the music's `drums`/`hush` spans for this Short.

## 5. Render, finish, check

- `nohup python3 -m tools.render_shots 4 > renders/render.log 2>&1 &` (the picture without lettering, shot by shot), then watch with a background
  `until` loop; plan about 2 h. Then `python3 -m tools.typelayer` (the titles as a transparent layer, a few minutes; the captions are burnt in by `assemble`).
- `python3 -m tools.assemble` and `python3 -m tools.cover` (cover = the hook frame with a two-word title).
- Check: ffprobe frame count and duration; ebur128 says -14 LUFS and true peak below -1 dBTP; SRT text equals the
  script; the exact last frame vs the first frame (a few levels); each final under 95 MB; contact sheets of about 60
  frames from the captioned final.
- Write `renders/final/upload.md` (4 titles, description with sources, Reels caption with hashtags and "Follow Visual
  Curve for bite-sized science!", pinned comment) and `HANDOFF.md` (status, measurements, decisions).

## 6. Deliver

- Commit the folder (and only the shared files you deliberately changed) and push to the session's branch.
- SendUserFile: the captioned mp4, cover.png and upload.md.
- Tell the user, briefly and in plain words: what happens on screen, what was checked, what wasn't (audio is checked
  by measurement only), and any fact that is simplified or disputed.
- Update `CLAUDE.md` as its last section says (one bullet per new lesson, a library row, the Shorts table, `BEST` in
  `kit/new_short.py` if you improved a shared file) and remove the idea from `IDEAS.md`. Commit and push.
- Open a pull request from the session's branch into `main`, titled with the Short's name, and tell the user it's
  ready for them to merge.
