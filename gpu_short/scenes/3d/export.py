"""
scenes/3d/export.py -- write renders/cache/scenes/<SceneId>.json for the three.js scenes (GPU Short).

Every event time is a phrase anchor on the measured narration (config/events.py), and the sound cues are built from
the same anchors, so each sound lands on the thing it belongs to (tools/sfx.py reads the cue rows).

    python scenes/3d/export.py S01_Jet
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from config import events, facts, style  # noqa: E402

OUT = ROOT / "renders" / "cache" / "scenes"
TIMINGS = ROOT / "renders" / "cache" / "timings.json"

# {scene: {key: (beat, phrase or None, offset[, 'end'])}}
ANCHORS = {
    "S00_Hook": {
        "inside": ("S00.01", "inside your", 0.0),
        "card": ("S00.01", "graphics card", 0.0),
        "every": ("S00.01", "every time", 0.0),
        "play": ("S00.01", "press play", 0.0),
        "vend": ("S00.01", None, 0.0, "end"),
    },
    "S01_Cores": {
        "inside": ("S01.01", "Inside", 0.0),
        "workers": ("S01.01", "tiny workers", 0.0),
        "wake": ("S01.01", "wake up", 0.0),
        "contrast": ("S01.01", "By contrast", 0.0),
        "cpu": ("S01.01", "the CPU", 0.0),
        "only": ("S01.01", "has only", 0.0),
        "geniuses": ("S01.01", "geniuses", 0.0),
        "one": ("S01.01", "one after another", 0.0),
        "meanwhile": ("S01.01", "Meanwhile", 0.0),
        "simple": ("S01.01", "simple math", 0.0),
        "same": ("S01.01", "the same time", 0.0),
        "vend": ("S01.01", None, 0.0, "end"),
    },
    "S02_Pixels": {
        "games": ("S02.01", "for games", 0.0),
        "frame": ("S02.01", "every frame", 0.0),
        "millions": ("S02.01", "millions of pixels", 0.0),
        "each": ("S02.01", "each worker", 0.0),
        "about": ("S02.01", "about", 0.0),
        "times": ("S02.01", "times a second", 0.0),
        "vend": ("S02.01", None, 0.0, "end"),
    },
    "S03_CUDA": {
        "year": ("S03.01", "in 2006", 0.0),
        "cuda": ("S03.01", "released CUDA", 0.0),
        "hand": ("S03.01", "could hand", 0.0),
        "any": ("S03.01", "any math", 0.0),
        "vend": ("S03.01", None, 0.0, "end"),
    },
    "S04_AI": {
        "ai": ("S04.01", "And AI", 0.0),
        "grids": ("S04.01", "multiplying huge", 0.0),
        "year": ("S04.01", "in 2012", 0.0),
        "two": ("S04.01", "gaming cards", 0.0),
        "crushed": ("S04.01", "crushed", 0.0),
        "now": ("S04.01", "Now the biggest", 0.0),
        "tens": ("S04.01", "tens of thousands", 0.0),
        "once": ("S04.01", "at once", 0.0),
        "vend": ("S04.01", None, 0.0, "end"),
    },
    "S05_Ask": {
        "which": ("S05.01", "which graphics card", 0.0),
        "tell": ("S05.01", "Tell me", 0.0),
        "comments": ("S05.01", "in the comments", 0.0),
        "send": ("S05.01", "send this", 0.0),
        "friend": ("S05.01", "the friend", 0.0),
        "gaming": ("S05.01", "just for gaming", 0.0),
        "vend": ("S05.01", None, 0.0, "end"),
    },
}


def _common(scene_id: str) -> dict:
    timings = json.loads(TIMINGS.read_text())
    tm = timings.get(scene_id) or {"duration": 4.6, "beats": {}, "captions": []}   # look tests have no narration
    return {"scene": scene_id, "fps": style.FPS, "palette": style.PALETTE, "caption_y": style.CAPTION_Y,
            "safe34": style.SAFE_34_Y, "timing": tm, "facts": dict(facts.F), "a": events.resolve(tm, ANCHORS.get(scene_id, {}))}


def export(scene_id: str) -> Path:
    data = _common(scene_id)
    # Sound cues are produced by the scene's own timeline (scenes/3d/<id>.js: cues(a, dur)) -- see tools/cues.mjs.
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f"{scene_id}.json"
    out.write_text(json.dumps(data, indent=1), encoding="utf-8")
    return out


if __name__ == "__main__":
    for sid in sys.argv[1:] or style.SCENE_ORDER:
        print(" ", export(sid).relative_to(ROOT))
