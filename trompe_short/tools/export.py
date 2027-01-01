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
    ("whatif", "hook", "What"), ("falling1", "hook", "falling"), ("water0", "hook", "water"), ("compress1", "hook", "compress"), ("air0", "hook", "air"), ("without1", "hook", "without"), ("motor1", "hook", "motor"), ("or1", "hook", "or a"), ("single1", "hook", "single"), ("part1", "hook", "part"),
    ("motor2", "normal", "motor"), ("hammer", "normal", "hammer"), ("allday", "normal", "all day"), ("tosq", "normal", "to squeeze"), ("solets", "normal", "so let's"), ("river1", "normal", "river"),
    ("drop1", "suck", "drop"), ("down1", "suck", "down"), ("pipe1", "suck", "pipe"), ("rushing", "suck", "the rushing"), ("sucks", "suck", "sucks"), ("air1", "suck", "air"), ("through1", "suck", "through"), ("ring1", "suck", "ring"), ("tubes1", "suck", "tubes"), ("andit1", "suck", "and it"), ("breaks1", "suck", "breaks"), ("bubbles1", "suck", "bubbles"),
    ("always", "float", "always"), ("floatup", "float", "float"), ("sowe1", "float", "so we"), ("fall1", "float", "fall"), ("faster1", "float", "faster"), ("rise1", "float", "rise"), ("andit2", "float", "and it"), ("drags", "float", "drags"), ("down2", "float", "down"),
    ("deeper1", "squeeze", "deeper"), ("sink", "squeeze", "sink"), ("themore", "squeeze", "the more"), ("presses", "squeeze", "presses"), ("soevery", "squeeze", "so every"), ("squeezed1", "squeeze", "squeezed"), ("smaller1", "squeeze", "smaller and"), ("smaller2", "squeeze", "and smaller"),
    ("still1", "chamber", "still"), ("stuck1", "chamber", "stuck"), ("sodeep", "chamber", "so deep"), ("carve1", "chamber", "carve"), ("chamber1", "chamber", "chamber"), ("where1", "chamber", "where"), ("slows1", "chamber", "slows"), ("andthe1", "chamber", "and the"), ("float1", "chamber", "float"), ("gather1", "chamber", "gather"), ("roof", "chamber", "roof"),
    ("needs", "riser", "needs"), ("wayout1", "riser", "way out"), ("soasec", "riser", "so a"), ("second1", "riser", "second"), ("lets1", "riser", "lets"), ("climb1", "riser", "climb"), ("backup", "riser", "back up"), ("andits", "riser", "and its"), ("weight1", "riser", "weight"), ("keeps1", "riser", "keeps"), ("squeezed2", "riser", "squeezed"),
    ("open1", "use", "Open"), ("valve1", "use", "valve"), ("andthat", "use", "and that"), ("drive1", "use", "drive"), ("drill1", "use", "drill"), ("andin", "use", "and in"), ("canada", "use", "Canada"), ("oneriver", "use", "one river"), ("mines1", "use", "mines"), ("seventy", "use", "seventy"),
    ("free1", "energy", "free"), ("because1", "energy", "because"), ("lower1", "energy", "lower"), ("wentin", "energy", "went in"), ("andthat2", "energy", "and that"), ("drop2", "energy", "drop"), ("pays1", "energy", "pays"), ("everything", "energy", "everything"),
    ("falling2", "end", "falling"), ("river2", "end", "river"), ("andavery", "end", "and a"), ("deep2", "end", "deep"), ("shaft2", "end", "shaft"), ("sofewer", "end", "so fewer"), ("twenty1", "end", "twenty"), ("butnext", "end", "but the"), ("switches", "end", "switches"), ("compressor1", "end", "compressor"), ("ask", "end", "ask"),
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
    cut = [["dive", 0.0], ["nomotor", A["without1"] - .10], ["noparts", A["or1"] - .10],
           ["piston", A["normal"] - .10], ["river", A["solets"] - .10], ["pipe", A["suck"] - .12], ["tubes", A["rushing"] - .10], ["breaks", A["andit1"] - .10],
           ["rise", A["float"] - .10], ["faster", A["sowe1"] - .10], ["deeper", A["squeeze"] - .10], ["one", A["themore"] - .10],
           ["stuck", A["chamber"] - .10], ["carve", A["sodeep"] - .10], ["slows", A["where1"] - .10], ["gather", A["andthe1"] - .10],
           ["wayout", A["riser"] - .10], ["climb", A["soasec"] - .10], ["weight", A["andits"] - .10],
           ["valve", A["use"] - .10], ["drill", A["andthat"] - .10], ["mines", A["andin"] - .10],
           ["notfree", A["energy"] - .10], ["pays", A["andthat2"] - .10], ["deep", A["end"] - .10], ["few", A["sofewer"] - .10], ["switch", A["butnext"] - .10], ["last", A["ask"] - .10]]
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
