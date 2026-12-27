"""
tools/cover.py -- the Reels / Shorts cover: a frame of the rendered scene with a two-line title in Gelasio Bold,
everything inside the middle 3:4 (Instagram's grid crop). -> renders/final/cover.png (+ cover_34_check.png)
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

T_FRAME = 0.10                       # the hook: the ring, whole
LINES = ["A RING OF", "JUST WATER"]


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    frame = ROOT / "renders" / "stills" / f"t{T_FRAME:06.2f}.png"
    frame.parent.mkdir(parents=True, exist_ok=True)
    import os
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2"}, stdout=subprocess.DEVNULL)
    im = Image.open(frame).convert("RGB")
    low = 118                            # the ring a little lower, so that the title sits on open water above it
    top = im.crop((0, 0, 1080, low)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    im = Image.fromarray(np.concatenate([np.asarray(top), np.asarray(im)[: 1920 - low]]))
    font_path = ROOT / "assets" / "fonts" / "Gelasio-Bold.ttf"
    y = 252
    for text in LINES:                   # white on a crimson plaque, as in the film
        f = ImageFont.truetype(str(font_path), 126)
        x0, y0, x1, y1 = f.getbbox(text)
        w, h = x1 - x0 + 84, y1 - y0 + 62
        X = (1080 - w) // 2
        shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rectangle((X, y + 12, X + w, y + h + 12), fill=(10, 0, 2, 170))
        shadow = shadow.filter(ImageFilter.GaussianBlur(20))
        im.paste(shadow, (0, 0), shadow)
        d = ImageDraw.Draw(im)
        d.rectangle((X, y, X + w, y + h), fill=style.PALETTE["plate"])
        d.text((X + 42 - x0, y + 31 - y0), text, font=f, fill=style.PALETTE["ink"])
        y += h + 14
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
