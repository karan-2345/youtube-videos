# How a GPU works: a vertical Short (1080 x 1920, 60 fps, about 58 s)

The fourth Short in the "Cut-away" series. The user chose the topic (GPUs and CUDA, 60-70 s, a male expressive voice,
a hook that stops the scroll in 2-3 s, prompts to like, comment and share) on 2026-12-06. v1 was delivered that day;
v2 (2026-12-07) is a rebuild after their feedback: a new hook ("What happens inside"), a calmer, softer voice, robot
characters, a studio look (soft shadows, mirror floor, depth of field, motion blur, grade) and quick cuts on camera
moves.

What happens on screen (v2):
1. The hook: our own graphics card on a mirror floor, WHAT HAPPENS INSIDE YOUR GRAPHICS CARD? popping in from frame 1.
   It explodes open, the camera dives onto the die and rows of robot workers wake up on "play".
2. GPU vs CPU: 16,384 small workers jump up together; 16 big "genius" robots take jobs one after another; the crowd
   stamps a "+1" all at once.
3. A stadium card stunt: the robots' tiles make the game picture (8,294,400 pixels, about 500 each, 60 times a second).
4. 2006 · CUDA: a real CUDA function types out and a wave flips every tile from a colour to a number (any math).
5. AI is multiplying grids of numbers; 2012 (two gaming cards, 26.2% vs 15.3% error); a hall of racks (24,576 GPUs).
6. Which GPU do you have? A robot waves from the card, comment bubbles stream up, then COMMENT, SHARE and LIKE. The
   ending loops back to the first frame.

Built with three.js and ffmpeg on the series' pipeline, plus bloom, depth of field, soft shadows and a grade
(`scenes/web/runtime.js`), the v2 kit (`scenes/3d/lib/gpu2.js`) and an expressive male voice (Chatterbox,
`tools/chatterbox_tts.py`). Status and files: `HANDOFF.md`. Claims and sources:
`research/notes.md`.

    TTS_PYTHON=<venv>/bin/python python build.py tts   # voice + timings (Chatterbox, see HANDOFF)
    python build.py stills S00_Hook 0 1 2.4             # PNG stills of a scene at chosen times
    python build.py scenes                              # render S00-S05 (three.js, headless Chromium)
    python build.py final                               # mix, captions, master -> renders/final/
    python build.py cover                               # renders/final/cover.png
    python build.py upload                              # renders/final/upload.md

`assets/models` and `scenes/web/node_modules` are symlinks to the tattoo Short's copies (git-ignored).
