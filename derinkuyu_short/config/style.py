"""
config/style.py -- the visual, voice and audio contract for the Derinkuyu Short ("a city under your feet").

Look: a cut-away diorama of an underground city carved in soft volcanic tuff, eight floors deep under a Cappadocian
town at golden hour (Mount Erciyes far behind). The cut face is dark banded rock; every room glows with oil lamps,
warm amber against the cool dark. 1963 is lantern light in black tunnels; the raid is sunlit dust on the plateau; the
well is daylight falling down a shaft onto teal water. Inter ExtraBold type, ONE warm accent (amber) for numbers that
impress, an ice cyan for air and water, a hot red for the raiders.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Derinkuyu"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04060A",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FFB347",    # amber: the numbers that impress, the spoken word in captions
    "cool":        "#7FE0FF",    # ice cyan: cold, water, glass
    "hot":         "#FF5A36",    # heat, danger, radiation
    "good":        "#7CF29A",    # alive again
    "space":       "#020409",
    "moss":        "#5FA33A",
    "bear":        "#E9C9A0",
}

FONT_SANS = "Inter"
FONT_CAPTIONS = "Archivo Captions"
FONT_FILES = {FONT_SANS: ["Inter-VariableFont_opsz,wght.ttf"]}

SAFE_34_Y = (240, 1680)          # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)         # word captions band

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.35
BEAT_GAP_S = 0.45
SCENE_HEAD_S = 0.30              # picture before the first word (the water bear is already drifting)
SCENE_TAIL_S = 1.0               # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Inter'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
