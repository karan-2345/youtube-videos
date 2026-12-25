"""
config/style.py -- the visual, voice and audio contract for the Light Bulb Short (the Phoebus cartel).

Look: film noir in black, crimson and white, where light bulbs are the only lamps. Nickel instead of brass, tungsten light that runs from
ember red to white; no indigo, no cyan, no yellow, hardly any brown. Type is Gelasio Bold (metric-compatible with Georgia Bold): white on
black and crimson. The spoken word turns red.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Bulb"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#080203",
    "ink":         "#FFFFFF",    # white: every title
    "ink_dim":     "#F3E7E3",    # labels
    "ink_faint":   "#C9A5A1",
    "accent":      "#E01522",    # red: the spoken word, stamps, lines
    "plate":       "#A80D18",    # crimson: the plates behind titles
    "deep":        "#2A0306",    # the darkest red: outlines and shadows of the type
}

FONT_SANS = "Gelasio"          # a bold Georgia-style serif (Gelasio is metric-compatible with Georgia, OFL)
FONT_CAPTIONS = "Gelasio"
FONT_FILES = {FONT_SANS: ["Gelasio-Bold.ttf"]}

SAFE_34_Y = (240, 1680)          # Instagram grid crop: every number and caption stays inside
CAPTION_Y = (1330, 1470)         # word captions band

# ---------------------------------------------------------------- voice (Kokoro, user's pick: af_heart)
VOICE = "af_heart"
COMMA_GAP_S = 0.24                # the longest silence at a comma before the direction adds its own pause
VOICE_LANG = "en-us"
VOICE_SPEED = 1.0
MODELS = Path(os.environ.get("KOKORO_MODELS", "/home/user/models"))
SENTENCE_GAP_S = 0.22
BEAT_GAP_S = 0.38
SCENE_HEAD_S = 0.12              # picture before the first word
SCENE_TAIL_S = 0.22              # after the last word: the sentence runs on into the first line

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 126}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Gelasio'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
