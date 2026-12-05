"""
config/style.py -- the visual, voice and audio contract for the Lake Nyos Short.

Look: a crater lake in the Cameroon highlands on a moonlit night (21 August 1986): black glassy water, a big moon in
thin cloud, grassy crater walls, a spillway to the north and valleys with villages of mud-brick houses under thatch,
warm lantern windows. The CO2 is shown as a pale blue-white fog that hugs the ground and pours downhill. A cutaway of
the lake (warm top water, dark fizzy bottom water, magma glow far below), a modern degassing fountain by day, and Lake
Kivu at night with town lights. Inter ExtraBold type, ONE red accent for deaths and danger, a gas cyan for the CO2,
a warm amber for lanterns and people's lives.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Nyos"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04070C",
    "night_top":   "#050B18",
    "night_low":   "#12233F",
    "moon":        "#E8EEFF",
    "water":       "#060D16",
    "grass":       "#2E4A2A",
    "rock":        "#4A4239",
    "lamp":        "#FFB25C",
    "gas":         "#9FE6FF",
    "ink":         "#F4F6FA",    # primary text
    "ink_dim":     "#C9D2E0",    # labels
    "ink_faint":   "#7F8BA0",
    "accent":      "#FF3B30",    # red: deaths, danger
    "cool":        "#7FE0FF",    # gas cyan
    "good":        "#52E39A",    # mint: the pipes
    "warm":        "#FFB25C",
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
SCENE_HEAD_S = 0.20              # picture before the first word (the lake is already bubbling)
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
