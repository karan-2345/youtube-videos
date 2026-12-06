"""
tools/upload.py -- titles, description, hashtags and the pinned comment for YouTube Shorts and Instagram Reels
-> renders/final/upload.md. The claims match research/notes.md.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def _dur(p: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                         capture_output=True, text=True)
    return float(out.stdout.strip() or 0)


def write() -> Path:
    fin = ROOT / "renders" / "final"
    fin.mkdir(parents=True, exist_ok=True)
    d = _dur(fin / "gpu_short.mp4")
    text = f"""# Upload: How a GPU works (and why AI runs on it)

Video: `gpu_short.mp4` ({d:.1f} s, 1080 x 1920, 60 fps, captions burned in). For a platform that adds its own
captions use `gpu_short_clean.mp4` + `gpu_short.srt`. Cover: `cover.png` (3:4-safe).

## Title (pick one; the first is recommended)

1. This Chip Does More Math Than All Of Humanity 🤯
2. Why AI Runs On Gaming Chips 🎮
3. CPU vs GPU, Explained In 60 Seconds ⚡

## YouTube Shorts description

A top gaming graphics card does about 83 trillion calculations every second, more than all 8 billion people on
Earth combined (if each did one sum a second). The trick: a CPU has a few big cores that work through jobs one at a
time, while a GPU has thousands of tiny cores that all work at once. That's perfect for games (millions of pixels,
the same math for each), and since CUDA in 2006 it works for any math, including the giant grids of numbers that AI
is made of.

Which graphics card are you using? Tell me in the comments 👇

Sources: Nvidia RTX 4090 specifications; CUDA Programming Guide (warps of 32 threads); Krizhevsky, Sutskever &
Hinton 2012 (ImageNet); Nvidia Volta whitepaper (tensor cores); UN World Population Prospects 2024.

#shorts #gpu #nvidia #cuda #ai #pcgaming #tech #science #didyouknow

## Instagram Reels caption

Your graphics card is basically 16,000 tiny calculators working at the same time 🤯 Which GPU are you running? 👇
Send this to a friend who thinks GPUs are just for gaming 🎮

#gpu #nvidia #ai #pcgaming #tech #techreels #reels

## Pinned comment

Fun fact: this video about GPUs was rendered without a GPU 😅 (all on a CPU, frame by frame). What are you running? 👇
"""
    out = fin / "upload.md"
    out.write_text(text, encoding="utf-8")
    return out


if __name__ == "__main__":
    print(write())
