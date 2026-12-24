"""
config/style.py -- the visual, voice and audio contract for the Jellyfish Short (Turritopsis dohrnii).

Look: white and brown. A glass-clear jellyfish with a brown-red stomach against a dark, warm-lit sea, brown rock and
sand, and an amber room for the hand, the butterfly, the cells and the lab; no neon, no indigo, no cyan, no yellow.
Type is Gelasio Bold (metric-compatible with Georgia Bold) in warm white, with a caramel brown for the spoken word and
dark-brown plates for the small labels.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Jellyfish"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#0B0806",
    "ink":         "#F8F3EA",    # warm white: every title
    "ink_dim":     "#D9CDBD",    # labels
    "ink_faint":   "#9A8A78",
    "accent":      "#CB9468",    # caramel brown: the spoken word in captions, dates
    "plate":       "#3A2314",    # dark brown: the plates behind small labels
    "hot":         "#A8462A",    # rust, for loss (unused in type)
}

FONT_SANS = "Gelasio"          # a bold Georgia-style serif (Gelasio is metric-compatible with Georgia, OFL)
FONT_CAPTIONS = "Gelasio"
FONT_FILES = {FONT_SANS: ["Gelasio-Bold.ttf"]}

SAFE_34_Y = (240, 1680)          # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)         # word captions band

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.35
BEAT_GAP_S = 0.38
SCENE_HEAD_S = 0.30              # picture before the first word (the camera is already flying in)
SCENE_TAIL_S = 1.0               # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Gelasio'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
