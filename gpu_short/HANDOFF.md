# HANDOFF: "How a GPU works" (vertical Short, YouTube Shorts + Instagram Reels)

## Status 2026-12-06: v1 delivered, waiting for the user's review

The user asked for a GPU/CUDA explainer of 60-70 s ("more or less as per the script") with a male expressive voice,
a hook that wins the first 2-3 s, and prompts that make people like, comment and share. Mid-build they added: "should
also add background music and sound effect". They approved script v1 with the hook "More math than Earth" and voice 1.
The narration came out at 54 s with the fast, energetic voice; nothing was padded.

| Scene | Narration | What happens |
|---|---|---|
| S00_Hook 5.05 s | "This chip does more math than every person on Earth combined, and it was built for video games." | Frame 1 moves already: the card (our design), fans spinning, light sweeping, and MORE MATH THAN / 8.2 BILLION PEOPLE on screen. The cover opens as two doors at 0.8 s, the camera dives onto the die, the cores ignite from the centre and a counter races to 82.6 TRILLION (calculations every second, "if every person did 1 sum a second"). On "video games" the cores become a game picture (BUILT FOR GAMES). |
| S01_Cores 8.85 s | "That's because a CPU has a few big, clever cores that race through jobs one at a time, while a GPU has thousands of tiny cores that all work at once." | A CPU die (CPU · 16 CORES) with job blocks feeding each core one at a time, over a GPU die (GPU · 16,384 CORES) whose cores all fire on one beat. |
| S02_Pixels 7.73 s | "And games need exactly that, because every frame is millions of pixels, and each pixel needs the same little bit of math, 60 times a second." | The game frame on a monitor shatters into its pixels (8,294,400 PIXELS, in one 4K frame), they all flash on the same beat (SAME MATH, EVERY PIXEL), then snap back while the frames count up (X 60 EVERY SECOND, FRAME 1-60). |
| S03_CUDA 11.9 s | "Then in 2006, Nvidia launched CUDA, which let programmers use those cores for any math, not just graphics. So you write one tiny function, and the GPU runs it on thousands of threads at once, in teams of 32 that move in lockstep." | 2006 · CUDA over the die; the picture turns into colourful math (ANY MATH, NOT JUST GRAPHICS). A real CUDA kernel types itself out (`add<<<64, 256>>>`, 16,384 threads). Rows of glowing threads appear (THOUSANDS OF THREADS AT ONCE), then step forward row by row (1 WARP = 32 THREADS, with a bracket under one warp). |
| S04_AI 15.3 s | "And it turns out AI is mostly one kind of math, multiplying giant grids of numbers. So in 2012, a neural network trained on two gaming GPUs crushed a famous image-recognition contest, and the AI boom took off. Today, GPUs even have special cores just for that." | A x B = C (AI = MULTIPLYING GRIDS OF NUMBERS), every cell of C lit at once. 2012: two gaming cards (2 GAMING GPUS), then the error bars (26.2% vs 15.3%, lower is better). THE AI BOOM: a corridor of glowing server racks. TENSOR CORE: a gold block takes two 4x4 grids and pops out the answer in one flash. |
| S05_Ask 8.04 s | "So which graphics card are you using right now? Tell me in the comments, and send this to a friend who still thinks GPUs are just for gaming." | Back to the card. WHICH GPU DO YOU HAVE? Comment bubbles float up (RTX 3060, GTX 1650, RX 7800 XT, RTX 4090, Laptop GPU, RTX 4070). COMMENT, SHARE and LIKE icons pop on their words. The hook text returns and the camera lands on the opening shot (loop). |

### Final (v1, 2026-12-06)

`final/` (in git): `gpu_short.mp4` (captions burned in), `gpu_short_clean.mp4`, `gpu_short.srt`, `cover.png`,
`upload.md`.
- Measured: **54.37 s**, 1080 x 1920 @ 60, **-13.9 LUFS** integrated (ebur128 on the final file), -2.0 dBTP, LRA 2.3 LU.
- Mix: voice -17.6 LUFS (Chatterbox is louder than Kokoro); music 13 LU and SFX 9 LU under the voice (the series uses
  16 and 10; raised here because the user asked for more music and sound), music ducked under the voice.
- Captions: identical to the script (checked word by word). The narration was checked with speech recognition
  (faster-whisper small.en): every word is there.
- Loop: last frame vs first frame mean difference 3.8 / 255, the same as one ordinary frame step (the fans turn
  4 degrees a frame), so the seam is invisible.
- Renders (SwiftShader, 3 workers): S00 208 s, S01 162 s, S02 135 s, S03 258 s, S04 285 s, S05 215 s (about 21 min).
- Checked by eye: stills of every scene's key beats, 8 frames per scene video, 14 frames of the captioned final, the
  loop pair, the cover. Audio checked by measurement only, not by listening.
- Cover: S03 at 0.2 s (the die as a game picture, before any label) with "THIS CHIP BEATS / 8 BILLION PEOPLE /
  AT MATH".

## Decisions

- **The hook is built for the first 2 seconds.** No fade-in, no logo: frame 1 is the card in motion with the claim on
  screen (for muted viewers), the doors open at 0.8 s and the cores ignite by 1.6 s. The spoken hook is one sentence
  of 4.2 s, with the shocking half first.
- **Engagement on purpose.** An easy question everyone can answer (their GPU), example answers floating up so people
  copy the pattern, a "send this to a friend who..." line for shares, a like icon, the loop, and a pinned comment
  ("this video about GPUs was rendered without a GPU"), which is true and invites replies.
- **The voice:** Chatterbox (Resemble AI, MIT licence), its built-in male voice, exaggeration 0.7, cfg 0.3, run on
  the CPU (about 4x slower than real time). Each sentence's take is chosen by seed (`VOICE_SEEDS` in
  `config/style.py`): every take was checked with speech recognition and for pitch (all 121-142 Hz), and the hook's
  first take ("this chipped of") was replaced. Chatterbox adds Resemble's inaudible Perth watermark.
- **Bloom** (`cfg.bloom` in a scene's post settings) makes cores, code and LEDs glow; it runs at 1/4 and 1/8 size,
  so software WebGL stays fast.
- **Our own card**: no brand's shroud, logo or colours; the series' cinnabar is its light bar.
- **Numbers on screen are facts** in `config/facts.py` (82.6 TFLOPS, 16,384 cores, 8.2 billion people, 8,294,400
  pixels, 26.2% and 15.3%), the spoken ones too (60, 2006, 32, 2012, two).

## Setting up the voice on another machine

    python -m venv tts && tts/bin/pip install chatterbox-tts "setuptools<81"
    TTS_PYTHON=$PWD/tts/bin/python python build.py tts

The model (about 3 GB) downloads from Hugging Face on first use. In the cloud session the environment needed
huggingface.co and us.aws.cdn.hf.co allowed (added to the "youtube-videos" environment on 2026-12-06). The cached
takes live in `audio/tts/cache` (git-ignored); the same seed gives the same take.

## Gotchas

- The shrimp Short's `.bar` CSS (temperature bars) clashed with this Short's error bars; they are `.ebar` here.
- The light sweep must be smooth across 0 (it is a cosine now): a sawtooth jumped on S05's last frame, where the scene
  time is just below zero, and broke the loop.
- Sub-scenes far apart in one scene make black whip frames; S04's parts are stacked 2.5-4 units apart so every whip
  passes over something.
- `assets/models` and `scenes/web/node_modules` are symlinks to the tattoo Short's copies (git-ignored).
