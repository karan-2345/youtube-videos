"""
tools/cover.py -- the Reels / Shorts cover: a frame of the rendered scene with a two-line title in Gelasio Bold,
on a brown plaque,
everything inside the middle 3:4 (Instagram's grid crop). -> renders/final/cover.png (+ cover_34_check.png)
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

T_FRAME = 0.45                       # the hook: the great stones closing in, a visitor for scale
LINES = [("BUILT WITH", style.PALETTE["ink"]), ("NO CEMENT", style.PALETTE["ink"])]
PLATE = (58, 35, 20, 226)                # the brown plaque the film's own titles sit on


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    frame = ROOT / "renders" / "cover" / f"t{T_FRAME:06.2f}.png"
    frame.parent.mkdir(parents=True, exist_ok=True)
    import os
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2", "STILLS": "renders/cover"}, stdout=subprocess.DEVNULL)
    im = Image.open(frame).convert("RGB")
    font_path = ROOT / "assets" / "fonts" / "Gelasio-Bold.ttf"
    size = 160
    while max(ImageFont.truetype(str(font_path), size).getbbox(t)[2] for t, _ in LINES) > 860:
        size -= 4
    f = ImageFont.truetype(str(font_path), size)
    y, step = 300, int(size * 1.06)
    w = max(f.getbbox(t)[2] for t, _ in LINES)
    top, last = (f.getbbox(t, anchor="mt") for t in (LINES[0][0], LINES[-1][0]))
    box = (540 - w // 2 - 54, y + top[1] - 36, 540 + w // 2 + 54, y + step * (len(LINES) - 1) + last[3] + 36)
    plate = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(plate).rectangle((box[0], box[1] + 10, box[2], box[3] + 10), fill=(20, 10, 5, 170))
    plate = plate.filter(ImageFilter.GaussianBlur(16))
    d = ImageDraw.Draw(plate); d.rectangle(box, fill=PLATE)
    for yy in (box[1], box[3] - 4):
        d.rectangle((box[0], yy, box[2], yy + 4), fill=(236, 226, 210, 225))
    im.paste(plate, (0, 0), plate)
    for text, color in LINES:
        ImageDraw.Draw(im).text((540, y), text, font=f, fill=color, anchor="mt")
        y += step
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
