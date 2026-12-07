# Research notes: GPUs and CUDA

Checked on 2026-12-06 with web search (abstracts, Nvidia pages and documentation, press coverage). The user chose the
topic and asked for 60-70 s, a male expressive voice, a very strong 2-3 s hook and prompts to like, comment and share.

## Facts used in the script and on screen

| # | Claim | Source | Notes |
|---|---|---|---|
| 1 | "This chip does more math than every person on Earth combined" | RTX 4090: 16,384 CUDA cores, 82.6 TFLOPS FP32 (Tom's Hardware review table; Nvidia lists 83 TFLOPS). World population about 8.2 billion (UN WPP 2024: 8.23 billion at mid-2025) | 82.6 trillion / 8.2 billion is about 10,000. FLAG 1: the comparison assumes each person does one sum a second, and the screen says so. |
| 2 | "...and it was built for video games" | The RTX 4090 is a GeForce gaming card (Nvidia product page) | |
| 3 | A CPU has a few big cores; a GPU has thousands of small ones that work at once | Consumer desktop CPUs have about 6-24 cores (e.g. 16 on a Ryzen 9 9950X); RTX 4090: 16,384 CUDA cores | On screen: 16 CORES vs 16,384 CORES. |
| 4 | Every frame is millions of pixels, each needing the same small math, 60 times a second | 1080p = 2,073,600 pixels; 4K = 3840 x 2160 = 8,294,400 (arithmetic); 60 frames/s is the common target refresh rate | "Millions" is true from 1080p up. |
| 5 | In 2006 Nvidia launched CUDA, letting programmers use the cores for any math | Nvidia announced CUDA on 8 Nov 2006 with the GeForce 8800 GTX, "a new architecture for computing on GPUs" with a C compiler (press release via CGW, eWeek, Military & Aerospace) | The public SDK followed in 2007; the script says "launched", which matches the 2006 announcement. |
| 6 | You write one small function and the GPU runs it on thousands of threads, in teams of 32 that move in lockstep | CUDA Programming Guide: "Each SM creates, manages, schedules, and executes threads in groups of 32 parallel threads called warps. A warp executes one common instruction at a time" | "Lockstep" simplifies Volta's independent thread scheduling; true for converged warps. |
| 7 | AI is mostly multiplying giant grids of numbers | Neural network layers are matrix multiplications (standard; e.g. Nvidia deep learning performance guide) | |
| 8 | In 2012 a neural network trained on two gaming GPUs crushed a famous image-recognition contest | Krizhevsky, Sutskever & Hinton 2012 (NeurIPS): trained 5-6 days on two GTX 580 3GB GPUs; ILSVRC-2012 top-5 error 15.3% vs 26.2% for second place | On screen: 15.3% vs 26.2% error. |
| 9 | Today GPUs have special cores just for that math | Tensor Cores (Volta, 2017): each does a 4x4 matrix multiply-accumulate (D = A x B + C) per clock (Volta whitepaper; Cornell Virtual Workshop) | |

## v2 additions (2026-12-07)

| # | Claim | Source | Notes |
|---|---|---|---|
| 10 | "Inside, 16 thousand tiny workers wake up at once" | RTX 4090: 16,384 CUDA cores (Nvidia) | The robots are a picture of the cores; on screen GPU · 16,384 WORKERS. |
| 11 | "each worker colors about 500 of them" | 3840 x 2160 = 8,294,400 pixels / 16,384 cores = 506 (arithmetic) | A simplification: real shaders split work by tiles and passes, but per-frame load per core is about this. |
| 12 | "the biggest AIs train on tens of thousands of these chips at once" | Meta 2024: two clusters of 24,576 H100 GPUs, Llama 3 trained on both (engineering.fb.com, March and June 2024) | On screen: 24,576 GPUs, ONE AI CLUSTER. |

## Sources

1. Nvidia, GeForce RTX 4090 page: https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4090/
2. Tom's Hardware, RTX 4090 review: https://tomshardware.com/reviews/nvidia-geforce-rtx-4090-review
3. UN World Population Prospects 2024 press release: https://www.un.org/sustainabledevelopment/blog/2024/07/press-release-wpp2024/
4. CUDA announcement, Nov 2006: https://www.cgw.com/Press-Center/News/2006/Nvidia-Introduces-CUDA-Architecture-for-Computin.aspx
   and https://www.eweek.com/networking/nvidia-launches-new-architecture-for-its-graphics-chips/
5. CUDA Programming Guide, programming model and SIMT:
   https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html
6. Krizhevsky et al. 2012, ImageNet Classification with Deep Convolutional Neural Networks:
   https://papers.nips.cc/paper/4824-imagenet-classification-with-deep-convolutional-neural-networks.pdf
7. Volta tensor cores: https://cvw.cac.cornell.edu/gpu-architecture/gpu-example-tesla-v100/tensor_cores
8. Meta, Building Meta's GenAI Infrastructure (2024): https://engineering.fb.com/2024/03/12/data-center-engineering/building-metas-genai-infrastructure/

## FLAGs

1. **The hook's comparison** assumes one sum per person per second. Even at 1,000 sums a second each, the chip still
   wins about tenfold, so the claim is safe, but the screen shows the assumption.
2. **"Built for video games"** is about the GeForce card in the hook. Data-center GPUs (H100 and later) are built for
   AI, but they come from the same gaming-chip lineage, which the story says.
3. **Already covered?** GPUs vs CPUs is a common explainer topic (the MythBusters paint-gun demo is the famous one).
   Ours must not copy that demo: our picture is the card cut open, the die, pixels, warps and grids of numbers.
4. **Our graphics card is our own design** (no real brand's shroud, logo or colours).
