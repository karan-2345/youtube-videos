"""
config/style.py -- the visual, voice and audio contract for the termite Short.

Look: golden-hour savanna round a 6 m cathedral termite mound (laterite red, mud pellets down to the millimetre); a
macro building site of wet mud pellets; the mound cut open, breathing by day and by night (warm amber air, cool blue
night, violet stale air); a fungus garden under the mound; Harare at dusk with an office block cooled by night air;
Namaqualand's old mounds from the air in spring flower; the Ice Age north with mammoths. Inter ExtraBold type, ONE
cinnabar accent (strikes: no plan, no boss, no air conditioning), amber for warm air, sky blue for cool air.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WIDTH, HEIGHT, FPS = 1080, 1920, 60
SCENE = "Termite"                    # one continuous 3D scene

PALETTE = {
    "bg":          "#06090C",
    "soil":        "#A4532A",    # laterite
    "soil_lit":    "#C98049",
    "sun":         "#FFD9A8",
    "amber":       "#FFB45A",    # warm air, the cover's second line
    "night":       "#0C1830",
    "ink":         "#F7F3EC",    # primary text
    "ink_dim":     "#D9D2C4",    # labels
    "ink_faint":   "#8E8578",
    "accent":      "#E5482C",    # cinnabar: the strikes
    "cool":        "#7FE0FF",    # cool night air
    "good":        "#52E39A",    # mint: what works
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
SCENE_HEAD_S = 0.30              # picture before the first word (the worker is already at work)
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
