"""
config/style.py -- the visual, voice and audio contract for the eye Short ("the 576 megapixel camera").

Look: a dark premium-product studio (deep navy, teal and amber rim lights) for an extreme macro of a living iris whose
pupil is a camera aperture; inside the eye a warm orange retina carpeted with glowing light sensors (rods teal, cones
red/green/blue like pixels) and the dark hole where the nerve leaves; a clean paper test card (teal grid, black cross,
vivid red dot); a golden-hour harbour seen "through the eye" (sharp spot, blur, saccades, stitching, depth); a robot's
event-camera view (only what changes sparkles); a glass head with the visual pathway glowing to the back of the brain.
Inter ExtraBold type; teal for pixels and sensors, red for the hole and the dot, gold for the brain.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Eye"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#05070C",
    "studio_top":  "#0B1626",
    "studio_low":  "#020308",
    "iris_out":    "#2F7F96",
    "iris_mid":    "#7FB9C4",
    "iris_in":     "#C27A28",
    "retina":      "#C8502A",
    "rod":         "#7FE6FF",
    "sun":         "#FFD9A8",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#FF3B4E",    # red: the hole, the dot, what the brain hides
    "cool":        "#46E6D6",    # teal: pixels, sensors, megapixels
    "gold":        "#FFC861",    # the brain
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
SCENE_HEAD_S = 0.12              # picture before the first word (the iris is already moving in frame 0)
SCENE_TAIL_S = 0.55              # hold after the last word, which runs on into the first: the loop

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Inter'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
