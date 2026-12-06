# How a GPU works: a vertical Short (1080 x 1920, 60 fps, about 54 s)

The fourth Short in the "Cut-away" series. The user chose the topic (GPUs and CUDA, 60-70 s, a male expressive voice,
a hook that stops the scroll in 2-3 s, prompts to like, comment and share) on 2026-12-06 and approved script v1, the
hook "More math than Earth" and voice 1 the same day.

What happens on screen:
1. The hook: a graphics card of our own design, fans spinning, MORE MATH THAN 8.2 BILLION PEOPLE on screen from frame
   1. The cover opens like two doors, the camera dives onto the die, 16,384 cores ignite and a counter races to
   82.6 TRILLION a second. On "video games" the cores turn into a game picture.
2. CPU vs GPU: 16 big cores pulling jobs one by one, 16,384 tiny cores firing together.
3. A game frame breaks into 8,294,400 pixels that all get the same math, 60 times a second.
4. 2006 · CUDA: the cores do any math; a real CUDA function types out; thousands of threads march in warps of 32.
5. AI is multiplying grids of numbers; 2012 (two gaming GPUs, 26.2% vs 15.3% error); the AI boom (server racks);
   a tensor core.
6. Which GPU do you have? Comment bubbles, then COMMENT, SHARE and LIKE icons. The ending loops back to the first
   frame.

Built with three.js and ffmpeg on the series' pipeline, plus a bloom pass (`scenes/web/runtime.js`) and an expressive
male voice (Chatterbox, `tools/chatterbox_tts.py`). Status and files: `HANDOFF.md`. Claims and sources:
`research/notes.md`.

    TTS_PYTHON=<venv>/bin/python python build.py tts   # voice + timings (Chatterbox, see HANDOFF)
    python build.py stills S00_Hook 0 1 2.4             # PNG stills of a scene at chosen times
    python build.py scenes                              # render S00-S05 (three.js, headless Chromium)
    python build.py final                               # mix, captions, master -> renders/final/
    python build.py cover                               # renders/final/cover.png
    python build.py upload                              # renders/final/upload.md

`assets/models` and `scenes/web/node_modules` are symlinks to the tattoo Short's copies (git-ignored).
