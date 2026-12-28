"""
config/style.py -- the visual, voice and audio contract for the ink sticker Short (the battery-free e-paper sticker).

Look (v2): a world in colour round a black and white display. Forest-green desk in low sun, green circuit film and burnished copper under
amber light, black and white pigment in a petrol-blue oil with a warm rim, polymer chains in an apricot haze, a light switch on a sky-blue wall,
a cafe of oak, tiles and copper lamps. Vermilion is positive charge, sky blue is negative charge, amber is energy. No neon, no indigo, no
cyan. Type is Barlow (Condensed for titles, Semi Condensed for captions), warm ivory, with nothing behind it.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "HarmonicDrive"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#0C1A18",
    "ink":         "#FFF6E8",    # warm ivory: titles and captions
    "accent":      "#FF8A4C",    # the spoken word: vermilion, light enough to read on green, petrol and graphite
    "accent2":     "#BFE0F2",    # the spoken word where the picture itself is orange: a pale sky blue
    "pos":         "#FF6A3D",    # positive charge
    "neg":         "#8CC4E8",    # negative charge
    "forest":      "#193D38", "ivory": "#EDE7DA", "copper": "#C78150", "graphite": "#202727", "vermilion": "#D65332", "sky": "#7399B5", "cream": "#F5EBDD",
}

FONT_SANS = "Barlow Condensed"           # titles (OFL)
FONT_CAPTIONS = "Barlow Semi Condensed"
FONT_FILES = {("Barlow Condensed", 800): "BarlowCondensed_800ExtraBold.ttf", ("Barlow Condensed", 600): "BarlowCondensed_600SemiBold.ttf",
              ("Barlow Semi Condensed", 800): "BarlowSemiCondensed_800ExtraBold.ttf", ("Barlow Semi Condensed", 600): "BarlowSemiCondensed_600SemiBold.ttf",
              ("Gelasio", 700): "Gelasio-Bold.ttf"}     # Gelasio: only the e-paper labels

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
SCENE_HEAD_S = 0.12              # picture before the first word (the phone is already on its way)
SCENE_TAIL_S = 0.22              # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: '{fam}'; src: url('../../assets/fonts/{f}'); font-weight: {w}; font-style: normal; }}" for (fam, w), f in FONT_FILES.items()] + [":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
