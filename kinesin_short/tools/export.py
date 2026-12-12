"""
tools/export.py -- everything the 3D scene shows, as data: word and phrase times measured on the voice (see
tools/align.py), and the sound cue sheet. Writes renders/cache/scene.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from config import facts, style  # noqa: E402
from tools.tts import SAY  # noqa: E402

TIMINGS = ROOT / "renders" / "cache" / "timings.json"
OUT = ROOT / "renders" / "cache" / "scene.json"

_ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
         "seventeen eighteen nineteen").split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _words(n: int) -> str:
    if n < 20:
        return _ONES[n]
    if n < 100:
        return _TENS[n // 10] + ("" if n % 10 == 0 else "-" + _ONES[n % 10])
    if n < 1000:
        return _ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + _words(n % 100))
    return _words(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + _words(n % 1000))


def spoken(text: str) -> str:
    """The text as it is said (SAY replacements, other numbers in words)."""
    for k, v in SAY.items():
        text = text.replace(k, v)
    return re.sub(r"\d[\d,]*", lambda m: _words(int(m.group(0).replace(",", ""))), text)


def _norm(w: str) -> str:
    return re.sub(r"[^\w.']", "", w.lower()).strip(".")


def at(tm: dict, beat: str, phrase: str | None = None, end: bool = False, off: float = 0.0) -> float:
    """Time of a beat's start/end, or of `phrase` inside it (its first word's start, or its last word's end)."""
    b = tm["beats"][beat]
    if phrase is None:
        return round((b["end"] if end else b["start"]) + off, 3)
    want = [_norm(w) for w in phrase.split()]
    for s in b["sentences"]:
        ws = s["words"]
        for i in range(len(ws) - len(want) + 1):
            if [_norm(w[0]) for w in ws[i:i + len(want)]] == want:
                return round((ws[i + len(want) - 1][2] if end else ws[i][1]) + off, 3)
    raise KeyError(f"{phrase!r} not in {beat}")


ANCHORS = [
    ("right", "hook", "Right now"), ("inside", "hook", "inside"), ("body", "hook", "body"), ("tiny", "hook", "tiny proteins"),
    ("walking", "hook", "walking"), ("legs", "hook", "two legs"), ("tracks", "hook", "tracks"), ("hauling", "hook", "hauling"),
    ("parcels", "hook", "parcels"), ("bigger", "hook", "much bigger"), ("themselves", "hook", "themselves"),
    ("hundred", "hook", "a hundred"), ("second", "hook", "second"),
    ("called", "walk", "called kinesins"), ("kinesins", "walk", "kinesins"), ("really", "walk", "really do walk"),
    ("back", "walk", "back foot"), ("swings", "walk", "swings past"), ("front", "walk", "front one"),
    ("yours", "walk", "just like yours"), ("burns", "walk", "burns"), ("fuel", "walk", "fuel"), ("moves", "walk", "moves them"),
    ("brick", "walk", "one brick"), ("track", "walk", "the track"),
    ("bubbles", "cargo", "bubbles"), ("fresh", "cargo", "fresh proteins"), ("sometimes", "cargo", "sometimes"),
    ("mito", "cargo", "mitochondrion"), ("power", "cargo", "power plant"),
    ("nerves", "nerve", "nerves"), ("single", "nerve", "a single nerve cell"), ("spine", "nerve", "spine"),
    ("toes", "nerve", "toes"), ("farend", "nerve", "far end"), ("deliveries", "nerve", "deliveries"),
    ("trip", "scale", "that trip"), ("you_walk", "scale", "you walking"), ("twice", "scale", "twice"),
    ("earth", "scale", "Earth"), ("yet", "scale", "and yet"), ("fastest", "scale", "fastest parcels"), ("days", "scale", "few days"),
    ("meanwhile", "dynein", "Meanwhile"), ("bigger2", "dynein", "bigger motor"), ("dyn", "dynein", "dynein"),
    ("other", "dynein", "other way"), ("carrying", "dynein", "carrying"), ("worn", "dynein", "worn-out parts"),
    ("recycled", "dynein", "recycled"),
    ("faulty", "broken", "faulty"), ("gene", "broken", "kinesin gene"), ("longest", "broken", "longest nerves"),
    ("suffer", "broken", "suffer"), ("slowly", "broken", "slowly"), ("walking2", "broken", "walking harder"),
    ("harder", "broken", "harder and harder"),
    ("every", "end", "every step"), ("countless", "end", "countless"), ("tinier", "end", "tinier steps"),
    ("never", "end", "never see"),
]


