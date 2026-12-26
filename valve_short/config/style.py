"""
config/style.py -- the visual, voice and audio contract for the valve Short (Tesla's valve with no moving parts).

Look: a block of machined steel with a channel milled into it, deep blue water with white threads behind glass, black rails with
brass screws, a dim test hall in daylight. Crimson is the water that a loop has turned back, and everything that goes wrong. No
neon, no indigo, no cyan, no yellow. Type is Gelasio Bold (metric-compatible with Georgia Bold): white on crimson plaques.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Valve"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#0B1410",
    "ink":         "#FFFFFF",    # white: every title
    "ink_dim":     "#F6E6E3",    # labels
    "ink_faint":   "#C9A5A1",
    "accent":      "#D5121E",    # red: the spoken word, plates
    "plate":       "#A80D18",    # crimson: the plates behind small labels
    "deep":        "#3D0409",    # the darkest red: outlines and shadows of the type
}

FONT_SANS = "Gelasio"          # a bold Georgia-style serif (Gelasio is metric-compatible with Georgia, OFL)
FONT_CAPTIONS = "Gelasio"
FONT_FILES = {FONT_SANS: ["Gelasio-Bold.ttf"]}

SAFE_34_Y = (240, 1680)          # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)         # word captions band

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.14
COMMA_GAP_S = 0.16
BEAT_GAP_S = 0.30
SCENE_HEAD_S = 0.12              # picture before the first word (the water is already racing)
SCENE_TAIL_S = 0.22              # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Gelasio'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
