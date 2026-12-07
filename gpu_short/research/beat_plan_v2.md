# Beat plan v2: how a GPU works (1080 x 1920, 60 fps, about 60 s)

**Why v2:** the user found v1's hook not promising, the story and animation flat and not clean, the transitions rough
and the voice harsh. v2 changes all five:

- **Hook (the user picked "What happens inside"):** "This is what happens inside your graphics card every time you press
  play." WHAT HAPPENS INSIDE YOUR GRAPHICS CARD? pops in word by word from frame 1; the card explodes open by 1.5 s, the
  camera dives onto the die and the sleeping workers wake up on "play".
- **Story:** the cores are characters, small worker robots with glowing visors (our own design). The CPU's 16 cores are
  big "genius" robots juggling different jobs; the GPU's are a crowd that moves as one. The pixels become a stadium
  card stunt: every robot holds up a coloured tile and together they make the game picture.
- **Look:** a product-photo studio (softbox reflections, a spotlight with soft shadows, a mirror floor), depth of field,
  motion blur on every frame, a colour grade, and bloom. Labels pop with a little overshoot instead of fading.
- **Transitions:** no more soft crossfades between everything. Each scene ends in a camera move that the next scene
  continues (a dive, a whip, a pull-out), cut on the motion, and a few match cuts (the robot mosaic becomes the game).
- **Voice:** softer and warmer (four samples), with a gentle de-esser and less top end.

| Scene | Narration | Picture |
|---|---|---|
| S00_Hook | "This is what happens inside your graphics card every time you press play." | The card on a mirror floor, fans spinning, WHAT HAPPENS INSIDE YOUR GRAPHICS CARD? popping in word by word from frame 1. It explodes into its layers, the camera dives through onto the die, and the cores turn out to be rows of sleeping robots that wake on "play" (a play icon). |
| S01_Cores | "Inside, 16 thousand tiny workers wake up at once. By contrast, your computer's main chip, the CPU, has only about 16, but they're geniuses that can do any job, one after another. Meanwhile, the graphics card's workers can only do simple math, but they all do it at the same time." | Whip to a CPU: 16 big robots, each juggling different shaped jobs one after another (CPU · 16 GENIUSES). Whip back: the crowd of small robots all stamps a sum at the same instant, again and again (GPU · 16,384 WORKERS). |
| S02_Pixels | "And that's perfect for games, because every frame is millions of pixels, and each worker colors about 500 of them, 60 times a second." | Stadium card stunt: the robots hold up coloured tiles; the camera pulls back and the tiles make the game picture; pull back further and it is the game on a monitor (match cut). 500 PIXELS EACH, x 60 A SECOND. |
| S03_CUDA | "Then in 2006, Nvidia released CUDA, so programmers could hand those workers any math at all." | 2006 · CUDA. A short real CUDA function prints on a glowing card, which is copied out to every robot at once; their tiles turn from colours to numbers (ANY MATH). |
| S04_AI | "And AI turned out to be exactly that kind of math, multiplying huge grids of numbers. So in 2012, researchers trained a neural network on two gaming cards and crushed a famous image contest. Now the biggest AIs train on tens of thousands of these chips at once." | The robots' numbers form two grids that multiply into a third, all at once. 2012: two gaming cards and the contest bars (26.2% vs 15.3% error). Pull out: chip after chip in racks, a data centre of 24,576 GPUs. |
| S05_Ask | "So which graphics card is in your computer? Tell me in the comments, and send this to the friend who thinks GPUs are just for gaming." | Back to the card on the mirror floor. A robot pops out of the fan holding a comment bubble; comment bubbles with GPU names, then COMMENT, SHARE and LIKE icons. The camera lands on the first frame (loop). |
