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
    ("found", "hook", "found"), ("yrs", "hook", "2,000-year-old"), ("computer", "hook", "computer"),
    ("bottom", "hook", "bottom"), ("seaw", "hook", "sea"), ("and1", "hook", "and it was"), ("far", "hook", "far ahead"),
    ("timew", "hook", "time"), ("nothing", "hook", "nothing"), ("built", "hook", "built"), ("thousand", "hook", "thousand"),
    ("came", "find", "came up"), ("y1901", "find", "1901"), ("shipwreck", "find", "shipwreck"), ("greek", "find", "Greek"),
    ("antik", "find", "Antikythera"), ("but1", "find", "but it looked"), ("green", "find", "green"), ("rock", "find", "rock"),
    ("nobody", "find", "nobody"), ("twice", "find", "twice"),
    ("lump", "crack", "lump"), ("cracked", "crack", "cracked"), ("museum", "crack", "museum"), ("until", "crack", "until"),
    ("spotted", "crack", "spotted"), ("tiny", "crack", "tiny"), ("gear", "crack", "gear"),
    ("xrays", "xray", "X-rays"), ("thirty", "xray", "thirty"), ("gears1", "xray", "gears"), ("teeth", "xray", "teeth"),
    ("grain", "xray", "grain"), ("rice", "xray", "rice"), ("allw", "xray", "all cut"), ("hand", "xray", "hand"),
    ("shoebox", "sky", "shoebox-sized"), ("machine", "sky", "machine"), ("model", "sky", "model"), ("skyw", "sky", "sky"),
    ("turning", "sky", "turning"), ("handle", "sky", "handle"), ("moved", "sky", "moved"), ("sunw", "sky", "Sun"),
    ("moonw", "sky", "Moon"), ("dials", "sky", "dials"), ("warned", "sky", "warned"), ("eclipses", "sky", "eclipses"),
    ("ahead", "sky", "ahead"),
    ("copied", "moon", "copied"), ("realmoon", "moon", "real Moon"), ("speeds", "moon", "speeds"), ("slows", "moon", "slows"),
    ("pin", "moon", "pin"), ("sliding", "moon", "sliding"), ("slot", "moon", "slot"),
    ("little", "games", "little"), ("backw", "games", "back"), ("kept", "games", "kept"), ("four", "games", "four"),
    ("between", "games", "between"), ("olympic", "games", "Olympic"),
    ("knowhow", "lost", "know-how"), ("vanished", "lost", "vanished"), ("gears2", "lost", "gears this"), ("clever", "lost", "clever"),
    ("astro", "lost", "astronomical"), ("medieval", "lost", "medieval"), ("europe", "lost", "Europe"),
    ("fourteen", "lost", "fourteen"), ("later", "lost", "later"),
    ("twok", "fin", "two thousand"), ("oldest", "fin", "oldest"), ("dark", "fin", "dark"), ("waiting", "fin", "waiting"),
    ("findit", "fin", "find it"),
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
    cut = [["seabed", 0.0], ["restore", A["and1"] - 0.12], ["rise", A["find"] - 0.1], ["island", A["greek"] - 0.22],
           ["shelf", A["but1"] - 0.1], ["split", A["crack"] - 0.1], ["xr", A["xray"] - 0.1], ["rice", A["teeth"] - 0.15],
           ["box", A["sky"] - 0.1], ["crankS", A["turning"] - 0.1], ["dial", A["moved"] - 0.05], ["saros", A["dials"] - 0.12],
           ["eclipse", A["eclipses"] - 0.08], ["orbit", A["moon"] - 0.1], ["pinS", A["pin"] - 0.45],
           ["olymp", A["games"] - 0.1], ["vanish", A["lost"] - 0.1], ["clock", A["gears2"] - 0.25], ["finS", A["fin"] - 0.1]]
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
