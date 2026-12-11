"""
config/style.py -- the visual, voice and audio contract for the honeycomb Short ("Bees build better than engineers").

Look: a wild colony in a hollow tree cut open like an illustration (golden hour); honeycomb in warm wax with glowing
honey; a dark warm studio for the experiments; a blueprint (gold lines on deep blue); a heat camera (ironbow palette);
an airliner above the clouds; the James Webb Space Telescope's gold mirror. Inter ExtraBold type, gold for the
hexagon, cinnabar for what is wrong or wasted, mint for what works.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Bees"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#0A0705",
    "ink":         "#FBF4E6",    # primary text
    "ink_dim":     "#E3D6BE",    # labels
    "ink_faint":   "#9A8A72",
    "accent":      "#F0502E",    # cinnabar: wrong, wasted
    "gold":        "#FFC24A",    # the hexagon, honey
    "cool":        "#7FD0FF",    # blueprint blue
    "good":        "#5BE39A",    # mint: what works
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
