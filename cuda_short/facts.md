# facts.md

| | Claim | Source / check |
|---|---|---|
| PASS | ChatGPT runs on video game chips (GPUs, the kind of chip invented for games) | [O1] ChatGPT trained on tens of thousands of NVIDIA A100 GPUs; [G2] the GPU was born as a gaming chip (GeForce 256, 1999). Simplified: data-centre GPUs are descendants of gaming GPUs. |
| PASS | the trick that turned them into AI brains is called CUDA | [C1] CUDA, NVIDIA's general-purpose GPU platform; [A2] AlexNet ran on cuda-convnet, CUDA code. |
| PASS | every frame is millions of pixels | 1080p = 2,073,600 pixels, 4K = 8,294,400 (on screen: 8,294,400 for 4K) |
| PASS | that need the same little calculation (each pixel runs the same shader program) | [G1] pixel shaders: one program run for every pixel |
| PASS | instead of a few big cores, it has thousands of tiny ones working at once | [N1] 21,760 CUDA cores in the RTX 5090; desktop CPUs have about 6 to 24 cores |
| PASS | scientists started disguising their maths as pictures | [G1] GPGPU before CUDA: data stored as textures, computation done by drawing (pixel shaders) |
| PASS | and the chip solved it, thinking it was just drawing a game | [G1] the GPU only knew how to draw; personified (it 'thought' it was drawing) |
| PASS | that changed in 2007 when NVIDIA released CUDA | [C1] first public CUDA SDK 15/16 February 2007 (announced November 2006) |
| PASS | so programmers could talk to those cores in plain code | [C1][G1] CUDA C, an extension of C; no graphics concepts needed |
| PASS | you write one small function, called a kernel, and CUDA runs it on thousands of threads at once | [C2] a kernel is executed in parallel by many CUDA threads (a grid of thread blocks) |
| PASS | in squads of thirty-two that march in perfect step | [C2] warps of 32 threads, one common instruction at a time |
| PASS | in 2012 a student trained an AI on two gaming cards | [A1] AlexNet, two GTX 580 3GB (GeForce gaming cards); Krizhevsky was a PhD student |
| PASS | in his bedroom | [A2] IEEE Spectrum / CHM: 'in Krizhevsky's bedroom at his parents' house' |
| PASS | it crushed every rival at recognising photos | [A1] ILSVRC-2012 top-5 error 15.3% vs 26.2% for the runner-up (on screen) |
| PASS | kicking off the AI boom | [A2] widely called the turning point of deep learning (simplified) |
| PASS | today the biggest gaming card has 21,760 cores | [N1] RTX 5090; [N3] still the fastest gaming GPU in December 2026 |
| PASS | 104.8 trillion operations a second (on screen) | [N2] 104.8 TFLOPS FP32 = 21,760 cores x 2 x 2.407 GHz |
| PASS | if everyone on Earth did one sum a second, we'd need over three hours to match one second of it | 104.8e12 / 8.3e9 = 12,627 s = 3.51 h [N2][P1] |
| PASS | everyone on Earth: about 8.3 billion people (on screen) | [P1] UN WPP 2024 |
