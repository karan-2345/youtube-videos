"""
tools/cover.py -- the Reels / Shorts cover: the hook's own frame at full quality, the two temperatures at the two ends and "SAME AIR" under it, set in the
film's own type with nothing behind it. Everything that matters lies inside the middle 3:4 (Instagram's grid crop).
-> renders/final/cover.png (+ cover_34_check.png)
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

T_FRAME = 2.55
P, FONTS = style.PALETTE, ROOT / "assets" / "fonts"


def text(im: Image.Image, xy, s: str, px: int, col: str, anchor="ls", font="BarlowCondensed_800ExtraBold.ttf") -> None:
    """a word with the film's soft shadow and dark hairline, no box"""
    f = ImageFont.truetype(str(FONTS / font), px); sh = Image.new("RGBA", im.size); d = ImageDraw.Draw(sh)
    d.text((xy[0], xy[1] + 8), s, font=f, fill=(5, 18, 16, 235), anchor=anchor, stroke_width=10, stroke_fill=(5, 18, 16, 235))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(20))); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4)).point(lambda v: v * .45))
    ImageDraw.Draw(im).text(xy, s, font=f, fill=col, anchor=anchor)


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"; still = ROOT / "renders" / "stills" / f"cover{T_FRAME:06.2f}.png"
    if "--keep" not in sys.argv or not still.exists():
        subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                       env={**os.environ, "Q": "cover=1&ss=2&type=none", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    im = Image.open(still).convert("RGBA")
    for v, y, col in (("127", 500, P["pos"]), ("−9", 1440, P["neg"])):
        text(im, (1016, y - 74), "°C", 120, col, "rs"); text(im, (904, y), v, 232, col, "rs")
    text(im, (540, 1656), "SAME AIR", 262, P["ink"], "ms")
    im = im.convert("RGB"); im.save(out); im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
