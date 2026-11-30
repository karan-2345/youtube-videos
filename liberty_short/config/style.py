"""
config/style.py -- the visual, voice and audio contract for the Statue of Liberty Short.

Look: New York harbour at golden hour; the statue in verdigris green with her skin cut away (a technical cut-away with
a glowing copper edge) on Eiffel's dark iron pylon and the armature that follows her robe; a warm workshop bench for the
macro shots (the skin beside two pennies, a sheet hammered on a wooden mould, a strap on a bar, salt and rust).
Inter ExtraBold type, ONE cinnabar accent for what goes wrong (rust, the sand plan), a patina green for the statue's
facts, a steel blue for the fix.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Liberty"                # one continuous 3D scene

PALETTE = {
    "bg":          "#06090C",
    "patina":      "#6FC2A4",
    "copper":      "#D9844A",
    "iron":        "#3B3A3F",
    "rust":        "#B4532A",
    "steel":       "#BFD4E6",
    "gold":        "#FFC54A",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#E5482C",    # cinnabar: rust, the plan that failed
    "cool":        "#9FE3CF",    # patina mint: the statue's facts
    "good":        "#8FD0FF",    # steel blue: the fix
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
SCENE_HEAD_S = 0.30              # picture before the first word (the ship is already sailing)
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
