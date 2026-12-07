# HANDOFF: "How a GPU works" (vertical Short, YouTube Shorts + Instagram Reels)

## Status 2026-12-07: v2 delivered, waiting for the user's review

The user's v1 feedback: the hook was "not that promising", the voice "harsh to ear", the animation "not clean and high
quality", the transitions not good, and the story flat. They asked for a relevant three.js/animation skill from GitHub
and better three.js quality. They then picked the hook "What happens inside", voice sample "B: same narrator, calmer",
and said "Yes, build it". v1 stays in git history (commit fc45913) and its script in `research/script_v1.src.md`.

| Scene | Narration | What happens |
|---|---|---|
| S00_Hook 4.47 s | "This is what happens inside your graphics card every time you press play." | Frame 1 moves: the card (our design) on a mirror floor, WHAT HAPPENS already on screen and the rest of the question popping in word by word. It explodes into its layers, the camera dives onto the die, and rows of sleeping robot workers wake on "play" (a play icon). |
| S01_Cores 16.83 s | "Inside, 16 thousand tiny workers wake up at once. By contrast, your computer's main chip, the CPU, has only about 16, but they're geniuses that can do any job, one after another. Meanwhile, the graphics card's workers can only do simple math, but they all do it at the same time." | Low over the crowd as they jump up together (GPU · 16,384 WORKERS). A whip across the motherboard to the CPU: 16 big amber robots, each taking a different job, one after another (CPU · 16 GENIUSES). A whip back: the crowd stamps on one beat with a "+1" over every head (SIMPLE MATH, ALL AT ONCE). Crane up. |
| S02_Pixels 7.88 s | "And that's perfect for games, because every frame is millions of pixels, and each worker colors about 500 of them, 60 times a second." | A stadium card stunt: the robots raise coloured tiles in a wave, the camera cranes up and the tiles are the game picture (8,294,400 PIXELS, in one 4K frame). A dip to one robot (ABOUT 500 PIXELS EACH), then the picture animates (X 60 EVERY SECOND). |
| S03_CUDA 6.02 s | "Then in 2006, Nvidia released CUDA, so programmers could hand those workers any math at all." | 2006, then CUDA under a real CUDA function that types itself out; a wave runs across the stadium and flips every tile from a colour to a number (ANY MATH). |
| S04_AI 16.13 s | "And AI turned out to be exactly that kind of math, multiplying huge grids of numbers. So in 2012, researchers trained a neural network on two gaming cards and crushed a famous image contest. Now the biggest AIs train on tens of thousands of these chips at once." | A x B = C (AI = MULTIPLYING GRIDS of numbers), a row and a column sweeping, then all of C at once. A whip to 2012: two gaming cards (2 GAMING CARDS), the contest bars (26.2% vs 15.3%, lower is better). A whip down an aisle of glowing racks, then a crane above the hall (24,576 GPUS, one AI cluster). |
| S05_Ask 7.55 s | "So which graphics card is in your computer? Tell me in the comments, and send this to the friend who thinks GPUs are just for gaming." | Back to the card. A worker robot climbs onto it and waves (WHICH GPU DO YOU HAVE?). Comment bubbles stream up like a live chat (RTX 3060, GTX 1650, ...). COMMENT, SHARE and LIKE pop on their words. The robot hops back in, the hook text returns and the camera lands on the first frame (loop). |

### Final (v2, 2026-12-07)

`final/` (in git, replacing v1): `gpu_short.mp4` (captions burned in), `gpu_short_clean.mp4`, `gpu_short.srt`,
`cover.png`, `upload.md`.
- Measured: **58.28 s**, 1080 x 1920 @ 60, **-14.0 LUFS** integrated (ebur128 on the final file), -2.2 dBTP, LRA 2.0 LU.
- Mix: music 13 LU and SFX 9 LU under the voice (as v1), music ducked under the voice.
- Captions: identical to the script (checked word by word). Every take checked with speech recognition
  (faster-whisper small.en) and for pitch (113-161 Hz); one take swapped by seed (`VOICE_SEEDS`).
