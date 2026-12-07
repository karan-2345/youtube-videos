# HANDOFF: "ChatGPT runs on video game chips" (the CUDA Short)

## Status

**Delivered 2026-12-07.** 70.43 s, 4226 frames at 60 fps, 1080 x 1920. Master -13.9 LUFS integrated, true peak
-1.7 dBTP. Captions equal the script (202 words). Loop seam (last frame to frame 0) 17.5 levels against an ordinary
frame step of 15.2 (the LED wall and the grain move every frame). The captioned final is 85.7 MB (x264 crf 18 capped
at 10 Mb/s; uncapped it was 141 MB). The full render took 1 h 44 min on 3 workers at ss=1.5; afterwards eight titles
that crossfaded on top of each other were separated, and those 210 frames re-rendered and spliced in.

The user asked for a Short on "GPU's CUDA, what it is and what its functions", with a hook that grips in the first
2-3 seconds, a more expressive voice ("not just talking"), the best possible animation (colour, texture, detail), and
lines that make people like, comment and share. Voice: Kokoro `af_heart`, base speed 0.95, with a pace per sentence
(`PACE` in `config/narration.py`) and an extra pause after the question.

## Script (`config/narration.py`, 202 words, 70.4 s)

| Beat | What happens on screen |
|---|---|
| hook (0-6.6 s) | A three-fan graphics card turns in front of a giant synthwave LED wall (a racing game: sun, road, car), "CHATGPT RUNS ON / GAMING CHIPS"; the camera dives through the fan into the chip: a die of thousands of cores lighting in a wave, and the 3D word "CUDA" rises out of it on "called CUDA". |
| why (6.9-17.8 s) | "WHY A GAME CHIP?"; the camera flies into the LED wall: a counter to 8,294,400 pixels in one 4K frame, every pixel flashes at once ("THE SAME LITTLE SUM"); the wall splits: a CPU with 8 big cores paints the top half row by row, a GPU paints the bottom half all at once (badges with 8 and 576 cores). |
| hack (18.2-26.5 s) | Numbers rain onto the card and bounce off a pink hex shield ("SCIENTISTS' MATHS", "GRAPHICS ONLY"); the numbers gather into a framed heat-map picture with Groucho glasses ("DISGUISED AS A PICTURE"); it flies into the card, the shield turns green ("SOLVED"), and the card thinks "just drawing a game…". |
| cuda (26.9-34.5 s) | Back on the die: "2007", "NVIDIA RELEASES CUDA"; a code panel opens and types a real CUDA kernel ("TALK TO THE CORES IN PLAIN CODE"). |
| kernel (34.8-43.1 s) | The kernel lights up ("ONE SMALL FUNCTION = A KERNEL"); thousands of sparks fly from it to the cores ("× THOUSANDS OF THREADS"); squads of 32 little figures march in step across the die ("32 THREADS = 1 WARP", "SAME STEP, SAME MOMENT"). |
| alexnet (43.5-53.0 s) | 2012: a student's bedroom at night (moonlight through the window, desk lamp, a PC with two blower cards and a glass side); the training screen; close on the two cards ("2 × GTX 580 GAMING CARDS"); pull back ("IN HIS BEDROOM"); the ImageNet result on the monitor (15.3% vs 26.2%, "CRUSHED IT"); a data-centre aisle of GPU racks switches on in a wave ("THE AI BOOM"). |
| today (53.4-63.3 s) | The card again ("THE BIGGEST GAMING CARD TODAY", "RTX 5090"); top-down on the die, cores lighting as a counter runs to 21,760; the Earth at night from space, city lights blinking ("8.3 BILLION PEOPLE × 1 SUM EVERY SECOND", "WOULD NEED 3½ HOURS TO MATCH 1 SECOND OF THIS", "104.8 TRILLION SUMS A SECOND"), the card flies in. |
| outro (63.7-70.4 s) | The card in the studio, three call-to-action pills ("HIT LIKE", "WHICH GPU DO YOU HAVE?", "SEND TO A FRIEND"); the camera returns along the hook's path into frame 0 (loop). |

