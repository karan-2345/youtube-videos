"""
config/style.py -- the visual, voice and audio contract for the kinesin Short.

Look: the inside of a nerve fibre at the nanometre scale, cut open: deep navy haze with a teal glow, cyan microtubule
tracks built from tubulin, amber kinesins walking with iridescent lilac vesicles, a coral mitochondrion with glowing
cristae, a violet dynein with a grey bag of worn-out parts; a glass human with a glowing nervous system; the Earth at
night-blue with a gold trail. Inter ExtraBold type; ONE red accent for what goes wrong, amber for kinesin, cyan for the
tracks, violet for dynein.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Kinesin"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#03070C",
    "bg_top":      "#081A2A",
    "bg_low":      "#02060B",
    "haze":        "#0E3550",
    "bokeh":       "#7FD4FF",
    "tub_a":       "#2A7FA6",    # alpha tubulin
    "tub_b":       "#63C8DD",    # beta tubulin
    "kin":         "#FF9E3D",    # kinesin heads (amber)
    "kin2":        "#FFC27A",    # neck and stalk
    "klc":         "#C8E86A",    # light chains
    "faulty":      "#FF4A3A",
    "atp":         "#FFE98A",
    "membrane":    "#3E5F7A",
    "myelin":      "#E9D8C6",
    "nf":          "#7E6AB8",    # neurofilaments
    "prot1":       "#4F8FB8", "prot2": "#7AA7C8", "prot3": "#5C7FA0", "prot4": "#8FB8A8",
    "ves":         "#B9A3FF", "ves_rim": "#D9C8FF",
    "cargo1":      "#9BE86A", "cargo2": "#FFE070", "cargo3": "#5FE0C0",
    "auto":        "#7D7484", "auto_rim": "#B8A8C8",
    "mito":        "#FF6E55", "crista": "#FFA060",
    "dyn":         "#B07CFF", "dyn2": "#CDA8FF", "dyn3": "#8FA8E8",
    "glass":       "#9AD8FF",
    "nerve":       "#FFD36A",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FF4A3A",    # what goes wrong
    "amber":       "#FFB45A",    # kinesin
    "cool":        "#7FE0FF",    # tracks
    "violet":      "#C9A4FF",    # dynein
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
SCENE_HEAD_S = 0.30              # picture before the first word (the kinesin is already walking)
SCENE_TAIL_S = 0.85              # hold after the last word: the loop back to the first frame

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Inter'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
