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

from config import style  # noqa: E402
from tools import captions  # noqa: E402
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
    ("tube0", "hook", "tube"), ("freezing", "hook", "freezing air"), ("without", "hook", "without"), ("nomoving", "hook", "single moving part,"), ("why0", "hook", "why aren't"), ("instead", "hook", "instead"), ("acs", "hook", "air conditioners?"),
    ("first", "source", "first problem"), ("otherend", "source", "other end"), ("hose", "source", "hose,"), ("leads", "source", "leads back"), ("compressor", "source", "compressor,"), ("moving", "source", "moving parts"), ("electricity", "source", "electricity"), ("hiding", "source", "hiding."),
    ("second", "jet", "second"), ("cold1", "jet", "cold isn't"), ("cooling1", "jet", "cooling,"), ("freezing2", "jet", "freezing jet"), ("thin", "jet", "thin"), ("theroom", "jet", "the room"), ("hardly", "jet", "hardly notices"), ("breeze", "jet", "breeze"), ("milder", "jet", "milder,"), ("ten", "jet", "ten times"),
    ("third", "moves", "third"), ("thebill", "moves", "bill,"), ("because3", "moves", "because"), ("make", "moves", "make cold,"), ("moves1", "moves", "moves heat."),
    ("liquid1", "cycle", "cold liquid"), ("soaks", "cycle", "soaks up"), ("heat1", "cycle", "heat until"), ("until", "cycle", "until"), ("boils", "cycle", "boils,"), ("then", "cycle", "then"), ("comp2", "cycle", "compressor"), ("pushes", "cycle", "pushes"), ("vapour", "cycle", "vapour"), ("outside", "cycle", "outside,"), ("gives", "cycle", "gives"), ("away", "cycle", "away"), ("turns", "cycle", "turns"), ("liquid2", "cycle", "liquid again."),
    ("three", "bill", "three times"), ("energy", "bill", "energy"), ("uses", "bill", "uses,"), ("same", "bill", "same cooling,"), ("need", "bill", "need"), ("much", "bill", "as much"), ("thirty", "bill", "thirty"),
    ("exist", "why", "exist"), ("factories", "why", "factories"), ("already", "why", "already"), ("pipes", "why", "pipes,"), ("chill", "why", "chill"), ("cutting", "why", "cutting tool,"), ("orcab", "why", "or a"), ("cabinet", "why", "cabinet"), ("hot", "why", "hot electronics,"), ("where", "why", "where it's"), ("nothing", "why", "nothing"), ("wear", "why", "wear out."),
    ("bad", "end", "bad"), ("good", "end", "good answer"), ("different", "end", "different problem,"), ("say", "end", "say"), ("asks", "end", "asks,"),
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
    """The film's shots, [name, start] (the scene and the sound both use them)."""
    a = A
    cut = [["duo", 0.0], ["inside", a["without"] - .07], ["instead", a["why0"] - .07],
           ["hose", a["source"] - .10], ["pistons", a["compressor_e"] + .55], ["power", a["electricity"] - .22],
           ["thin", a["jet"] - .12], ["room", a["freezing2"] - .10], ["breeze", a["breeze"] - 1.15],
           ["meter", a["moves"] - .12], ["moves", a["because3"] - .08],
           ["soak", a["cycle"] - .10], ["boil", a["until"] - .05], ["squeeze", a["then"] - .06], ["outside", a["outside"] - .10], ["liquid", a["turns"] - .17],
           ["three", a["bill"] - .08], ["same", a["same"] - .45], ["thirty", a["need"] - .12],
           ["why", a["why"] - .09], ["hall", a["factories"] - .36], ["mill", a["chill"] - .45], ["cabinet", a["orcab"] - .06], ["still", a["nothing"] - .22],
           ["last", a["end"] - .09]]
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
    data["caps"] = captions.groups(data["words"])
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
