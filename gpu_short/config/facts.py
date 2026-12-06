"""
config/facts.py -- every number the viewer hears comes from here (tools/narration.py fills {{key}} tokens).

The GPU Short. Claims and sources are in research/notes.md. Add a Fact here before putting a number in the
script or on screen.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Fact:
    value: float
    unit: str = ""
    fmt: str = ",.0f"
    source: str = ""


class _Facts(dict):
    def fact(self, key: str) -> Fact:
        return self._meta[key]

    def __init__(self, table: dict[str, Fact]):
        super().__init__({k: f.value for k, f in table.items()})
        self._meta = table


F = _Facts({
    # spoken
    "fps": Fact(60, "frames/s", "d", "the common target refresh rate"),
    "cuda_year": Fact(2006, "", "d", "Nvidia announced CUDA on 8 Nov 2006 with the GeForce 8800 GTX"),
    "warp": Fact(32, "threads", "d", "CUDA Programming Guide: warps of 32 threads"),
    "alexnet_year": Fact(2012, "", "d", "Krizhevsky, Sutskever & Hinton 2012 (ILSVRC-2012)"),
    "alexnet_gpus": Fact(2, "GPUs", "d", "two GTX 580 3GB GPUs, 5-6 days of training"),
    "px_per_core": Fact(500, "pixels", "d", "8,294,400 pixels (4K) / 16,384 cores = 506, said as 'about five hundred'"),
    "cluster": Fact(24576, "GPUs", ",.0f", "Meta, Building Meta's GenAI Infrastructure (2024): two clusters of 24,576 H100s"),
    # on screen only
    "tflops": Fact(82.6, "TFLOPS", ",.1f", "RTX 4090 FP32, Tom's Hardware review (Nvidia: 83 TFLOPS)"),
    "gpu_cores": Fact(16384, "CUDA cores", ",.0f", "RTX 4090, Nvidia product page"),
    "cpu_cores": Fact(16, "cores", "d", "a high-end desktop CPU, e.g. Ryzen 9 9950X"),
    "people": Fact(8.2e9, "people", ",.0f", "UN WPP 2024: 8.23 billion at mid-2025"),
    "px_4k": Fact(8294400, "pixels", ",.0f", "3840 x 2160"),
    "err_alexnet": Fact(15.3, "%", ".1f", "ILSVRC-2012 top-5 error, AlexNet"),
    "err_second": Fact(26.2, "%", ".1f", "ILSVRC-2012 top-5 error, second place"),
})
