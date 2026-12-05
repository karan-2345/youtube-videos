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
    ("y1919", "hook", "1919"), ("giant", "hook", "giant tank"), ("burstw", "hook", "burst"), ("boston", "hook", "Boston"),
    ("wave1", "hook", "wave of"), ("sticky", "hook", "sticky"), ("taller", "hook", "taller"), ("house1", "hook", "house"),
    ("rolled", "hook", "rolled"), ("streets", "hook", "streets"), ("faster", "hook", "faster"), ("person", "hook", "person"),
    ("run", "hook", "run"), ("so1", "hook", "so people"), ("caught", "hook", "caught"), ("escape", "hook", "escape"),
    ("tall", "tank", "tall as"), ("storey", "tank", "five-storey"), ("building", "tank", "building"), ("held", "tank", "held"),
    ("million", "tank", "two million"), ("gallons", "tank", "gallons"), ("molasses1", "tank", "molasses"),
    ("thick1", "tank", "thick syrup"), ("alcohol", "tank", "alcohol"),
    ("leaked", "leak", "leaked"), ("firstday", "leak", "first day"), ("fixing", "leak", "fixing"), ("company1", "leak", "the company"),
    ("painted", "leak", "painted"), ("brown2", "leak", "brown"), ("nobody", "leak", "nobody"), ("running", "leak", "running"),
    ("sides", "leak", "sides"),
    ("january", "burst", "January"), ("afternoon", "burst", "afternoon"), ("rivets", "burst", "rivets"), ("shot", "burst", "shot out"),
    ("mgun", "burst", "machine-gun"), ("fire1", "burst", "fire and"), ("wave2", "burst", "the wave"), ("smashed", "burst", "smashed"),
    ("houses", "burst", "houses"), ("bent", "burst", "bent"), ("elevated", "burst", "elevated"), ("railway", "burst", "railway"),
    ("knocked", "burst", "knocked"), ("station", "burst", "fire station"), ("foundations", "burst", "foundations"),
    ("thick2", "trap", "so thick"), ("harder", "trap", "harder"), ("fought", "trap", "fought"), ("deeper", "trap", "deeper"),
    ("sank", "trap", "sank"), ("night", "trap", "night fell"), ("glue", "trap", "glue"), ("rescuers", "trap", "rescuers"),
    ("reach", "trap", "reach"), ("twentyone", "trap", "twenty-one"), ("died", "trap", "died"),
    ("court", "law", "court"), ("guilty", "law", "guilty"), ("engineers", "law", "engineers"), ("sign", "law", "sign"),
    ("plans", "law", "plans"), ("before", "law", "before"), ("big", "law", "big"), ("built", "law", "built"),
    ("decades", "end", "decades"), ("street3", "end", "street"), ("smelled", "end", "smelled"), ("sweet", "end", "sweet"),
    ("summer", "end", "hot summer"), ("asif", "end", "as if"), ("wave3", "end", "wave had"), ("goneby", "end", "gone by"),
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
    cut = [["hookA", 0.0], ["hookB", A["and1"] if "and1" in A else A["wave1"] - 0.42], ["hookC", A["rolled"] - 0.02],
           ["hookD", A["so1"] - 0.1],
           ["tankUp", A["tank"] - 0.1], ["tankFill", A["held"] - 0.35], ["pour", A["thick1"] - 0.15],
           ["seam", A["leak"] - 0.1], ["paint", A["company1"] - 0.1], ["hide", A["nobody"] - 0.2],
           ["street", A["burst"] - 0.1], ["rivets", A["rivets"] - 0.3], ["smash", A["wave2"] - 0.45], ["el", A["bent"] - 0.08],
           ["fire", A["knocked"] - 0.25],
           ["stuck", A["trap"] - 0.1], ["dusk", A["night"] - 0.3], ["toll", A["twentyone"] - 0.25],
           ["court", A["law"] - 0.1], ["sign", A["engineers"] - 0.25],
           ["summer", A["end"] - 0.1], ["ret", A["asif"] - 0.12]]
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
