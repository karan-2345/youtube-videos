"""
config/style.py -- the visual, voice and audio contract for the Tacoma Narrows Short ("it wasn't resonance").

Look: one series with the channel's long video on the same collapse ("The Bridge Collapse That Changed Engineering
Forever"), whose thumbnail is a sepia archive photo with yellow and red block titles. So the 1940 bridge is graded
like archive film (sepia, grain, a little flicker), titles are the thumbnail's yellow with a red strike for the
myth; the explainer shots (the swing, the wind across the deck) are in the channel's own navy, cyan and violet; the
1950 bridge is in full colour. Inter ExtraBold type.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Tacoma"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04060A",
    "ink":         "#F3ECE0",    # warm ivory: every title
    "ink_dim":     "#CFC6B6",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#D9BD86",    # muted brass, used sparingly: dates and the spoken word in captions
    "cool":        "#A8D4E6",    # pale sky blue: the wind
    "hot":         "#C8362B",    # a deep red: the myth struck out
    "good":        "#7CF29A",
    "purple":      "#9B6BFF",    # the channel's violet: swirls
    "sepia":       "#E9D9B8",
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
SCENE_HEAD_S = 0.30              # picture before the first word (the water bear is already drifting)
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
