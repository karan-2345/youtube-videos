"""
config/style.py -- the visual, voice and audio contract of a Short (from kit/look, the house look: see "Colour" and "Type" in CLAUDE.md).

Look: the magnetic gears film. A plain neutral studio, real materials in their own quiet tones, matte to satin, and one or two signal colours
that each mean one thing. Neither black and white nor colourful. Type is Gelasio Bold (a Georgia-like serif, OFL), white with a dark edge, no box
behind any of it; the spoken word in the captions has a crimson edge.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Thermoacoustic"                      # one continuous 3D scene

PALETTE = {
    "bg":      "#0C0E10",            # near black: the edge round every letter
    "ink":     "#FFFFFF",            # every title and caption
    "spoken":  "#B8101F",            # the edge of the word being spoken
    # signal colours: use one, or two that are opposites (north / south, hot / cold, in / out), only on the parts that carry that meaning
    "accent":  "#8E0D18", "accent2": "#143A6E",
    # the stage and the materials: quiet, everything that is not a signal
    "wall": "#33383D", "floor": "#24282B", "steel": "#B4B9BD", "iron": "#2A2F33", "brass": "#B9A88A", "copper": "#B58A72", "oak": "#8A7459", "plaster": "#CFCBC3", "rubber": "#17191B",
}

FONT_SANS = FONT_CAPTIONS = "Gelasio"
FONT_FILES = {("Gelasio", 700): "Gelasio-Bold.ttf"}

SAFE_34_Y = (240, 1680)              # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)             # word captions band
CAPTION = {"font_px": 118, "max_words": 3, "max_chars": 17}      # one line (tools/captions.py)

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.14
COMMA_GAP_S = 0.16
BEAT_GAP_S = 0.26
SCENE_HEAD_S = 0.12                  # picture before the first word (something is already moving)
SCENE_TAIL_S = 0.22                  # hold after the last word: the loop back to the first frame

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: '{fam}'; src: url('../../assets/fonts/{f}'); font-weight: {w}; font-style: normal; }}" for (fam, w), f in FONT_FILES.items()] + [":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
