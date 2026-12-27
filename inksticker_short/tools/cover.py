"""
tools/cover.py -- the Reels / Shorts cover: the hook's own frame, whose title is painted on the desk (nothing is laid over it), at full
quality and with everything that matters inside the middle 3:4 (Instagram's grid crop). -> renders/final/cover_v2.png (+ cover_v2_34_check.png)
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from config import style  # noqa: E402

T_FRAME = 3.30                       # the whole picture is there, half of it still behind the phone that sent it


def build() -> Path:
    out = ROOT / "renders" / "final" / "cover_v2.png"
    subprocess.run(["node", str(ROOT / "tools" / "capture.js"), "stills", str(T_FRAME)], check=True, cwd=ROOT,
                   env={**os.environ, "Q": "cover=1&ss=2&type=none", "PFX": "cover"}, stdout=subprocess.DEVNULL)
    im = Image.open(ROOT / "renders" / "stills" / f"cover{T_FRAME:06.2f}.png").convert("RGB")
    im.save(out)
    im.crop((0, style.SAFE_34_Y[0], 1080, style.SAFE_34_Y[1])).resize((540, 720)).save(out.with_name("cover_v2_34_check.png"))
    return out


if __name__ == "__main__":
    print(" ", build().relative_to(ROOT))
