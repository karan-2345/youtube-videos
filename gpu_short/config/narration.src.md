# Narration source: GPUs and CUDA (vertical Short, 60-70 s)

> Edit this file, then `python build.py narration`. One line = one beat (a paragraph; 0.8 s after it).
> Sentences inside a beat get 0.4 s. `@pause N` adds silence after the previous beat. `@lead N` adds a picture-only
> moment before the next beat. Every number is a {{fact}} token.
> v1 (2026-12-06), waiting for approval. About 195 words, 6 beats, about 66 s.
> Rules carried over: the hook lands in the first sentence; every sentence starts with a connective or an explicit
> link to the one before; no fragments, colon reveals or mic-drop kickers.
> Hook rules for this one (the user's priority): the first sentence is under 3 s, the picture is already moving on
> frame 1 (no fade-in), and the on-screen text says the hook too (many people watch muted).
> Spine: more math than everyone on Earth, and built for games -> few big cores vs thousands of tiny ones -> why games
> need that (pixels) -> CUDA opens it to any math (threads, warps of 32) -> AI is grids of numbers (2012, two gaming
> GPUs) -> ask which GPU they have, send it to a friend (loops back to the card).

## S00 · More math than everyone on Earth
@scene S00_Hook
This chip does more math than every person on Earth combined, and it was built for video games.

## S01 · A few big cores, or thousands of tiny ones
@scene S01_Cores
That's because a CPU has a few big, clever cores that race through jobs one at a time, while a GPU has thousands of tiny cores that all work at once.

## S02 · Millions of pixels
@scene S02_Pixels
And games need exactly that, because every frame is millions of pixels, and each pixel needs the same little bit of math, {{fps}} times a second.

## S03 · CUDA
@scene S03_CUDA
Then in {{cuda_year}}, Nvidia launched CUDA, which let programmers use those cores for any math, not just graphics. So you write one tiny function, and the GPU runs it on thousands of threads at once, in teams of {{warp}} that move in lockstep.

## S04 · AI is grids of numbers
@scene S04_AI
And it turns out AI is mostly one kind of math, multiplying giant grids of numbers. So in {{alexnet_year}}, a neural network trained on {{alexnet_gpus|word}} gaming GPUs crushed a famous image-recognition contest, and the AI boom took off. Today, GPUs even have special cores just for that.

## S05 · Which GPU do you have?
@scene S05_Ask
So which graphics card are you using right now? Tell me in the comments, and send this to a friend who still thinks GPUs are just for gaming.
@pause 0.8
