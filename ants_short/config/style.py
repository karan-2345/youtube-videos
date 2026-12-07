"""
config/style.py -- the visual, voice and audio contract for the ant city Short.

Look: a red-earth clearing in Brazil at golden hour with a cement-cast nest dug out of it (the cast is pale grey, the
soil a warm terracotta); macro shots on the leafcutters' trail in low sun; warm-lit chambers inside the nest with a
cream fungus garden, the queen, and a dark rubbish dump; an evening plain 66 million years ago. Inter ExtraBold type,
an amber accent (highways, the human bar, the spoken word in the captions), leaf green for the gardens, a cool cyan for
fresh air and a dull orange for rubbish and stale air.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Ants"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#06090C",
    "earth":       "#8A4628",    # the red soil
    "cement":      "#C9C6BE",    # the cast
    "fungus":      "#F4EEDC",    # the garden
    "leaf":        "#3F7A24",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FFB04A",    # amber: highways, the human bar, the spoken word in the captions
    "cool":        "#7FE0FF",    # fresh air
    "good":        "#9CFFB8",    # leaf green: gardens, the ants' bar
    "waste":       "#FFC08F",    # rubbish (a light peach: it has to read on the orange soil)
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
SCENE_HEAD_S = 0.30              # picture before the first word (the cement is already pouring)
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
