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
    # hook
    ("night", "hook", "One night"), ("y1986", "hook", "1986"), ("quiet", "hook", "quiet lake"),
    ("cameroon", "hook", "Cameroon"), ("letout", "hook", "let out"), ("cloud", "hook", "cloud of gas"),
    ("nobody", "hook", "nobody could"), ("see", "hook", "see or"), ("smell", "hook", "smell"),
    ("because0", "hook", "because it was"), ("heavier", "hook", "heavier than air"), ("rolled", "hook", "rolled down"),
    ("valleys", "hook", "valleys"), ("whilev", "hook", "while the villages"), ("slept", "hook", "slept"),
    # toll
    ("morning", "toll", "morning"), ("n1746", "toll", "1,746"), ("dead", "toll", "dead"), ("yet", "toll", "and yet"),
    ("house", "toll", "every house"), ("standing", "toll", "standing"), ("because1", "toll", "because the gas"),
    ("burned", "toll", "burned"), ("broken", "toll", "broken anything"), ("simply", "toll", "simply taken"),
    ("place", "toll", "place of the air"),
    # gas
    ("co2", "gas", "carbon dioxide"), ("magma", "gas", "magma"), ("deep", "gas", "deep under"),
    ("years", "gas", "for years"), ("piled", "gas", "piled up"), ("bottomw", "gas", "bottom water"),
    ("held", "gas", "held down"), ("weight", "gas", "weight of the lake"), ("fizz", "gas", "like the fizz"),
    ("sealed", "gas", "sealed bottle"),
    # stir
    ("stirred", "stir", "stirred the deep"), ("rockfall", "stir", "rockfall"), ("rain", "stir", "cold rain"),
    ("knows", "stir", "nobody knows"), ("tellme", "stir", "so tell me"), ("comments", "stir", "comments"),
    # burst
    ("once", "burst", "once that"), ("rise", "burst", "rise"), ("fizzed", "burst", "fizzed out"),
    ("allonce", "burst", "all at once"), ("shaken", "burst", "like a shaken"), ("blew", "burst", "blew"),
    ("fountain", "burst", "fountain"), ("hundred", "burst", "hundred metres"), ("high", "burst", "high"),
    # pipes
    ("today", "pipes", "Today"), ("reach", "pipes", "pipes reach"), ("bottom2", "pipes", "the bottom"),
    ("fizzy", "pipes", "fizzy water"), ("itself", "pipes", "by itself"), ("letting", "pipes", "letting the gas"),
    ("little", "pipes", "a little at a time"),
    # kivu
    ("lakekivu", "kivu", "Lake Kivu"), ("thousand", "kivu", "thousand times"), ("bigger", "kivu", "bigger"),
    ("same", "kivu", "same gas"), ("millions", "kivu", "millions"), ("living", "kivu", "living around"),
    ("would", "kivu", "so would you"), ("sleep", "kivu", "sleep beside"), ("beside", "kivu", "beside it"),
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
    cut = [["lake", 0.0], ["valley", A["rolled"] - 0.2], ["village", A["whilev"] - 0.15],
           ["dawn", A["toll"] - 0.12], ["houses", A["yet"] - 0.12], ["layer", A["simply"] - 0.25],
           ["dio", A["gas"] - 0.12], ["fountain", A["blew"] - 0.12],
           ["today", A["pipes"] - 0.12], ["dioday", A["reach"] - 0.1], ["jet", A["fizzy"] - 0.12],
           ["dioday2", A["letting"] - 0.1], ["earth", A["kivu"] - 0.12], ["kmap", A["thousand"] - 0.1],
           ["kdown", A["would"] - 0.25], ["lake", A["kivu_end"] + 0.12]]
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
