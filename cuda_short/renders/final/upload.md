# Upload notes: the CUDA Short

## Titles (pick one)

1. ChatGPT Runs on Video Game Chips
2. How a Gaming Chip Became an AI Brain
3. What Is CUDA? The Trick Behind ChatGPT
4. Why AI Runs on Graphics Cards

## Description (YouTube)

ChatGPT runs on graphics chips, the kind first built for video games, and the trick that turned them into AI brains
is called CUDA.

A game chip (a GPU) is built for one job: every frame of a game is millions of pixels (8,294,400 in one 4K frame), and
each pixel needs the same little calculation. So instead of a few big cores like a normal processor (CPU), a GPU has
thousands of tiny ones that all work at once. Scientists wanted that power so badly that in the early 2000s they
disguised their maths as pictures: they stored numbers as images and wrote their sums as pixel programs, and the chip
solved them as if it were drawing a game. In 2007 NVIDIA released CUDA, so programmers could finally write ordinary
code for those cores. You write one small function, called a kernel, and CUDA runs it on thousands of threads at
once, in groups of 32 (a "warp") that do the same step at the same moment. In 2012 a student, Alex Krizhevsky, trained
an AI (AlexNet) on two GTX 580 gaming cards in his bedroom, and it won the big ImageNet photo-recognition contest with
15.3% mistakes against 26.2% for the next best, the moment usually counted as the start of the AI boom. Today the
biggest gaming card, the RTX 5090, has 21,760 CUDA cores and can do about 104.8 trillion sums a second: if all
8.3 billion people on Earth did one sum a second each, it would take us about three and a half hours to match one
second of it.

What's simplified: ChatGPT runs on data-centre GPUs (NVIDIA A100 and newer) that grew out of gaming GPUs, not on the
gaming cards themselves. CUDA is NVIDIA's platform; other makers have their own. A "CUDA core" is a simple maths lane,
much smaller than a CPU core. "One sum a second" uses the card's peak speed, which real programs don't always reach.
Since 2017 the threads in a warp can also go their own ways, but the group of 32 is still the unit. AlexNet wasn't
the only cause of the AI boom, but it's the usual turning point. The bedroom, the student and the cards on screen are
illustrations, not likenesses.

Sources:
- NVIDIA, GeForce RTX 5090 specs: 21,760 CUDA cores, 2.41 GHz boost; Tom's Hardware, StorageReview and Puget Systems:
  104.8 TFLOPS FP32
- NVIDIA CUDA C++ Programming Guide: kernels, threads, blocks, warps of 32 threads
- CUDA (Wikipedia): first release February 2007, announced November 2006
- General-purpose computing on GPUs (Wikipedia) and university course notes on GPGPU: data as textures, programs as
  pixel shaders
- Krizhevsky, Sutskever and Hinton, "ImageNet Classification with Deep Convolutional Neural Networks" (NeurIPS 2012):
  two GTX 580 GPUs, 15.3% vs 26.2% top-5 error
- IEEE Spectrum and the Computer History Museum (2025): trained in Krizhevsky's bedroom at his parents' house
- Microsoft / Bloomberg (2023): ChatGPT trained on an Azure supercomputer of tens of thousands of NVIDIA A100 GPUs
- UN World Population Prospects 2024: about 8.3 billion people in 2026

#shorts #gpu #cuda #nvidia #ai #chatgpt #tech #gaming #pcgaming #didyouknow

## Reels caption

ChatGPT runs on video game chips 🎮🤖 A game chip has thousands of tiny cores because every frame is millions of
pixels doing the same little sum. Scientists even disguised their maths as pictures to use them, until NVIDIA's CUDA
(2007) let them just write code. In 2012 a student trained an AI on two gaming cards in his bedroom and it beat
everyone. Today one card does about 104.8 trillion sums a second. 🤯

Which graphics card do you have? Tell me and I'll tell you how many CUDA cores it has 👇

#gpu #cuda #nvidia #ai #chatgpt #techfacts #gamingpc #pcbuild #rtx #didyouknow #learnontiktok

## Pinned comment

What's your graphics card? 👇 Tell me and I'll reply with how many CUDA cores it has. (Honest notes: ChatGPT runs on
data-centre GPUs that grew out of gaming chips, and "one sum a second" uses the card's peak speed. Sources are in the
description.)

## Cheat sheet for replying (CUDA cores, desktop cards)

Checked this session (NVIDIA's spec pages, via search):
RTX 5090: 21,760 · 5080: 10,752 · 5070 Ti: 8,960 · 5070: 6,144 · 5060 Ti: 4,608 · 5060: 3,840 · 5050: 2,560
RTX 4080 Super: 10,240 · 4070 Ti Super: 8,448 · 4070 Super: 7,168 · 4060 Ti: 4,352 · 4060: 3,072
RTX 3050 8 GB: 2,560 (6 GB: 2,304; laptop: 2,048)

Well-known values, not re-checked this session (look up the exact model before replying):
RTX 4090: 16,384 · 4080: 9,728 · 4070 Ti: 7,680 · 4070: 5,888
RTX 3090: 10,496 · 3080: 8,704 · 3070: 5,888 · 3060 Ti: 4,864 · 3060: 3,584
GTX 1080 Ti: 3,584 · 1660 Super: 1,408 · 1650: 896 · 1060 6 GB: 1,280 · 1050 Ti: 768

Laptop versions often have fewer cores than the desktop card with the same name. AMD and Apple GPUs have no CUDA
cores (CUDA is NVIDIA-only); they have their own cores (stream processors, GPU cores), so a reply can say that and
give their count instead.
