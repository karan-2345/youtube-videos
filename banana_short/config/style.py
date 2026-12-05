"""
config/style.py -- the visual, voice and audio contract for the banana Short.

Look: a supermarket banana display in warm light where one banana copies itself into every slot; an old-photo grade
(sepia that keeps reds) for the Gros Michel past; a plantation of instanced banana plants under changing skies; a
table-top studio (the old hand, the knife, the cut face); a soil block cut open under one plant; a night-blue globe.
Inter ExtraBold type: a clone cyan for "same genes", a banana yellow for the bananas, ONE red for the fungus.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Banana"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#06090C",
    "banana":      "#FFD23A",    # the bananas, the exports
    "sun":         "#FFD9A8",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FF5636",    # the fungus red
    "cool":        "#7FE0FF",    # clone cyan: same genes
    "good":        "#52E39A",    # mint (unused)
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
SCENE_HEAD_S = 0.12              # picture before the first word (the banana is already moving)
SCENE_TAIL_S = 0.9               # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Inter'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
