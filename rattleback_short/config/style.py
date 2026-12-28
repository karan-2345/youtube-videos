"""
config/style.py -- the visual, voice and audio contract for the rattleback Short.

Look: polished charcoal basalt with a copper inlay on warm limestone, one tall window as the only real light (its reflection travels over the stone and
shows every rock of it). Two other worlds inside the film: a museum's green baize with polished axes in jade, honey flint and jasper, and a
petrol-blue desk with a cream page. Copper is the base's twist and the spin, ivory is the weight and the rocking. Type is Barlow (Condensed for titles,
Semi Condensed for captions), warm white, nothing behind it.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Rattleback"                    # one continuous 3D scene

PALETTE = {
    "bg":      "#1B1A18",
    "ink":     "#FFF7EA",    # warm white: captions, titles, "weight", rocking
    "accent":  "#FF9C5B",    # copper in sunlight: the spoken word, the base's axis, spin
    "accent2": "#FFC79A",
    "pos":     "#FF9C5B", "neg": "#FFF7EA",
    "copper":  "#C78150", "charcoal": "#2A2A2B", "ivory": "#EDE4D3", "limestone": "#A8998A",
}

FONT_SANS = "Barlow Condensed"           # titles (OFL)
FONT_CAPTIONS = "Barlow Semi Condensed"
FONT_FILES = {("Barlow Condensed", 800): "BarlowCondensed_800ExtraBold.ttf", ("Barlow Semi Condensed", 800): "BarlowSemiCondensed_800ExtraBold.ttf", ("Barlow Semi Condensed", 600): "BarlowSemiCondensed_600SemiBold.ttf",
              ("Gelasio", 700): "Gelasio-Bold.ttf"}     # Gelasio: only the printed page of 1896 and the museum tags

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
SCENE_HEAD_S = 0.10              # picture before the first word (the stone is already spinning)
SCENE_TAIL_S = 0.06             # the last word runs straight into the first line: the film ends in the middle of its sentence

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 96}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: '{fam}'; src: url('../../assets/fonts/{f}'); font-weight: {w}; font-style: normal; }}" for (fam, w), f in FONT_FILES.items()] + [":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