- Loop: last frame vs first frame of `_clean` mean difference 1.8 / 255, less than one ordinary frame step (3.4).
- Cuts: 0.12 s blends on camera moves (checked 4 frames around each of the 5 cuts).
- Renders (SwiftShader, 3 workers): S00 535 s, S01 1267 s, S02 455 s, S03 367 s, S04 835 s, S05 504 s (about 66 min,
  much slower than v1 because of soft shadows, the mirror floor, depth of field and 2-4 motion-blur samples).
- Fixed after the first render (seen on the contact sheets): S03's CUDA label only flashed (now it stays under the code
  card); S04's grids touched the frame edges and the 2012 cards were cropped with the bars on top (camera pulled back);
  S05's comment bubbles piled up at the top (now a steady stream) and the robot on the card was a blur (bigger, less
  depth of field).
- Checked by eye: contact sheets of every scene, 24 frames of the captioned final, the cut frames, the loop pair, the
  cover. Audio checked by measurement and speech recognition, not by listening.
- Cover: S01 at 1.0 s (the robot crowd) with "WHAT HAPPENS / INSIDE YOUR / GRAPHICS CARD?".

### What changed from v1 to v2

- **Hook:** a curiosity line the picture pays off at once, instead of a number comparison. WHAT HAPPENS is on screen
  from frame 1, the card explodes by 1.5 s and the workers wake on "play".
- **Story:** the cores are characters (`makeBots` in `scenes/3d/lib/gpu2.js`): a crowd of small robots vs 16 big
  "genius" robots; the pixels are a stadium card stunt; CUDA flips their tiles to numbers.
- **Look:** a product-photo studio (`studio()`: softbox reflections, a spotlight with soft shadows, a mirror floor),
  depth of field, real motion blur, a colour grade and bloom (all in `scenes/web/runtime.js`). A 4.6 s look test
  (`scenes/3d/LookTest.js`) was checked before the build.
- **Transitions:** 0.12 s cuts on camera moves (whips, dives, cranes) instead of 0.5 s crossfades.
- **Voice:** the same Chatterbox narrator, calmer (exaggeration 0.5, cfg 0.5, was 0.7 / 0.3) and softened
  (`VOICE_SOFTEN` in `config/style.py`: de-esser, less 3-7 kHz, a little warmth, a gentle compressor).
- **Skills:** the three.js skills from CloudAI-X/threejs-skills (MIT, r186) are in `.claude/skills/`.

## Status 2026-12-06: v1 delivered (superseded by v2)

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

v1 was in `final/` until v2 replaced it (it is in commit fc45913): `gpu_short.mp4` (captions burned in), `gpu_short_clean.mp4`, `gpu_short.srt`, `cover.png`,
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

- **The hook is built for the first 2 seconds.** No fade-in, no logo: frame 1 is the card in motion with WHAT HAPPENS
  on screen (for muted viewers), the card explodes by 1.5 s and the camera dives onto the die. The spoken hook is one
  sentence of 3.4 s (v1: a number claim with doors opening at 0.8 s).
- **Engagement on purpose.** An easy question everyone can answer (their GPU), example answers floating up so people
  copy the pattern, a "send this to a friend who..." line for shares, a like icon, the loop, and a pinned comment
  ("this video about GPUs was rendered without a GPU"), which is true and invites replies.
- **The voice:** Chatterbox (Resemble AI, MIT licence), its built-in male voice, run on the CPU (about 4x slower than
  real time). v2: exaggeration 0.5, cfg 0.5 and the `VOICE_SOFTEN` filter (v1: 0.7 / 0.3, no filter, which the user
  found harsh). Each sentence's take is chosen by seed (`VOICE_SEEDS` in `config/style.py`) and checked with speech
  recognition and for pitch. Chatterbox adds Resemble's inaudible Perth watermark.
- **Bloom** (`cfg.bloom` in a scene's post settings) makes cores, code and LEDs glow; it runs at 1/4 and 1/8 size,
  so software WebGL stays fast.
- **Our own card**: no brand's shroud, logo or colours; the series' cinnabar is its light bar.
- **Numbers on screen are facts** in `config/facts.py` (16,384 cores, 16 CPU cores, 8,294,400 pixels, about 500 per
  core, 26.2% and 15.3%, 24,576 GPUs), the spoken ones too (16 thousand, 16, 500, 60, 2006, 2012, two).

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
