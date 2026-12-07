"""
config/style.py -- the visual and timing contract for every scene, in every tool (GPU Short).

Web / three.js scenes read the generated scenes/web/style.css and style.json (run `python build.py style`), so a
colour changed here changes everywhere.

Colour rule: ONE concept = ONE colour, in every scene. Never remap. Colour is never the only cue: everything
coloured is also labelled.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# --------------------------------------------------------------------------
# Video: vertical Short (YouTube Shorts + Instagram Reels)
# --------------------------------------------------------------------------
WIDTH, HEIGHT, FPS = 1080, 1920, 60

# --------------------------------------------------------------------------
# Palette: look "Cut-away" (2026-11-21). One object, one slice, one idea: the real thing first, then a clean block
# cut out of it, lit like a specimen on a dark warm backdrop. Cinnabar stays the one accent (captions' spoken word,
# the label that matters), as in the chess Short.
# --------------------------------------------------------------------------
PALETTE = {
    "bg":            "#0F0C0B",  # the dark backdrop, every scene (series constant)
    "bg_glow":       "#262321",  # the soft pool of light behind the subject
    "shroud":        "#262A31",  # the graphics card's shroud (gunmetal)
    "shroud_edge":   "#A7B0BA",  # brushed chamfers on the shroud
    "pcb":           "#0F3B2E",  # the circuit board
    "copper":        "#C9814A",  # heat pipes
    "fin":           "#B8C0C9",  # heatsink fins
    "gold":          "#E0B25C",  # contacts, pins
    "die":           "#1E2337",  # the silicon die
    "die_line":      "#5767A8",  # the die's wiring
    "core":          "#4FE3C6",  # a GPU core (mint): one concept, one colour
    "cpu_core":      "#F5A44A",  # a CPU core (amber)
    "thread":        "#8FD3FF",  # a thread (light blue)
    "matrix":        "#B48CFF",  # grids of numbers (violet)
    "tensor":        "#FFD166",  # tensor core (gold)
    "server":        "#1A1D22",  # server racks
    "ink_text":      "#F2EBDD",  # primary text (ivory)
    "ink_dim":       "#A99E8E",  # secondary text
    "accent":        "#E0502F",  # cinnabar: the one word / label that matters
}
REUSE_COLORS: list[str] = []

# --------------------------------------------------------------------------
# Typography: Inter ExtraBold for every label on screen, centred, short uppercase (user pick 2026-11-01, chess
# Short). Captions: Archivo Captions (static ExtraBold semi-condensed cut), the word being spoken in cinnabar.
# --------------------------------------------------------------------------
FONT_SANS = "Inter"
FONT_SERIF = "Inter"
FONT_MONO = "Inter"
FONT_CAPTIONS = "Archivo Captions"
FONT_FILES = {FONT_SANS: ["Inter-VariableFont_opsz,wght.ttf"]}

TYPE_PX = {"title": 120, "h1": 84, "h2": 56, "body": 44, "label": 46, "small": 30, "caption": 84,
           "credit": 36, "tag": 32, "number": 200}

# --------------------------------------------------------------------------
# Layout: Shorts / Reels overlays cover the top ~220 px, the bottom ~440 px and a ~150 px column of buttons on
# the right from about y = 1000. Everything that matters stays inside the middle 3:4 (y 240-1680), Instagram's
# grid crop (user, 2026-11-01).
# --------------------------------------------------------------------------
SAFE_MARGIN_PX = 64
SAFE_34_Y = (240, 1680)
SAFE_TOP_PX = 220
SAFE_BOTTOM_PX = 440
SAFE_RIGHT_PX = 150
CAPTION_Y = (1330, 1490)         # caption band: below the picture, above the bottom overlay
CAPTION_BAND_PX = 0
CAPTION_BOTTOM_PX = 0

# --------------------------------------------------------------------------
# Timing and pacing
# --------------------------------------------------------------------------
VOICE = "chatterbox:default"   # the user's pick (2026-12-06): Chatterbox's own male voice, expressive (tools/chatterbox_tts.py)
VOICE_EXAGGERATION = 0.5       # Chatterbox emotion: 0.5 neutral (v2: calmer; v1 used 0.7 and sounded harsh)
VOICE_CFG = 0.5                # pace guidance (v2 sample B)
VOICE_SOFTEN = ("deesser=i=0.6:m=0.5:f=0.45,equalizer=f=6500:t=q:w=1.3:g=-4,equalizer=f=3200:t=q:w=1.5:g=-1.5,"
                "equalizer=f=180:t=q:w=1.0:g=2.5,lowpass=f=11500,acompressor=threshold=-20dB:ratio=2:attack=8:release=120")
VOICE_SEEDS: dict[str, int] = {   # sentence -> seed, to swap a bad take for another (checked with speech recognition)
    "So in 2012, researchers trained a neural network on two gaming cards and crushed a famous image contest.": 11,   # 139 Hz, not 176
}
VOICE_LANG = "en-us"
VOICE_SPEED = 0.95
EST_WPM = 194
SENTENCE_GAP_S = 0.4
BEAT_GAP_S = 0.8
SCENE_HEAD_S = 0.3
SCENE_TAIL_S = 0.5
TRANSITION_S = 0.12             # v2: quick cuts on the camera moves (v1 used 0.5 s crossfades)

VISUAL_ONLY: dict[str, float] = {}
SCENE_ORDER = ["S00_Hook", "S01_Cores", "S02_Pixels", "S03_CUDA", "S04_AI", "S05_Ask"]

# --------------------------------------------------------------------------
# Captions
# --------------------------------------------------------------------------
CAPTION = {
    "max_chars_per_line": 42,
    "max_lines": 2,
    "min_duration_s": 1.0,
    "max_duration_s": 6.0,
    "font": FONT_SANS,
    "font_px": TYPE_PX["caption"],
    "box_color": "#0F0C0B",
    "box_alpha": 0.72,
}

# --------------------------------------------------------------------------
# Audio
# --------------------------------------------------------------------------
AUDIO = {
    "sample_rate": 48_000,
    "target_lufs": -14.0,
    "true_peak_db": -1.0,
}


def hex_to_rgb01(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def export_web(out_dir: Path = ROOT / "scenes" / "web") -> None:
    """Write style.css (custom properties) and style.json for the web scenes."""
    tokens = {
        "video": {"width": WIDTH, "height": HEIGHT, "fps": FPS},
        "palette": PALETTE,
        "fonts": {"sans": FONT_SANS},
        "type_px": TYPE_PX,
        "layout": {"safe_margin_px": SAFE_MARGIN_PX, "safe_34_y": SAFE_34_Y, "caption_y": CAPTION_Y},
    }
    (out_dir / "style.json").write_text(json.dumps(tokens, indent=2))
    css = []
    for fam, files in FONT_FILES.items():           # local font files, so captures never depend on the network
        for f in files:
            weight = "100 900" if "wght" in f else "400"
            css.append(f"@font-face {{ font-family: '{fam}'; src: url('../../assets/fonts/{f}'); "
                       f"font-weight: {weight}; font-style: normal; }}")
    css += [":root {"]
    css += [f"  --{k.replace('_', '-')}: {v};" for k, v in PALETTE.items()]
    css += [f"  --type-{k}: {v}px;" for k, v in TYPE_PX.items()]
    css += [f"  --safe: {SAFE_MARGIN_PX}px;", f"  --font-sans: '{FONT_SANS}', sans-serif;", "}"]
    (out_dir / "style.css").write_text("\n".join(css) + "\n")


if __name__ == "__main__":
    export_web()
    print("wrote scenes/web/style.css and style.json")
