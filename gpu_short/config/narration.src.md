# Narration source: GPUs and CUDA, v2 (vertical Short, about 60 s)

> Edit this file, then `python build.py narration`. One line = one beat (a paragraph; 0.8 s after it).
> Sentences inside a beat get 0.4 s. `@pause N` adds silence after the previous beat. `@lead N` adds a picture-only
> moment before the next beat. Every number is a {{fact}} token.
> v2 (2026-12-07), approved: hook "What happens inside", voice B (same narrator, calmer), "Yes, build it". The user found v1's hook weak, the story and animation flat, the transitions
> rough and the voice harsh. v2 tells the story through the cores as little worker robots (the "16,000 workers"),
> with a stadium-mosaic moment for the pixels. v1 is kept in research/script_v1.src.md.
> Rules carried over: the hook lands in the first sentence; every sentence starts with a connective or an explicit
> link to the one before; no fragments, colon reveals or mic-drop kickers.
> Spine: what happens inside your card when you press play -> 16,000 workers wake up -> the CPU has 16 geniuses, the GPU 16,000 simple workers who all move at
> once -> for games, each worker colors about 500 pixels, 60 times a second -> CUDA (2006) lets anyone give them any
> math -> AI is that math (2012, two gaming cards) -> now tens of thousands of these chips train one AI -> which GPU do
> you have?

## S00 · What happens inside
@scene S00_Hook
This is what happens inside your graphics card every time you press play.

## S01 · Geniuses or a crowd
@scene S01_Cores
Inside, {{gpu_cores|sigwords:2}} tiny workers wake up at once. By contrast, your computer's main chip, the CPU, has only about {{cpu_cores}}, but they're geniuses that can do any job, one after another. Meanwhile, the graphics card's workers can only do simple math, but they all do it at the same time.

## S02 · The stadium
@scene S02_Pixels
And that's perfect for games, because every frame is millions of pixels, and each worker colors about {{px_per_core}} of them, {{fps}} times a second.

## S03 · CUDA
@scene S03_CUDA
Then in {{cuda_year}}, Nvidia released CUDA, so programmers could hand those workers any math at all.

## S04 · AI
@scene S04_AI
And AI turned out to be exactly that kind of math, multiplying huge grids of numbers. So in {{alexnet_year}}, researchers trained a neural network on {{alexnet_gpus|word}} gaming cards and crushed a famous image contest. Now the biggest AIs train on tens of thousands of these chips at once.

## S05 · Which GPU do you have?
@scene S05_Ask
So which graphics card is in your computer? Tell me in the comments, and send this to the friend who thinks GPUs are just for gaming.
@pause 0.6
