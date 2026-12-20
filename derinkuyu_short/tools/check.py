"""
tools/check.py -- measure the finished Short: frames and duration, loudness and true peak, captions against the
script, the loop seam (last frame vs first, next to an ordinary frame step), and a contact sheet of the captioned final.

    python3 -m tools.check   -> prints the numbers, writes renders/check/sheet.png
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config.narration import BEATS  # noqa: E402

FINAL = ROOT / "renders" / "final"
NAME = "derinkuyu_short"


def frame(video: Path, n: int) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vf", f"select=eq(n\\,{n})", "-vframes", "1", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3).astype(np.float32)


def main():
    out = {}
    v = FINAL / f"{NAME}.mp4"
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                                    "stream=nb_read_frames,width,height,r_frame_rate:format=duration,size", "-of", "json", str(v)],
                                   capture_output=True, text=True).stdout)
    st = pr["streams"][0]
    out["video"] = f"{st['width']}x{st['height']} @ {st['r_frame_rate']}, {st['nb_read_frames']} frames, {float(pr['format']['duration']):.3f} s, {int(pr['format']['size']) / 1e6:.1f} MB"
    eb = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(v), "-af", "ebur128=peak=true", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    out["loudness"] = f"{re.findall(r'I:\s+(-?[\d.]+) LUFS', eb)[-1]} LUFS integrated, true peak {re.findall(r'Peak:\s+(-?[\d.]+) dBFS', eb)[-1]} dBTP"
    srt = (FINAL / "captions" / f"{NAME}.srt").read_text()
    # each block is: index, times, then text lines (a text line may start with a digit, like "20,000")
    text = " ".join(" ".join(b.splitlines()[2:]) for b in srt.strip().split("\n\n"))
    script = " ".join(t for _, t in BEATS)
    out["captions"] = "SRT text equals the script" if text.split() == script.split() else "SRT DIFFERS from the script"
    n = int(st["nb_read_frames"])
    clean = FINAL / f"{NAME}_clean.mp4"
    f0, f1, fl = frame(clean, 0), frame(clean, 1), frame(clean, n - 1)
    out["seam"] = f"last->first mean diff {np.abs(fl - f0).mean():.2f} levels; ordinary step 0->1 {np.abs(f1 - f0).mean():.2f}"
    for k, val in out.items():
        print(f"  {k:9s} {val}")
    # contact sheet: 60 frames from the captioned final
    (ROOT / "renders" / "check").mkdir(parents=True, exist_ok=True)
    w, h, cols = 180, 320, 12
    times = np.linspace(0, n - 1, 60).astype(int)
    sheet = Image.new("RGB", (cols * (w + 4), 5 * (h + 18)), "white")
    tmp = ROOT / "renders" / "check" / "frames"
    tmp.mkdir(parents=True, exist_ok=True)
    sel = "+".join(f"eq(n\\,{int(fn)})" for fn in times)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(v), "-vf", f"select={sel},scale={w}:{h}", "-vsync", "0", str(tmp / "c%03d.png")], check=True)
    for i, fn in enumerate(times):
        im = Image.open(tmp / f"c{i + 1:03d}.png").convert("RGB")
        x, y = (i % cols) * (w + 4), (i // cols) * (h + 18)
        sheet.paste(im, (x, y + 16)); ImageDraw.Draw(sheet).text((x + 3, y + 2), f"{fn / 60:.1f}s", fill="black")
    sheet.save(ROOT / "renders" / "check" / "sheet.png")
    (ROOT / "renders" / "check" / "numbers.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