## Decisions

- **Hook:** the most surprising true sentence about CUDA for everyone, not only tech people: "ChatGPT runs on video
  game chips". The title is on screen from frame 0 and the card and fans are already moving.
- **Engagement:** the outro asks a question everyone with a PC can answer ("comment which graphics card you've got"),
  and the pinned comment promises a reply with their core count; `renders/final/upload.md` has a cheat sheet for those
  replies.
- **Facts** (`config/facts.py`, `facts.md`, ALL PASS): RTX 5090 21,760 CUDA cores and 104.8 TFLOPS; 8.3 billion people
  (104.8e12 / 8.3e9 = 12,627 s = 3.5 h); CUDA released February 2007; kernels, threads and warps of 32 (NVIDIA's
  programming guide); GPGPU before CUDA (data as textures, programs as pixel shaders); AlexNet on two GTX 580s,
  15.3% vs 26.2%, in Krizhevsky's bedroom; ChatGPT trained on NVIDIA A100s. Web pages could not be fetched from this
  environment; every source was read through search summaries quoting it.
- **Simplified:** "video game chips" (ChatGPT runs on data-centre GPUs descended from gaming GPUs); CUDA is NVIDIA's
  platform (others exist); "cores" are simple arithmetic lanes; "one sum a second" uses the peak FLOPS; warps can
  diverge since Volta (2017); AlexNet as the turning point; the GPGPU technique told as "disguising maths as
  pictures"; the room, the student and the card designs are illustrations.
- **Sound:** every effect synthesized (`tools/sfx.py`, 101 cues on word anchors); music is generated synthwave in A
  minor at about 109 bpm, 32 bars = the film, drums only in the middle (`tools/music.py`).

## Files

- `scenes/3d/Cuda.js`: shots, cameras (time-Hermite splines), overlays, per-shot state.
- `scenes/3d/lib/`: `card.js` (the graphics card), `pixelwall.js` (LED wall with a synthwave racing game, CPU/GPU race,
  heat map, flash ring), `die.js` (GPU die: SMs, cores, waves, rain, counting), `code.js` (typed code panel),
  `hack.js` (number rain, hex shield, gold frame, Groucho disguise), `room.js` (the 2012 bedroom with a drawn
  training/score screen), `hall.js` (data-centre aisle with mirror floor), `earth.js` (Earth at night with population
  lights), `common.js` (noise, studio, 3D text traced from the page font).
- `tools/overlaps.py`: lists title overlays on screen together near one height (run before the full render).
- `tools/splice.py`: puts re-rendered frame ranges back into `renders/scene.mp4`.
- Sets: studio at the origin; die (0, -1000, 0); room (300, -1000, 0); hall (-300, -1000, 0); space (0, -1000, -400).

## Lessons (also in CLAUDE.md)

- Emission is very sensitive: an emissive of about 0.016 already reads as green on the die. Idle cores sit at 0.01.
- A camera path through keys needs continuous velocity across them: use a time-based Hermite spline (non-uniform
  Catmull-Rom tangents), or the loop seam and every key show a jerk.
- Every periodic motion in a shader (twinkle, stripes, bobbing) must make a whole number of cycles over the film:
  `cyc(perSec, T) = floor(perSec * D + 0.5) * T / D`.
- `textShapes` sampled at `res / 2` (1.5 for res = 3): a fractional index wrapped the word round ("DA CU"). Fixed to
  whole pixels; also `await document.fonts.load(...)` before building 3D text, or it is traced in a fallback serif.
- Two titles crossfading at nearly the same height read as a smudge for a few frames. `python3 -m tools.overlaps`
  marks every short crossfade; end the outgoing title about 0.12 s before the incoming one starts fading in.
