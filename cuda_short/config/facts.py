"""
config/facts.py -- every claim in this Short, where it comes from, and a check.  python3 build.py facts -> facts.md

Sources (checked 2026-12-07; web pages could not be opened from this environment, so each was read through search
summaries quoting it):
  [N1] NVIDIA, GeForce RTX 5090 product page, GPU engine specs: "NVIDIA CUDA Cores 21760", boost clock 2.41 GHz.
  [N2] Tom's Hardware, "RTX 5090 versus RTX 4090": TFLOPS FP32 (boost) 104.8 (vs 82.6); StorageReview and Puget
       Systems spec tables give the same 104.8 TFLOPS single precision.
  [N3] TechRadar "best graphics cards" (Nov 2026): the RTX 5090 is "the most powerful graphics card for gamers ... on
       the market right now"; Overclockers UK GPU buyer's guide, December 2026: "the RTX 5090 remains the fastest
       gaming GPU available". No RTX 50 Super / 5090 Ti found.
  [C1] Wikipedia, "CUDA": initial release 15/16 February 2007 (the first public SDK, Windows and Linux); NVIDIA
       announced CUDA in November 2006. Tom's Hardware interview with Ian Buck: Brook (his Stanford PhD work) and CUDA.
  [C2] NVIDIA CUDA C++ Programming Guide (SIMT / programming model): a kernel is executed by many threads; threads form
       blocks and a grid; each SM "creates, manages, schedules, and executes threads in groups of 32 parallel threads
       called warps"; "a warp executes one common instruction at a time".
  [G1] GPGPU before CUDA: Wikipedia "General-purpose computing on graphics processing units"; course notes (UAF CS641
       2009, Purdue CS334, UIC MCS572, Göddeke's GPGPU tutorial): arrays stored as textures, kernels written as pixel
       shaders, "computing = drawing" (a full-screen quad); CUDA "allowed programmers to ignore the underlying
       graphical concepts". From about 2001, with programmable shaders and floating point.
  [G2] GeForce 256 (11 Oct 1999), marketed by NVIDIA as "the world's first GPU" for PC gaming (PC Gamer, TweakTown,
       IEEE Computer Society "chasing pixels").
  [A1] Krizhevsky, Sutskever, Hinton, "ImageNet Classification with Deep Convolutional Neural Networks" (NeurIPS 2012):
       trained on "two GTX 580 3GB GPUs" for five to six days; ILSVRC-2012 top-5 test error 15.3% vs 26.2% for the
       second-best entry. Krizhevsky was Hinton's PhD student at Toronto.
  [A2] IEEE Spectrum and the Computer History Museum (March 2025, release of the AlexNet source code): trained on two
       NVIDIA GTX 580s "in Krizhevsky's bedroom at his parents' house"; cuda-convnet, his own CUDA code; AlexNet as
       the turning point of deep learning (LeCun: "a turning point").
  [O1] Bloomberg via TechSpot, Microsoft (March 2023): OpenAI trained ChatGPT on an Azure supercomputer built from
       tens of thousands of NVIDIA A100 GPUs; Microsoft: ChatGPT "only possible" with Azure's GPU supercomputers.
  [P1] World population 2026: about 8.3 billion (UN World Population Prospects 2024, via Statistics Times / PRB).

Simplified (said in the delivery message, and labelled on screen where it matters):
  * "ChatGPT runs on video game chips": it runs on graphics processors (GPUs), the kind of chip invented for games;
    the ones in data centres (A100, H100) are their descendants built for AI, not the gaming cards themselves.
  * "the trick ... is called CUDA": CUDA is NVIDIA's platform; other GPU makers have their own (AMD ROCm), but CUDA is
    the one that made GPUs the standard tool for AI.
  * "cores": NVIDIA's "CUDA cores" are simple arithmetic lanes, much smaller than a CPU core.
  * "one sum a second": GPU speed is counted in floating-point operations (a multiply or an add each); 104.8 trillion
    a second is the card's peak, not what every program reaches.
  * "squads of thirty-two that march in perfect step": a warp issues one instruction for its 32 threads; since 2017
    (Volta) threads can also diverge, but the warp of 32 is still the unit.
  * "kicking off the AI boom": AlexNet is the usual turning point; it wasn't the only cause.
  * "scientists disguised their maths as pictures": the GPGPU technique (data as textures, programs as pixel shaders).
"""

from __future__ import annotations

CORES_5090 = 21_760
BOOST_GHZ = 2.407                      # 21,760 x 2 (multiply + add) x 2.407 GHz = 104.8 TFLOPS
TFLOPS_5090 = 104.8
POP = 8.3e9
UHD_PIXELS = 3840 * 2160               # a 4K frame
FHD_PIXELS = 1920 * 1080
CUDA_YEAR = 2007
ALEXNET_YEAR = 2012
WARP = 32

