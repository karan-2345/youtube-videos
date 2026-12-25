"""
tools/cover.py -- the Reels / Shorts cover: a frame of the scene with a two-line title in white Gelasio Bold on crimson,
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

T_FRAME = 1.75                       # the hook: his whole face, the flying tie, and the clouds and the wing behind him
LINES = ["SUCKED", "OUT ALIVE"]      # white on one crimson plaque, like the film's own titles
PLAQUE, PAD = (168, 13, 24), (52, 40)


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    frame = ROOT / "renders" / "stills" / f"t{T_FRAME:06.2f}.png"
    frame.parent.mkdir(parents=True, exist_ok=True)
    import os
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2&mb=1"}, stdout=subprocess.DEVNULL)
    im = Image.open(frame).convert("RGB")
    font_path = ROOT / "assets" / "fonts" / "Gelasio-Bold.ttf"
    size, y0 = 220, 1110
    while True:                                       # one size for both lines, the widest at most 860 px
        f = ImageFont.truetype(str(font_path), size)
        boxes = [f.getbbox(t, anchor="ls") for t in LINES]
        if max(b[2] - b[0] for b in boxes) <= 860:
            break
        size -= 2
    caps, step = -min(b[1] for b in boxes), int(size * 1.02)
    w = max(b[2] - b[0] for b in boxes)
    x0, x1 = 540 - w // 2 - PAD[0], 540 + w // 2 + PAD[0]
    y1 = y0 + 2 * PAD[1] + caps + step * (len(LINES) - 1)
    shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rectangle((x0, y0 + 14, x1, y1 + 14), fill=(40, 0, 4, 170))
    shadow = shadow.filter(ImageFilter.GaussianBlur(26))
    im.paste(shadow, (0, 0), shadow)
    d = ImageDraw.Draw(im)
    d.rectangle((x0, y0, x1, y1), fill=PLAQUE)
    for k, text in enumerate(LINES):
        d.text((540, y0 + PAD[1] + caps + k * step), text, font=f, fill="#ffffff", anchor="ms")
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
