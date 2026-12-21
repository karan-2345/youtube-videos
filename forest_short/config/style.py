"""
config/style.py -- the visual, voice and audio contract for the forest Short ("the forest's secret internet").

Look: a British Columbia Douglas-fir forest at golden morning, cut open so you see into the soil like a museum
cross-section: roots, stones and the fungal network glowing ice-cyan, with pulses of light for food (gold), warnings
(red) and traceable carbon (violet). Macro shots at the scale of a hair (translucent hyphae, a root tip in its white
fungal mantle); a field experiment with seedlings; a greenhouse bench of pots. Inter ExtraBold type, gold for numbers.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Forest"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04060A",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FFC35A",    # gold: sugar, food, the numbers that impress, the spoken word in captions
    "cool":        "#9FF3FF",    # ice cyan: the fungal network
    "hot":         "#FF4D3A",    # warnings
    "good":        "#7CF29A",    # defences switched on, nutrients
    "water":       "#5EC8FF",    # water
    "tag":         "#C77DFF",    # traceable carbon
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
SCENE_HEAD_S = 0.30              # picture before the first word (the boot is already coming down)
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
