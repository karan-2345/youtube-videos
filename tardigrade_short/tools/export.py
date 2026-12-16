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
    ("tiny", "hook", "tiny"), ("survived", "hook", "survived ten"), ("tendays", "hook", "ten days"), ("space", "hook", "outer space"),
    ("nosuit", "hook", "no suit"), ("suit", "hook", "suit"), ("and1", "hook", "and when"), ("scientists", "hook", "scientists"),
    ("brought", "hook", "brought"), ("earth", "hook", "Earth"), ("gave", "hook", "gave"), ("drop1", "hook", "drop of water"),
    ("woke1", "hook", "woke up"), ("laid", "hook", "laid"), ("eggs", "hook", "eggs"),
    ("called", "who", "called"), ("tardi", "who", "tardigrade"), ("bear1", "who", "water bear"), ("only", "who", "only half"),
    ("halfmm", "who", "half a millimeter"), ("mm", "who", "millimeter"), ("long", "who", "long"), ("but1", "who", "but there"),
    ("probably", "who", "probably"), ("moss1", "who", "moss outside"), ("outside", "who", "outside"), ("door", "who", "door"),
    ("dries", "tun", "dries out"), ("pulls", "tun", "pulls in"), ("head", "tun", "head and"), ("legs", "tun", "legs"),
    ("lets", "tun", "lets almost"), ("almost", "tun", "almost all"), ("water2", "tun", "water go"), ("shrinks", "tun", "shrinks"),
    ("dry", "tun", "dry little"), ("ball", "tun", "ball"), ("called2", "tun", "called a tun"), ("tunw", "tun", "tun"),
    ("special", "glass", "special"), ("proteins", "glass", "proteins"), ("turn", "glass", "turn its"), ("insides", "glass", "insides"),
    ("kind", "glass", "kind of"), ("glassw", "glass", "glass"), ("slows", "glass", "slows"), ("pct", "glass", "0.01%"),
    ("normal", "glass", "normal"), ("barely", "glass", "barely"), ("alive", "glass", "alive"),
    ("like", "tests", "like that"), ("survived2", "tests", "has survived"), ("boiling", "tests", "boiling"), ("heat", "tests", "heat"),
    ("cold", "tests", "cold"), ("absolute", "tests", "absolute"), ("zero", "tests", "zero"), ("pressure", "tests", "pressure"),
    ("deepest", "tests", "deepest"), ("ocean", "tests", "ocean"), ("thousand", "tests", "thousand"), ("radiation", "tests", "radiation"),
    ("kill", "tests", "kill you"),
    ("drop2", "wake", "drop of water"), ("brings", "wake", "brings"), ("back2", "wake", "back"), ("japan", "wake", "Japan"),
    ("bears2", "wake", "water bears"), ("frozen", "wake", "frozen"), ("thirty", "wake", "thirty"), ("years", "wake", "years"),
    ("woke2", "wake", "woke up"), ("babies", "wake", "babies"),
    ("isnt", "catch", "isn't"), ("cantdie", "catch", "can't die"), ("because3", "catch", "because awake"), ("awake", "catch", "awake"),
    ("soft", "catch", "soft"), ("fragile", "catch", "fragile"), ("superpower", "catch", "superpower"), ("knowing", "catch", "knowing"),
    ("stop", "catch", "stop living"), ("living", "catch", "living"), ("while", "catch", "while"),
    ("thats", "end", "that's how"), ("tiny2", "end", "tiny water"), ("became", "end", "became"), ("toughest", "end", "toughest"),
    ("astronaut", "end", "astronaut"),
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
    cut = [["float", 0.0], ["capsule", A["and1"] - 0.15], ["reentry", A["brought"] - 0.12], ["drip", A["gave"] - 0.3],
           ["name", A["who"] - 0.1], ["door", A["but1"] - 0.12], ["drying", A["tun"] - 0.1], ["inside", A["glass"] - 0.1],
           ["chamber", A["tests"] - 0.1], ["rain", A["wake"] - 0.1], ["frozen", A["japan"] - 0.45], ["poke", A["catch"] - 0.1],
           ["finale", A["end"] - 0.1]]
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
