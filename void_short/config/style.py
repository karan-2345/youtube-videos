"""
config/style.py -- the visual, voice and audio contract for the hidden-void Short (muons and the Great Pyramid).

Look: the Great Pyramid at Giza at blue hour, cut open like a museum model (passages, the Grand Gallery, the Queen's and
King's chambers, and the unknown void above the Gallery); thin glowing muon tracks falling from a starry sky through the
stone; the Queen's Chamber lit by work lamps, with emulsion films on the floor; the north face with its chevron stones.
Muons are a cold cyan-white; the void and its excess of tracks are a warm amber gold. Inter ExtraBold type.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Void"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#04060B",
    "sky_top":     "#050B1C",
    "sky_mid":     "#142A57",
    "sky_low":     "#33427A",
    "dusk":        "#D06A3A",
    "city":        "#D9843F",
    "lime":        "#D3BE98",    # limestone, outer faces
    "lime_cut":    "#CDC3AF",    # the cut face (cooler, so the lit rooms stand out)
    "granite":     "#A98479",    # Aswan granite (King's Chamber)
    "granite_out": "#B89A86",
    "sand":        "#9C8164",
    "sand_dark":   "#6E5A45",
    "gold":        "#FFB547",    # the void, the excess of muons
    "muon":        "#BFEFFF",
    "skin":        "#C58C6A",
    "ink":         "#F5F1EA",    # primary text
    "ink_dim":     "#D6D0C6",    # labels
    "ink_faint":   "#8E8A84",
    "accent":      "#FFB547",    # amber: the void, what's hidden
    "cool":        "#7FE0FF",    # muon cyan
    "good":        "#52E39A",    # mint: confirmed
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
SCENE_HEAD_S = 0.30              # picture before the first word (the muons are already falling)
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
