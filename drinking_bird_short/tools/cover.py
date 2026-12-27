"""
tools/cover.py -- the cover of the Short: the bird tipping towards its glass, close up, with the topic as a headline (Gelasio Bold, no boxes, a soft
shadow only). Everything that matters lies inside the middle 3:4, Instagram's grid crop.
-> renders/final/short.png (the cover to upload; cover.png is the same picture under the pipeline's usual name) + cover_34_check.png
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

T_FRAME = 0.44                       # the beak is on its way to the water (the camera of the cover is in scenes/3d/DrinkingBird.js, COVER)
FONT = str(ROOT / "assets/fonts/Gelasio-Bold.ttf")


def letters(size, items):
    """items: (text, centre x, top y of the capitals, font px, tracking px, colour) -> a transparent layer with a soft shadow under it"""
    face, k = Image.new("RGBA", size, (0, 0, 0, 0)), 1
    d = ImageDraw.Draw(face)
    for text, cx, top, px, track, col in items:
        f = ImageFont.truetype(FONT, px); w = sum(f.getlength(c) for c in text) + track * (len(text) - 1); x = cx - w / 2; y = top - f.getbbox("H")[1]
        for c in text:
            d.text((x, y), c, font=f, fill=col); x += f.getlength(c) + track
    a = face.getchannel("A"); out = Image.new("RGBA", size, (0, 0, 0, 0))
    for blur, off, o in ((26, 6, .62), (7, 4, .55)):
        s = Image.new("RGBA", size, (6, 20, 21, 0)); s.putalpha(Image.eval(Image.new("L", size, 0).copy(), lambda v: v)); m = Image.new("L", size, 0); m.paste(a, (0, off)); s.putalpha(m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v, o=o: int(v * o))); out = Image.alpha_composite(out, s)
    return Image.alpha_composite(out, face)


def build() -> Path:
    out = ROOT / "renders" / "final" / "short.png"
    raw = ROOT / "renders" / "stills" / f"cover{T_FRAME:06.2f}.png"
    if "--type" not in sys.argv or not raw.exists():                 # --type: only the lettering anew
        subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT, env={**os.environ, "Q": "cover=1&ss=2&samples=1&type=none", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    im = Image.open(raw).convert("RGBA")
    P = style.PALETTE
    im = Image.alpha_composite(im, letters(im.size, [("DRINKING", 540, 284, 166, 2, P["ink"]), ("BIRD", 540, 436, 166, 10, P["ink"]), ("NO MOTOR", 540, 1508, 126, 8, P["amber"])])).convert("RGB")
    out.parent.mkdir(parents=True, exist_ok=True); im.save(out); shutil.copy2(out, out.with_name("cover.png"))
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
