"""
config/style.py -- the visual, voice and audio contract for the light-sail Short.

Look: deep space with a real-looking Milky Way and star colours; a 4-metre light sail of iridescent film riding a
violet-blue laser column from Earth; the laser array on a high desert plateau at night; Earth from orbit with city
lights; a night railway for the train picture. Light is drawn in visible colours (the real laser is infrared):
violet-blue at the source, shifting through green and amber to deep red as it is stretched. Inter ExtraBold type,
a cyan for the push, a red for the pull, white for the net.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Sail"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#03050A",
    "space":       "#05070F",
    "laser":       "#7C8CFF",    # the beam as Earth sends it (drawn violet-blue)
    "ink":         "#F5F7FB",    # primary text
    "ink_dim":     "#C9D2E0",    # labels
    "ink_faint":   "#7E8AA0",
    "accent":      "#FF4B3A",    # the pull (drag)
    "cool":        "#5CE1FF",    # the push
    "good":        "#7CF2B0",    # net / what works
    "gold":        "#FFC861",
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
SCENE_HEAD_S = 0.30              # picture before the first word (the sail is already flying)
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
