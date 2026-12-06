# Beat plan v1: how a GPU works (1080 x 1920, 60 fps, about 65 s)

**Look: "Cut-away", tech edition.** The series' type, labels, captions and cinnabar accent, on a dark studio
backdrop with cool steel light. The real thing first (a graphics card), then it is cut open, layer by layer, down to
the chip and its cores. New for this one: a soft bloom on everything that glows (cores, traces, numbers), and a male,
expressive voice. Our graphics card is our own design: no real brand's shroud, logo or colours.

**The hook (first 3 s), the user's priority:**
- Frame 1 is already moving: the card fills the frame, fans spinning, a light sweep across the shroud. No fade-in, no
  logo, no title card.
- The hook is on screen from frame 1 too (many people watch muted): MORE MATH THAN 8.2 BILLION PEOPLE.
- By 1.5 s the camera dives through the fan into the chip: 16,384 cores ignite in a wave, with a counter racing to
  82.6 TRILLION / SECOND (and the small print: if each person did one sum a second).
- On "built for video games" the lit cores form a game picture (a pixel-art racing car), the twist.

| Scene | ~Time | Narration | Picture |
|---|---|---|---|
| S00_Hook | 6 s | "This chip does more math than every person on Earth combined, and it was built for video games." | As above. |
| S01_Cores | 11 s | "That's because a CPU has a few big, clever cores that race through jobs one at a time, while a GPU has thousands of tiny cores that all work at once." | Split screen. Top: a CPU die, 16 big cores, each grabbing jobs one after another (CPU · 16 CORES). Bottom: the GPU die, every one of its tiny cores taking a job at the same moment (GPU · 16,384 CORES). |
| S02_Pixels | 10 s | "And games need exactly that, because every frame is millions of pixels, and each pixel needs the same little bit of math, 60 times a second." | A game frame (our own neon road scene) shatters into its pixels (8,294,400 PIXELS IN 4K); each pixel is wired to a core and they all light at once, frame after frame (x 60 / SECOND). |
| S03_CUDA | 15 s | "Then in 2006, Nvidia launched CUDA, which let programmers use those cores for any math, not just graphics. So you write one tiny function, and the GPU runs it on thousands of threads at once, in teams of 32 that move in lockstep." | 2006 · CUDA. A short real CUDA function types itself out; it is copied into thousands of glowing threads that march in rows of 32 (1 WARP = 32 THREADS), every row taking the same step together. |
| S04_AI | 16 s | "And it turns out AI is mostly one kind of math, multiplying giant grids of numbers. So in 2012, a neural network trained on two gaming GPUs crushed a famous image-recognition contest, and the AI boom took off. Today, GPUs even have special cores just for that." | Two grids of numbers multiply into a third, every cell computed at once. 2012: two gaming cards and the contest's error bars (26.2% vs 15.3%). Then a TENSOR CORE multiplying a whole little grid in one flash, and rows of server GPUs. |
| S05_Ask | 8 s | "So which graphics card are you using right now? Tell me in the comments, and send this to a friend who still thinks GPUs are just for gaming." | Back to the card. Comment bubbles float up with GPU names (RTX 3060? GTX 1650? INTEGRATED?), then LIKE, COMMENT and SHARE icons pop on their words. The last frame is the first frame (loop). |

**Engagement built in:** an easy question everyone can answer (their own GPU) for comments, a "send this to a friend
who..." line for shares, the like icon on screen, and the loop. The pinned comment: "Fun fact: this video about GPUs
was rendered without a GPU. What are you running? 👇" (true: we render on the CPU with software WebGL).

Sound: electric hum and fan whir, a deep whoosh for the dive, a rising counter tick, crisp digital blips for cores and
threads, a typing sound for the code, a bass hit for 2012, and soft pops for the comment bubbles. Music: the series'
marimba bed in a new key, a little faster and punchier for this one.
