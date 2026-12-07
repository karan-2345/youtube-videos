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

1. What Happens Inside Your Graphics Card 🤯
2. There Are 16,000 Tiny Workers In Your GPU
3. Why AI Runs On Gaming Chips 🎮

## YouTube Shorts description

Every time you press play, about 16,000 tiny cores inside your graphics card wake up. A CPU has a few genius cores
that do any job one after another; a GPU has thousands of simple ones that all work at the same time. That's perfect
for games (each core colors about 500 of the 8 million pixels in a 4K frame, 60 times a second), and since CUDA in
2006 it works for any math, including the giant grids of numbers that AI is made of. In 2012 a neural network
trained on two gaming cards won ImageNet by a mile; today the biggest AIs train on clusters of tens of thousands of
GPUs.

Which graphics card is in your computer? Tell me in the comments 👇

Sources: Nvidia RTX 4090 specifications (16,384 CUDA cores); CUDA Programming Guide; Krizhevsky, Sutskever & Hinton
2012 (ImageNet); Meta, "Building Meta's GenAI Infrastructure" (2024, two 24,576-GPU clusters).

#shorts #gpu #nvidia #cuda #ai #pcgaming #tech #science #didyouknow

## Instagram Reels caption

There are 16,000 tiny workers inside your graphics card 🤯 Which GPU are you running? 👇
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
