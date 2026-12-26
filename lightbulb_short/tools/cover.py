"""
tools/cover.py -- the Reels / Shorts cover: a frame of the rendered scene with a two-line title in Gelasio Bold,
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

T_FRAME = 55.55                      # the boss with a light bulb for a head, before the mire takes them
LINES = [("MADE TO DIE", 122), ("AT 1,000 HOURS", 76)]
TOP, RED, FEAT = 1190, (168, 10, 22), ["lnum"]      # white type on a crimson plate, across the chest


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame = ROOT / "renders" / "stills" / f"t{T_FRAME:06.2f}.png"
    frame.parent.mkdir(parents=True, exist_ok=True)
    import os
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2"}, stdout=subprocess.DEVNULL)
    im = Image.open(frame).convert("RGB")
    face = ROOT / "assets" / "fonts" / "Gelasio-Bold.ttf"
    fonts = [ImageFont.truetype(str(face), s) for _, s in LINES]
    boxes = [f.getbbox(t, features=FEAT) for f, (t, _) in zip(fonts, LINES)]
    w, gap, pad = max(b[2] - b[0] for b in boxes) + 110, 34, 44
    h = sum(b[3] - b[1] for b in boxes) + gap + 2 * pad
    shade = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(shade).rectangle((540 - w / 2, TOP + 16, 540 + w / 2, TOP + h + 16), fill=(0, 0, 0, 190))
    shade = shade.filter(ImageFilter.GaussianBlur(26))
    im.paste(shade, (0, 0), shade)
    d = ImageDraw.Draw(im)
    d.rectangle((540 - w / 2, TOP, 540 + w / 2, TOP + h), fill=RED)
    y = TOP + pad
    for (text, _), f, b in zip(LINES, fonts, boxes):
        d.text((540 - (b[0] + b[2]) / 2, y - b[1]), text, font=f, fill=(255, 255, 255), features=FEAT)
        y += b[3] - b[1] + gap
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
