"""
tools/quickview.py -- a fast preview: every Nth frame, small, no motion blur, in 4 processes at once, with the voice.
    python3 tools/quickview.py 6            # -> renders/preview/quick.mp4 (about 5 min); then: python3 tools/quickview.py sheet 30 36
"""
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
d = json.loads((ROOT / "renders/cache/scene.json").read_text())
n, fps, out = d["frames"], d["fps"], ROOT / "renders/preview"
if sys.argv[1] == "sheet":                                    # python3 tools/quickview.py sheet t0 t1 [count]
    t0, t1, k = float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 24
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(t0), "-t", str(t1 - t0), "-i", str(out / "quick.mp4"), "-vf",
                    f"fps={k / (t1 - t0)},scale=200:-1,tile={(k + 1) // 2}x2", "-frames:v", "1", str(out / "sheet.png")], check=True)
    sys.exit()
(out / "f").mkdir(parents=True, exist_ok=True)
step = int(sys.argv[1]); fr = list(range(0, n, step)); q = -(-len(fr) // 4)
for f in (out / "f").glob("*.png"):
    f.unlink()
ps = [subprocess.Popen(["node", "tools/capture.js", "stills", *[f"{f / fps:.4f}" for f in fr[i * q:(i + 1) * q]]], cwd=ROOT, stdout=open(out / f"log{i}.txt", "w"),
                       env={**os.environ, "Q": "ss=0.6&blur=1&samples=1", "STILLS": "renders/preview/f", "PFX": "p"}) for i in range(4)]
[p.wait() for p in ps]
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps / step), "-pattern_type", "glob", "-i", str(out / "f/p*.png"), "-i", str(ROOT / "audio/voice.wav"),
                "-vf", "scale=540:-2", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(out / "quick.mp4")], check=True)
bad = {ln for i in range(4) for ln in (out / f"log{i}.txt").read_text().splitlines() if ln.strip() and "renders/" not in ln and "renderer:" not in ln}
print("quick.mp4", len(fr), "frames;", "page messages: " + " | ".join(sorted(bad))[:2000] if bad else "no shader errors or warnings in any frame")