def step_clock(A: dict, D: float) -> dict:
    """The hero kinesin's step clock (the scene's legs, the sound's footfalls, the music's beat all follow it).
    Base rate r0 everywhere except a burst on "a hundred steps a second"; the burst adds a whole number of steps, and
    the total over the film is a whole number, so the walk loops and stays on the beat."""
    t0 = A["hundred"] - 0.25
    keys_shape = [(0.0, 0.0), (0.5, 1.0), (1.3, 1.0), (2.0, 0.0)]      # burst envelope (s from t0, weight)
    area = 0.5 * 1.0 * 0.5 + 0.8 + 0.5 * 0.7                            # = 1.4 s at full weight
    extra, total = 17, 157
    r0 = (total - extra) / D
    rf = r0 + extra / area
    keys = [[0.0, r0]] + [[round(t0 + dt, 4), r0 + (rf - r0) * w] for dt, w in keys_shape] + [[D, r0]]
    return {"keys": keys, "r0": r0, "rfast": rf, "total": total, "beats": 140, "bpm": 140 / D * 60}



def anchors(tm: dict) -> dict:
    A = {k: at(tm, b, p) for k, b, p in ANCHORS}
    for k, b, p in ANCHORS:
        A[k + "_e"] = at(tm, b, p, end=True)
    for b in tm["beats"]:
        A[b] = at(tm, b)
        A[b + "_end"] = at(tm, b, end=True)
    A["duration"] = tm["duration"]
    return A


def shots(A: dict, D: float) -> dict:
    """The cut list (the scene and the sound both use it): [name, start]."""
    cut = [["hook", 0.0], ["walk", A["walk"] - 0.1], ["cargo", A["bubbles"] - 1.15], ["mito", A["sometimes"] - 0.25],
           ["pull", A["nerves"] - 1.45], ["body", A["single"] - 0.35], ["globe", A["trip"] - 1.45],
           ["traffic", A["meanwhile"] - 0.2], ["faulty", A["broken"] - 0.2], ["sick", A["longest"] - 0.4],
           ["dive", A["tinier"] - 0.45]]
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def cues(A: dict) -> list[list]:
    """[t, sound, dB, seed] for everything the scene does on its own clock (more in tools/sfx.py)."""
    return []


def export() -> dict:
    tm = json.loads(TIMINGS.read_text())
    A = anchors(tm)
    data = {
        "scene": style.SCENE, "fps": style.FPS, "frames": tm["frames"], "duration": tm["duration"],
        "palette": style.PALETTE, "anchors": A,
        "words": [w for b in tm["beats"].values() for s in b["sentences"] for w in s["words"]],
        "facts": {},
        "shots": shots(A, tm["duration"]),
        "step": step_clock(A, tm["duration"]),
    }
    data["cues"] = [[round(c[0], 4), c[1], round(c[2], 2), c[3]] for c in sorted(cues(A), key=lambda c: c[0])]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data))
    print(f"  scene.json: {len(A)} anchors, {len(data['cues'])} cues")
    return data


if __name__ == "__main__":
    d = export()
    for k, v in d["anchors"].items():
        if not k.endswith("_e"):
            print(f"    {k:14s} {v:7.2f}")
