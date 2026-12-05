"""
config/style.py -- the visual, voice and audio contract for the Pompeii plaster-casts Short.

Look (from the Blender look tests in Blender/pompeii_short/look): a crouching figure in grey volcanic ash, seen as a
hollow through "clear ash" (a cut-away, labelled), filled by warm plaster; a Pompeian red wall with flaking plaster;
inside the hollow, a cave shaped like a person lit from one hole above. Colours: ash grey (the eruption), plaster
cream (the cast), Pompeian red (the room, and the ONE accent for what is new or wrong), bone ivory, cool glass.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Pompeii"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#0E0D0C",    # dark ash studio
    "bg_top":      "#24221F",
    "bg_low":      "#060505",
    "ash":         "#3B3835",
    "ash_light":   "#8A8580",
    "plaster":     "#D9D1C3",
    "plaster_deep":"#A89D8A",
    "bone":        "#E8DDC4",
    "wall":        "#8E2A1F",    # Pompeian red fresco
    "glass":       "#D6E2EA",
    "gold":        "#E0B048",    # the bracelet
    "dna":         "#E8DDC4",
    "ink":         "#F4F1EC",
    "ink_dim":     "#C9C1B6",
    "ink_faint":   "#7D766E",
    "accent":      "#E0533A",    # Pompeian red, brightened for text
    "good":        "#E8C77A",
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
SCENE_HEAD_S = 0.30              # picture before the first word (plaster already rising)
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
