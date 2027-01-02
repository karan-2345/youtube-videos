"""Find things that jump in a single frame of a finished render (a mesh that pops in, a clock that wraps, the loop).

    python3 tools/pops.py [renders/scene.mp4]

A pop is a pixel that jumps in one step and sits still in the steps on both sides of it. Hard cuts, titles that change
their digits and a frame-by-frame clock are listed too: check that every other line is meant. The draft preview shows
only every 6th frame, so it can't show these. About a minute for a 70 s film.
"""
import json
import subprocess
import sys

import numpy as np

W, H, BW, BH = 270, 480, 30, 30


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else "renders/scene.mp4"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"],
                         capture_output=True, check=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
    n = len(F)
    step = lambda k: np.abs(F[(k + 1) % n] - F[k % n])                  # step k goes from frame k to k + 1; the last one is the loop
    r = np.zeros((n, H // BH, W // BW), np.float32)
    a, b = step(n - 1), step(0)
    for k in range(n):
        c = step(k + 1)
        r[k] = np.maximum(b - 2 * np.maximum(a, c) - 3, 0).reshape(H // BH, BH, W // BW, BW).mean((1, 3))
        a, b = b, c
    m = r.reshape(n, -1).max(1)
    usual = np.array([np.median(m[max(0, k - 20):k + 21]) for k in range(n)])
    cuts = [c[1] for c in json.load(open("renders/cache/scene.json"))["shots"]["cuts"]]
    hits = [k for k in range(n) if m[k] > 2.5 * usual[k] + 0.35]
    print(f"{n} frames, {len(hits)} single-frame jumps (size, how many of the {r[0].size} blocks, the block that jumps most as row, column)")
    for k in hits:
        t = (k + 1) / 60
        note = "loop" if k == n - 1 else "cut" if any(abs(t - c) < 0.03 for c in cuts) else ""
        print(f"  {t:7.3f} s  frame {k + 1:5d}  size {m[k]:6.1f}  blocks {(r[k] > 0.35).sum():4d}  at {divmod(int(r[k].argmax()), W // BW)}  {note}")


if __name__ == "__main__":
    main()
