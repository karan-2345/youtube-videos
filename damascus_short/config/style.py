"""
config/style.py -- the visual, voice and audio contract for the Damascus steel Short ("the lost recipe").

Look: candle-and-forge chiaroscuro. A black smoky studio where a Persian shamshir with a watered wootz blade floats
under softbox light (the legend, the finale); a South Indian crucible furnace at night; a Persian smithy with an
anvil, sparks and an acid wash that blooms the pattern; a microscope world of bright carbide crystals in dark steel;
Faraday's candlelit desk; a modern lab; the Indian ore with glowing vanadium specks. Inter ExtraBold type, ONE warm
accent (ember gold) for numbers and names, a crimson for the legend, an ice blue for vanadium.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Damascus"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#030305",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FFB547",    # ember gold: numbers, names, the spoken word in captions
    "cool":        "#86CFFF",    # vanadium blue
    "hot":         "#FF6A2E",    # forge heat
    "crimson":     "#FF3B4E",    # the legend (the silk)
    "good":        "#7CF29A",
    "steel":       "#C9CDD4",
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
SCENE_HEAD_S = 0.30              # picture before the first word (the scarf is already falling)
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
