"""Kailasa. Warm white Gelasio over weathered basalt."""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 30
SCENE = "Kailasa"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#1C1A18",
    "ink":         "#FAF8F2",    # warm ivory: every title
    "ink_dim":     "#E8E2D6",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#AD6548",    # terracotta
    "hot":         "#77736A",    # basalt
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
SCENE_HEAD_S = 0.07
SCENE_TAIL_S = 0.62

CAPTION = {"max_chars_per_line": 42, "max_lines": 2, "font_px": 84}

AUDIO = {"sample_rate": 48_000, "target_lufs": -14.0, "true_peak_db": -1.0}


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    css = [f"@font-face {{ font-family: 'Gelasio'; src: url('../../assets/fonts/{FONT_FILES[FONT_SANS][0]}'); "
           f"font-weight: 100 900; font-style: normal; }}", ":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += ["}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")
    (out_dir / "style.json").write_text(json.dumps({"palette": PALETTE}, indent=1))
