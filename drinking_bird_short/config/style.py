"""
config/style.py -- the visual, voice and audio contract for the drinking bird Short.

Look: late sun on honed travertine, a muted teal limewash wall, an arched niche glowing amber; ruby liquid in clear glass, ivory and coral felt, brass.
Water is clear with a natural blue; the ruby is only ever the sealed liquid. Warmth is amber, cold a pale blue. Type is Gelasio Bold (free, Georgia's
proportions), warm white, with nothing behind it; a soft red glow runs through the spoken word.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "DrinkingBird"                    # one continuous 3D scene

PALETTE = {
    "bg":     "#10201F",
    "ink":    "#FFF6E8",    # warm white: titles and captions
    "amber":  "#FFC07A",    # the small word over a title
    "ruby":   "#C41222", "teal": "#3F7F7A", "ivory": "#EFE2CA", "coral": "#D9683A", "brass": "#C98F4E", "stone": "#DCCDB8",
}

FONT_SANS = "Gelasio"
FONT_CAPTIONS = "Gelasio"
FONT_FILES = {("Gelasio", 700): "Gelasio-Bold.ttf"}

SAFE_34_Y = (240, 1680)          # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)         # word captions band

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.14
COMMA_GAP_S = 0.16
BEAT_GAP_S = 0.26
SCENE_HEAD_S = 0.12              # picture before the first word (the bird is already falling)
SCENE_TAIL_S = 0.22              # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: '{fam}'; src: url('../../assets/fonts/{f}'); font-weight: {w}; font-style: normal; }}" for (fam, w), f in FONT_FILES.items()] + [":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
