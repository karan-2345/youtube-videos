"""
config/style.py -- the visual, voice and audio contract for the gecko Short ("how geckos walk upside down without glue").

Look: one continuous zoom. A warm, lamp-lit tropical room at night: a tokay gecko (blue-grey skin with orange spots,
big gold eyes) on the white ceiling beside a glowing lamp with moths; its toe pads with their ridges; a forest of
pearly hairs (setae) on a rough ceiling; a hair tip fanning into spatulae; molecules with breathing electron clouds;
the space-station gripper. Inter ExtraBold type, ONE warm accent (amber) for numbers that impress, a cyan for the
molecular world, a soft red for what is ruled out (glue, suction).
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Gecko"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#07080B",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#DCD5C8",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FFB347",    # amber: the numbers that impress, the spoken word in captions
    "cool":        "#7FE0FF",    # cyan: molecules, electrons, the force
    "hot":         "#FF5A4A",    # ruled out (glue, suction), the release angle
    "good":        "#7CF29A",    # it holds
    "gecko":       "#6F86A0",
    "spot":        "#F08A3C",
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
SCENE_HEAD_S = 0.20              # picture before the first word (the gecko is already running)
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
