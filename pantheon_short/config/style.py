"""
config/style.py -- the visual, voice and audio contract for the Pantheon Short.

Look: Rome in the late-afternoon sun, the Pantheon with a quarter of its rotunda cut away so the section shows the
concrete graded from heavy stone at the base to pumice at the crown (layer colours exaggerated and labelled); the
coffered dome and the sunbeam through the oculus inside, then a shower falling through it; a dark studio table for the
tank and the rusting beam. Inter ExtraBold type, ONE cinnabar accent for what fails (rust, the weakest point, +80 %),
a sky cyan for measurements, a mint green for what works (pumice floats, less weight, Roman concrete).
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Pantheon"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#06090C",
    "sky_top":     "#2F66AE",
    "sky_low":     "#EFD9B4",
    "sun":         "#FFE0B0",
    "travertine":  "#E6DCC8",
    "brick":       "#C27B55",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#E5482C",    # cinnabar: rust, the weakest point, +80 %
    "cool":        "#7FE0FF",    # sky cyan: measurements
    "good":        "#52E39A",    # mint: what works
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
