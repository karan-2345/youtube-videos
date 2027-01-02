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

T_FRAME = 0.05                       # frame 0 of the hook ...
CAM = "9.15,2.15,.23,9.5,-.72,.06,33,-.58"   # ... from a camera of its own: both wing tips in, and plain curtain behind the title (?cam= in IonWind.js)
LINES = ["NO PROPELLER,", "NO JET ENGINE"]
PX, TOP = 118, 440                   # size, and the top of the first line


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


# the aeroplane's outline in the cover's picture: sharp inside it, the soft hall outside
PLANE = [(15, 1225), (60, 1212), (300, 1232), (500, 1160), (800, 1020), (1000, 760), (1080, 660), (1080, 740), (940, 985), (1045, 1160), (925, 1262), (880, 1180), (700, 1275), (610, 1400), (510, 1470), (440, 1465),
         (425, 1400), (300, 1492), (205, 1345)]


def shot(q: str) -> Image.Image:
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": f"cover=1&ss=2&samples=1&type=none&cam={CAM}{q}", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    return Image.open(ROOT / "renders" / "stills" / f"cover{T_FRAME:06.2f}.png").convert("RGB")


def build() -> Path:
    out, soft, sharp, m = ROOT / "renders" / "final" / "cover.png", shot(""), shot("&dof=0"), Image.new("L", (1080, 1920))
    ImageDraw.Draw(m).polygon(PLANE, fill=255)
    im = title(Image.composite(sharp, soft, m.filter(ImageFilter.GaussianBlur(7))), LINES)
    im.save(out); im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
