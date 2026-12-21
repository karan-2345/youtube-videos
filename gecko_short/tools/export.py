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
    ("tiny", "hook", "tiny"), ("lizard", "hook", "lizard"), ("hang", "hook", "hang"), ("ceiling1", "hook", "ceiling by"),
    ("single", "hook", "single"), ("toe1", "hook", "toe without"), ("without", "hook", "without"), ("glue", "hook", "glue"),
    ("suction", "hook", "suction"), ("because1", "hook", "because"), ("grabbing", "hook", "grabbing"),
    ("ceilings", "hook", "ceiling's"), ("molecules1", "hook", "molecules with"), ("hairs1", "hook", "hairs too"),
    ("small", "hook", "small"), ("see", "hook", "see"),
    ("zoomw", "zoom", "zoom into"), ("toes2", "zoom", "toes"), ("find", "zoom", "find"), ("half", "zoom", "half a million"),
    ("million", "zoom", "million"), ("hairs2", "zoom", "hairs on"), ("foot", "zoom", "every foot"), ("each1", "zoom", "each ten"),
    ("ten", "zoom", "ten times"), ("thinner", "zoom", "thinner"), ("yours", "zoom", "yours"),
    ("splits", "tips", "splits"), ("hundreds1", "tips", "hundreds of tinier"), ("tinier", "tips", "tinier"),
    ("tipsw", "tips", "tips"), ("soft", "tips", "soft"), ("hug", "tips", "hug"), ("bump", "tips", "bump"),
    ("ceiling3", "tips", "ceiling until"), ("until", "tips", "until"), ("almost1", "tips", "almost touch"),
    ("touch", "tips", "touch"), ("molecules2", "tips", "molecules"),
    ("close", "vdw", "close"), ("molecules3", "vdw", "molecules pull"), ("pull1", "vdw", "pull on"),
    ("eachother", "vdw", "each other"), ("because2", "vdw", "because the"), ("electrons", "vdw", "electrons"),
    ("inside", "vdw", "inside"), ("always", "vdw", "always"), ("shifting", "vdw", "shifting"), ("around", "vdw", "around"),
    ("gentle", "vdw", "gentle"), ("tug", "vdw", "tug"), ("called", "vdw", "called"), ("van", "vdw", "van der Waals"),
    ("force", "vdw", "force"),
    ("onetip", "sum", "One tip"), ("alone", "sum", "alone"), ("nothing", "sum", "nothing"), ("but1", "sum", "but hundreds"),
    ("hundreds2", "sum", "hundreds of millions"), ("millions", "sum", "millions"), ("addup", "sum", "add up"),
    ("every", "sum", "every hair"), ("grabbed", "sum", "grabbed"), ("once", "sum", "once"), ("gecko1", "sum", "gecko"),
    ("hold", "sum", "hold"), ("kg", "sum", "130 kilograms"), ("kilograms", "sum", "kilograms"),
    ("letgo", "peel", "let go"), ("peels", "peel", "peels"), ("toes3", "peel", "toes up"), ("tipsp", "peel", "tips like"),
    ("sticker", "peel", "sticker"), ("because3", "peel", "because each"), ("releases", "peel", "releases"),
    ("tilts", "peel", "tilts"), ("past", "peel", "past"), ("deg30", "peel", "30 degrees"), ("degrees", "peel", "degrees"),
    ("clean", "tech", "clean"), ("walks", "tech", "walks"), ("engineers", "tech", "engineers"), ("copying", "tech", "copying"),
    ("grippers", "tech", "gecko grippers"), ("tested", "tech", "tested"), ("space", "tech", "space"),
    ("next", "end", "next time"), ("runs", "end", "runs"), ("ceiling4", "end", "ceiling"), ("remember", "end", "remember"),
    ("hanging", "end", "hanging"), ("nothingbut", "end", "nothing but"), ("pull2", "end", "pull between"),
    ("molecules4", "end", "molecules"),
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
    cut = [["hang", 0.0], ["toe", A["because1"] - 0.1], ["setae", A["find"] - 0.6], ["spat", A["splits"] - 0.2],
           ["mol", A["until"] + 0.6], ["one", A["sum"] - 0.15], ["out", A["but1"] - 0.1], ["hold", A["every"] - 0.2],
           ["peelm", A["peel"] - 0.1], ["tilt", A["because3"] - 0.3], ["clean", A["tech"] - 0.1],
           ["iss", A["engineers"] - 0.25], ["finale", A["end"] - 0.1]]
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
