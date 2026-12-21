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
    ("exploded", "hook", "exploded"), ("siberia", "hook", "Siberia"), ("thousand", "hook", "thousand"),
    ("bombs", "hook", "bombs"), ("flattened", "hook", "flattened"), ("eighty", "hook", "eighty"), ("trees0", "hook", "trees"),
    ("but0", "hook", "but it never"), ("crater0", "hook", "crater"),
    ("man", "porch", "A man"), ("sixty", "porch", "sixty-five"), ("saw", "porch", "saw"), ("split1", "porch", "split"),
    ("heat", "porch", "heat"), ("shirt", "porch", "shirt"), ("fire", "porch", "fire"), ("until", "porch", "until"),
    ("blast1", "porch", "blast"), ("threw", "porch", "threw"), ("offporch", "porch", "his porch"),
    ("nights", "glow", "nights"), ("europe", "glow", "Europe"), ("glowed", "glow", "glowed"), ("people", "glow", "people"),
    ("london", "glow", "London"), ("read", "glow", "read"), ("newspaper", "glow", "newspaper"), ("midnight", "glow", "midnight"),
    ("noone", "kulik", "no scientist"), ("nineteen", "kulik", "nineteen"), ("leonid", "kulik", "Leonid"),
    ("finally", "kulik", "finally"), ("pointed", "kulik", "the trees all pointed"), ("spot", "kulik", "spot"),
    ("where", "kulik", "where"), ("nocrater", "kulik", "no crater"), ("dead", "kulik", "dead"), ("standing1", "kulik", "standing"),
    ("decades", "theories", "decades"), ("guessed", "theories", "guessed"), ("comet", "theories", "comet"),
    ("hole", "theories", "black hole"), ("alien", "theories", "alien"),
    ("models", "answer", "computer models"), ("stony", "answer", "stony"), ("sixtym", "answer", "sixty meters"),
    ("hit", "answer", "hit"), ("fast", "answer", "fast"), ("pushed", "answer", "pushed"), ("wall", "answer", "wall"),
    ("rock", "answer", "the rock"), ("burst", "answer", "burst"), ("eight", "answer", "eight"),
    ("came", "down", "came down"), ("above", "down", "above"), ("underneath", "down", "underneath"),
    ("stayed", "down", "stayed"), ("nothing", "down", "nothing"), ("ground", "down", "ground"), ("crater2", "down", "a crater"),
    ("rocks", "finale", "rocks"), ("outthere", "finale", "out there"), ("oneday", "finale", "so one day"),
    ("split2", "finale", "split again"), ("siberia2", "finale", "over Siberia"),
]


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
    cut = [["sky", 0.0], ["aerial", A["flattened"] - 0.12], ["center", A["but0"] - 0.14],
           ["post", A["porch"] - 0.3], ["north", A["saw"] - 0.15], ["heatc", A["heat"] - 0.18], ["thrown", A["until"] - 0.08],
           ["globe", A["glow"] - 0.28], ["london", A["people"] - 0.12],
           ["years", A["kulik"] - 0.26], ["expedition", A["leonid"] - 0.32], ["radial", A["pointed"] - 0.12],
           ["poles", A["where"] - 0.14],
           ["guess", A["theories"] - 0.26],
           ["entry", A["answer"] - 0.26], ["breakup", A["rock"] - 0.12],
           ["side", A["down"] - 0.26],
           ["space", A["finale"] - 0.26], ["return", A["split2"] - 0.35]]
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
