"""
tools/cover.py -- the cover: the stone itself, in full tilt, with an arrow each way (its own camera in Rattleback.js, "?cover=1"), the name in Gelasio
Bold capitals and one short question. Everything that matters is inside the middle 3:4 (Instagram's grid crop). -> renders/final/cover.png (+ cover_34_check.png)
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

LINES = [("RATTLEBACK", 128, 330, "ink"), ("Why does it reverse", 76, 1385, "ink"), ("its own spin?", 76, 1475, "accent")]      # text, size, top, colour


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", "1"], check=True, cwd=ROOT, env={**os.environ, "Q": "cover=1&ss=2&samples=4&type=none", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    im = Image.open(ROOT / "renders" / "stills" / "cover001.00.png").convert("RGB"); sh = Image.new("L", im.size, 0); ds = ImageDraw.Draw(sh); L = []
    for s, px, y, col in LINES:
        f = ImageFont.truetype(str(ROOT / "assets/fonts/Gelasio-Bold.ttf"), px); x = 540 - ds.textlength(s, font=f) / 2; assert x > 48, s; L.append((s, f, x, y, col)); ds.text((x, y + 5), s, font=f, fill=255)
    for r, o in ((34, .62), (7, .55)):
        im = Image.composite(Image.new("RGB", im.size, (20, 15, 10)), im, sh.filter(ImageFilter.GaussianBlur(r)).point(lambda v: min(255, int(v * o * (2.7 if r > 20 else 1.2)))))
    d = ImageDraw.Draw(im)
    for s, f, x, y, col in L: d.text((x, y), s, font=f, fill=style.PALETTE[col])
    im.save(out); im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
