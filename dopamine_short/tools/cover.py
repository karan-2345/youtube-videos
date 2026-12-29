"""
tools/cover.py -- the Reels / Shorts cover: a frame of the hook with a two-line title in the film's own type (white Gelasio Bold with a dark edge, no box),
everything inside the middle 3:4 (Instagram's grid crop). -> renders/final/cover.png (+ cover_34_check.png)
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

T_FRAME = 2.75                                       # the switch has just been flicked up
CAM = "56,108,66,0.4,86.4,6.6,27.5"                  # the hook's view from a little higher, so the clock leaves a plain wall for the title
LINES = ["TIME HAS", "A SWITCH"]
PX, TOP = 132, 270                                   # size, and the top of the first line


def title(im: Image.Image, lines, px=PX, top=TOP) -> Image.Image:
    im = im.convert("RGBA"); sh = Image.new("RGBA", im.size); font = lambda n: ImageFont.truetype(str(ROOT / "assets" / "fonts" / style.FONT_FILES[("Gelasio", 700)]), n)
    rows = []
    for i, s in enumerate(lines):
        n = px
        while font(n).getlength(s) > 940: n -= 2
        rows.append((s, font(n), top + round(i * px * 1.06)))
    for s, f, y in rows:
        ImageDraw.Draw(sh).text((540, y + 6), s, font=f, anchor="ma", fill=(6, 8, 10, 190), stroke_width=8, stroke_fill=(6, 8, 10, 190))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)))
    for s, f, y in rows:
        ImageDraw.Draw(im).text((540, y), s, font=f, anchor="ma", fill=style.PALETTE["ink"], stroke_width=8, stroke_fill=style.PALETTE["bg"])
    return im.convert("RGB")


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": f"cover=1&ss=2&type=none&dof=0&cam={CAM}", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    im = title(Image.open(ROOT / "renders" / "stills" / f"cover{T_FRAME:06.2f}.png"), LINES)
    im.save(out); im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
