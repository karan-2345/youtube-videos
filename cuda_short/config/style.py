"""
config/style.py -- the visual, voice and audio contract for the GPU / CUDA Short.

Look: a dark product studio with a glossy floor and a giant LED wall playing a neon synthwave racing game; a triple-fan
graphics card in gunmetal and brushed silver with RGB light lines; inside the chip, a night city of 21,760 glowing
cores; floating code in JetBrains Mono; a 2012 bedroom at night; an endless data centre; the Earth at night from
space. Inter ExtraBold type. Colours: a CUDA lime green for the GPU and everything that works, an electric cyan for
data, a hot magenta for the CPU and for "no", gold for numbers.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Cuda"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#03050A",
    "ink":         "#F4F7FB",    # primary text
    "ink_dim":     "#C9D3E0",    # labels
    "ink_faint":   "#7D8899",
    "accent":      "#9BFF3C",    # CUDA lime: the spoken word in captions, the GPU, what works
    "cool":        "#38D6FF",    # data, threads
    "hot":         "#FF3D8B",    # the CPU, "no"
    "gold":        "#FFC94A",    # numbers, answers
    "good":        "#9BFF3C",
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
SENTENCE_GAP_S = 0.30
BEAT_GAP_S = 0.38
SCENE_HEAD_S = 0.30              # picture before the first word (the fans are already spinning)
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