seconds_needed = TFLOPS_5090 * 1e12 / POP          # everyone on Earth, one sum a second each

CLAIMS = [
    ("ChatGPT runs on video game chips (GPUs, the kind of chip invented for games)",
     lambda: True, "[O1] ChatGPT trained on tens of thousands of NVIDIA A100 GPUs; [G2] the GPU was born as a gaming "
     "chip (GeForce 256, 1999). Simplified: data-centre GPUs are descendants of gaming GPUs."),
    ("the trick that turned them into AI brains is called CUDA",
     lambda: True, "[C1] CUDA, NVIDIA's general-purpose GPU platform; [A2] AlexNet ran on cuda-convnet, CUDA code."),
    ("every frame is millions of pixels", lambda: FHD_PIXELS > 2e6 and UHD_PIXELS > 8e6,
     f"1080p = {FHD_PIXELS:,} pixels, 4K = {UHD_PIXELS:,} (on screen: 8,294,400 for 4K)"),
    ("that need the same little calculation (each pixel runs the same shader program)", lambda: True,
     "[G1] pixel shaders: one program run for every pixel"),
    ("instead of a few big cores, it has thousands of tiny ones working at once",
     lambda: CORES_5090 > 1000, "[N1] 21,760 CUDA cores in the RTX 5090; desktop CPUs have about 6 to 24 cores"),
    ("scientists started disguising their maths as pictures", lambda: True,
     "[G1] GPGPU before CUDA: data stored as textures, computation done by drawing (pixel shaders)"),
    ("and the chip solved it, thinking it was just drawing a game", lambda: True,
     "[G1] the GPU only knew how to draw; personified (it 'thought' it was drawing)"),
    ("that changed in 2007 when NVIDIA released CUDA", lambda: CUDA_YEAR == 2007,
     "[C1] first public CUDA SDK 15/16 February 2007 (announced November 2006)"),
    ("so programmers could talk to those cores in plain code", lambda: True,
     "[C1][G1] CUDA C, an extension of C; no graphics concepts needed"),
    ("you write one small function, called a kernel, and CUDA runs it on thousands of threads at once",
     lambda: True, "[C2] a kernel is executed in parallel by many CUDA threads (a grid of thread blocks)"),
    ("in squads of thirty-two that march in perfect step", lambda: WARP == 32,
     "[C2] warps of 32 threads, one common instruction at a time"),
    ("in 2012 a student trained an AI on two gaming cards", lambda: ALEXNET_YEAR == 2012,
     "[A1] AlexNet, two GTX 580 3GB (GeForce gaming cards); Krizhevsky was a PhD student"),
    ("in his bedroom", lambda: True, "[A2] IEEE Spectrum / CHM: 'in Krizhevsky's bedroom at his parents' house'"),
    ("it crushed every rival at recognising photos", lambda: 26.2 - 15.3 > 10,
     "[A1] ILSVRC-2012 top-5 error 15.3% vs 26.2% for the runner-up (on screen)"),
    ("kicking off the AI boom", lambda: True, "[A2] widely called the turning point of deep learning (simplified)"),
    ("today the biggest gaming card has 21,760 cores", lambda: CORES_5090 == 21760,
     "[N1] RTX 5090; [N3] still the fastest gaming GPU in December 2026"),
    ("104.8 trillion operations a second (on screen)", lambda: abs(CORES_5090 * 2 * BOOST_GHZ * 1e9 / 1e12 - TFLOPS_5090) < 0.1,
     "[N2] 104.8 TFLOPS FP32 = 21,760 cores x 2 x 2.407 GHz"),
    ("if everyone on Earth did one sum a second, we'd need over three hours to match one second of it",
     lambda: 3 * 3600 < seconds_needed < 4 * 3600,
     f"104.8e12 / 8.3e9 = {seconds_needed:,.0f} s = {seconds_needed / 3600:.2f} h [N2][P1]"),
    ("everyone on Earth: about 8.3 billion people (on screen)", lambda: 8.2e9 <= POP <= 8.4e9, "[P1] UN WPP 2024"),
]


def report() -> tuple[str, bool]:
    rows, ok = [], True
    for claim, check, note in CLAIMS:
        good = bool(check())
        ok &= good
        rows.append(f"| {'PASS' if good else 'FAIL'} | {claim} | {note} |")
    text = "# facts.md\n\n| | Claim | Source / check |\n|---|---|---|\n" + "\n".join(rows) + "\n"
    return text, ok and bool(CLAIMS)
