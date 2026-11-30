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
    ("hidden", "hook", "hidden"), ("irontower", "hook", "iron tower"), ("designed", "hook", "designed"),
    ("gustave", "hook", "Gustave"), ("because0", "hook", "because"), ("copper0", "hook", "copper skin"),
    ("thinner", "hook", "thinner"), ("two", "hook", "two pennies"), ("pennies", "hook", "pennies"),
    ("could", "hook", "could never"), ("stand", "hook", "stand up"), ("ownw", "hook", "own"),
    ("ft151", "shell", "151"), ("tall", "shell", "tall"), ("but0", "shell", "but"), ("hollow", "shell", "hollow"), ("shellw", "shell", "shell"),
    ("more300", "shell", "more than"), ("n300", "shell", "300"), ("sheets", "shell", "sheets"),
    ("hammered", "shell", "hammered"), ("byhand", "shell", "by hand"),
    ("plan1", "sand", "first plan"), ("fill", "sand", "fill"), ("sandw", "sand", "sand"), ("until", "sand", "until"),
    ("engineer", "sand", "engineer"), ("died", "sand", "died"), ("y1879", "sand", "1879"), ("job", "sand", "the job"),
    ("toeiffel", "sand", "Eiffel"), ("years", "sand", "years"), ("famous", "sand", "famous"), ("towerw", "sand", "tower"),
    ("gave", "bones", "gave"), ("skeleton", "bones", "skeleton"), ("ironmid", "bones", "an iron"), ("middle", "bones", "middle"),
    ("thin", "bones", "thin"), ("bars0", "bones", "bars"), ("follow", "bones", "follow"), ("fold", "bones", "fold"), ("robe", "bones", "robe"),
    ("skin2", "straps", "skin"), ("bolted", "straps", "bolted"), ("tight", "straps", "tight"), ("because2", "straps", "because"),
    ("hangs", "straps", "hangs"), ("n1500", "straps", "1,500"), ("strapsw", "straps", "straps"), ("so2", "straps", "so in"),
    ("strong", "straps", "strong"), ("wind", "straps", "wind"), ("sway", "straps", "sway"), ("three", "straps", "three"),
    ("torch", "straps", "torch"), ("six", "straps", "six"),
    ("iron3", "rust", "iron touching"), ("touching", "rust", "touching"), ("salty", "rust", "salty"), ("slowly", "rust", "slowly"),
    ("eats", "rust", "eats"), ("away", "rust", "away"), ("after", "rust", "after"), ("hundred", "rust", "hundred"),
    ("rusted", "rust", "rusted"), ("third", "rust", "third"), ("thickness", "rust", "thickness"),
    ("y1980", "fix", "1980s"), ("workers", "fix", "workers"), ("replaced", "fix", "replaced"), ("onebyone", "fix", "one by one"),
    ("stainless", "fix", "stainless"), ("steel", "fix", "steel"),
    ("eiffels", "close", "Eiffel's"), ("still", "close", "still stands"), ("today", "close", "today"), ("next", "close", "so next"),
    ("see", "close", "see her"), ("remember", "close", "remember"), ("hiddenE", "close", "hidden"), ("inside", "close", "inside"),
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
    cut = [["hook", 0.0], ["pennies", A["because0"] - 0.15], ["slump", A["could"] - 0.2], ["height", A["shell"] - 0.15],
           ["sheets", A["but0"] - 0.1], ["hammer", A["hammered"] - 0.25], ["sand", A["sand"] - 0.2],
           ["eiffel", A["job"] - 0.3], ["bones", A["bones"] - 0.15], ["strap", A["straps"] - 0.15],
           ["dots", A["n1500"] - 0.3], ["sway", A["so2"] - 0.2], ["rust", A["rust"] - 0.15], ["fix", A["fix"] - 0.15],
           ["close", A["close"] - 0.1]]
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
