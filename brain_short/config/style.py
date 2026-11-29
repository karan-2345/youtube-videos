"""
config/style.py -- the visual, voice and audio contract for the "your brain runs on lightbulb power" Short.

Look: a blue-black studio with one warm light in it, an old bulb whose filament is a glowing brain; inside, a
forest of cyan neurons with white pulses. Warm tungsten amber = watts and energy; cool cyan = the brain's signals.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Brain"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04060B",    # the studio: blue-black
    "bg_top":      "#0B1322",
    "bg_low":      "#020306",
    "tungsten":    "#FFA040",    # the bulb, power, the brain as a filament
    "tungsten_hot": "#FFD9A0",
    "neuron":      "#3FB8FF",    # neurons, the neural glow
    "neuron_deep": "#6A4DFF",    # dendrites, violet depth
    "spark":       "#E8FBFF",    # a firing pulse
    "sodium":      "#FFC23D",    # sodium ions (salt)
    "potassium":   "#B07CFF",    # potassium ions
    "pump":        "#36D6B5",    # the sodium pump protein
    "lipid":       "#7FA7C9",
    "glass":       "#CFE4FF",    # the glass figure, the bulb glass
    "rack":        "#1A2230",
    "led":         "#4FC3FF",
    "ink":         "#F4F7FA",    # primary text
    "ink_dim":     "#B8C5D3",    # labels
    "ink_faint":   "#6E7D8E",
    "accent":      "#FFB547",    # warm accent: watts, energy
    "cool":        "#6FD3FF",    # cool accent: neurons, numbers about the brain
    "good":        "#52E39A",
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
SCENE_HEAD_S = 0.30              # picture before the first word (the bulb is already swinging)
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
