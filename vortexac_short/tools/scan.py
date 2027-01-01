"""
tools/scan.py -- look at every frame of the finished render for what contact sheets miss: black frames, frozen frames,
things that pop in or out (a jump that is not a cut), and the loop seam.   python3 -m tools.scan [video]   (about 30 s)
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
W, H = 54, 96


def main() -> None:
    video = sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "renders" / "scene.mp4")
    d = json.loads((ROOT / "renders/cache/scene.json").read_text())
    fps, cuts = d["fps"], {round(t * d["fps"]) for _, t in d["shots"]["cuts"]}
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", video, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(float)
    mean, step = a.mean((1, 2, 3)), np.abs(np.diff(a, axis=0)).mean((1, 2, 3))
    usual = np.array([np.median(step[max(0, i - 8):i + 9]) for i in range(len(step))])
    pops = [f"{(i + 1) / fps:.2f} s" for i in range(len(step)) if step[i] > 3 * usual[i] + 2 and all(abs(i + 1 - c) > 1 for c in cuts)]
    dark = np.where(mean < 4)[0]
    print(f"  {len(a)} frames (scene.json says {d['frames']})")
    print(f"  nearly black: {len(dark)}" + (f", from {dark[0] / fps:.2f} s to {dark[-1] / fps:.2f} s" if len(dark) else ""))
    print(f"  frozen steps: {(step < 0.02).sum()}")
    print(f"  jumps that are not cuts: {pops or 'none'}")
    print(f"  loop seam {np.abs(a[-1] - a[0]).mean():.2f}, an ordinary step there {step[0]:.2f}")


if __name__ == "__main__":
    main()
