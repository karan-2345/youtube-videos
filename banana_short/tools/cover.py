"""
tools/cover.py -- the Reels / Shorts cover: a frame of the rendered scene with a two-line title in Inter ExtraBold,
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

T_FRAME = 4.5                        # the hook just after it lands: a whole display of identical, sharp bananas
LINES = [("BANANA", style.PALETTE["banana"]), ("CLONES", style.PALETTE["cool"])]


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover.png"
    frame = ROOT / "renders" / "stills" / f"t{T_FRAME:06.2f}.png"
    frame.parent.mkdir(parents=True, exist_ok=True)
    import os
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2&blur=0"}, stdout=subprocess.DEVNULL)
    im = Image.open(frame).convert("RGB")
    font_path = ROOT / "assets" / "fonts" / "Inter-VariableFont_opsz,wght.ttf"
    # a soft dark band behind the title: the yellow word sits on yellow bananas
    import numpy as np
    a = np.asarray(im, float)
    yy = np.arange(a.shape[0])[:, None, None]
    band = 0.6 * np.clip(np.minimum((yy - 200) / 110, (680 - yy) / 110), 0, 1)
    im = Image.fromarray((a * (1 - band)).astype("uint8"))
    y = 290
    for text, color in LINES:
        size = 150
        while True:
            f = ImageFont.truetype(str(font_path), size)
            try:
                f.set_variation_by_axes([32, 800])        # opsz, wght: ExtraBold display cut
            except Exception:
                f.set_variation_by_name("ExtraBold")
            w = f.getbbox(text)[2]
            if w <= 940 or size < 60:
                break
            size -= 4
        shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).text((540, y), text, font=f, fill=(0, 0, 0, 230), anchor="mt")
        im.paste(shadow.filter(ImageFilter.GaussianBlur(18)), (0, 0), shadow.filter(ImageFilter.GaussianBlur(18)))
        ImageDraw.Draw(im).text((540, y), text, font=f, fill=color, anchor="mt")
        y += int(size * 1.08)
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
