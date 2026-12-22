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
    ("sunk", "hook", "sunk"), ("into", "hook", "into"), ("almost", "hook", "almost"), ("because1", "hook", "because"),
    ("wetsand", "hook", "wet river sand,"), ("whatsaved", "hook", "what saved"), ("hidden", "hook", "hidden underneath."),
    ("mumtaz", "river", "Mumtaz died,"), ("emperor", "river", "emperor Shah"), ("chose", "river", "chose this"),
    ("hertomb", "river", "her tomb,"), ("eventhough", "river", "even though"), ("cantcarry", "river", "can't carry"), ("heavy", "river", "heavy."),
    ("before", "wells", "before any"), ("sank", "wells", "sank deep"), ("lined", "wells", "lined them"), ("timber", "wells", "timber,"),
    ("packed", "wells", "packed them"), ("rubble", "wells", "rubble,"), ("iron", "wells", "iron and"), ("mortar", "wells", "mortar,"),
    ("untilfull", "wells", "until the"), ("full", "wells", "full of"), ("stonelegs", "wells", "stone legs."),
    ("raised", "brick", "raised a"), ("brickw", "brick", "brick,"), ("whitemarble", "brick", "white marble"), ("skinw", "brick", "skin,"),
    ("hauled", "brick", "hauled from"), ("km", "brick", "400 kilometers"), ("away", "brick", "away and"), ("locked", "brick", "locked on"), ("ironclamps", "brick", "iron clamps."),
    ("says", "legend", "says the"), ("scaffold", "legend", "scaffold was"), ("bricktoo", "legend", "brick too,"), ("years", "legend", "years to"),
    ("untilemp", "legend", "until the"), ("letpeople", "legend", "let people"), ("anybrick", "legend", "any brick"), ("andit", "legend", "and it"), ("gone", "legend", "gone overnight."),
    ("domew", "dome", "dome is"), ("twodomes", "dome", "two domes,"), ("lowone", "dome", "low one"), ("inside", "dome", "inside and"),
    ("giant", "dome", "giant one"), ("skyline", "dome", "skyline,"), ("huge", "dome", "huge empty"), ("empty", "dome", "empty space"), ("between", "dome", "between."),
    ("fourtowers", "towers", "four towers"), ("leanw", "towers", "lean slightly"), ("outwards", "towers", "outwards,"), ("probably", "towers", "probably so"),
    ("ifone", "towers", "if one"), ("fell", "towers", "fell,"), ("miss", "towers", "miss her"),
    ("centuries", "end", "centuries later,"), ("rests", "end", "rests on"), ("legs2", "end", "legs that"), ("see", "end", "see,"),
    ("verysand", "end", "very sand"), ("swallowed", "end", "swallowed it"),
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
    """Named stretches of the one continuous camera move (the scene and the sound both use them): [name, start]."""
    cut = [["hook", 0.0], ["bank", A["river"] - 0.2], ["sand", A["eventhough"] - 0.12], ["wells", A["wells"] - 0.15],
           ["brick", A["brick"] - 0.15], ["haul", A["hauled"] - 0.1], ["clamp", A["locked"] - 0.3], ["scaf", A["legend"] - 0.15],
           ["night", A["untilemp"] - 0.12], ["dawn", A["andit"] - 0.02], ["dome", A["dome"] - 0.12],
           ["towers", A["towers"] - 0.15], ["end", A["end"] - 0.15]]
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
