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
    ("ate", "hook", "you ate"), ("week", "hook", "this week"), ("clone", "hook", "clone"), ("every1", "hook", "every other"),
    ("shop", "hook", "shop"), ("andthat", "hook", "and that"), ("wrong", "hook", "went wrong"), ("once", "hook", "once"),
    ("because0", "hook", "because the"), ("grand", "hook", "grandparents"), ("ate2", "hook", "ate was"), ("wiped", "hook", "wiped"),
    ("fungus0", "hook", "fungus in"), ("y1950", "hook", "1950s"),
    ("called", "michel", "called"), ("gros", "michel", "Gros"), ("people", "michel", "people"), ("tasted", "michel", "tasted"),
    ("sweeter", "michel", "sweeter"), ("and1", "michel", "and now"), ("now1", "michel", "now the"), ("same1", "michel", "same thing"),
    ("happening", "michel", "happening"), ("again", "michel", "again"),
    ("bananas", "seeds", "bananas like"), ("noseeds", "seeds", "no seeds"), ("seedw", "seeds", "seeds that"), ("grow", "seeds", "grow"),
    ("every2", "seeds", "every new"), ("plant", "seeds", "new plant"), ("shoot", "seeds", "shoot"), ("cut", "seeds", "cut from"),
    ("oldone", "seeds", "old one"), ("with", "seeds", "with the"), ("genes", "seeds", "genes"), ("same2", "seeds", "same weakness"),
    ("weak", "seeds", "weakness"),
    ("soil", "disease", "soil"), ("fungus2", "disease", "fungus found"), ("found", "disease", "found"), ("weak2", "disease", "that weakness"),
    ("panama", "disease", "Panama"), ("spread", "disease", "spread"), ("boots", "disease", "boots"), ("tools", "disease", "tools"),
    ("flood", "disease", "floodwater"), ("farm", "disease", "from farm"), ("farm2", "disease", "to farm"), ("until", "disease", "until"),
    ("plantations", "disease", "plantations"), ("died", "disease", "died"),
    ("growers", "switch", "growers"), ("switched", "switch", "switched"), ("cavendish", "switch", "Cavendish"), ("which", "switch", "which that"),
    ("couldnt", "switch", "couldn't"), ("kill", "switch", "kill"), ("but2", "switch", "but they"), ("planted", "switch", "planted"),
    ("sameway", "switch", "same way"), ("and2", "switch", "and now"), ("almost", "switch", "almost"), ("shipped", "switch", "shipped"),
    ("world", "switch", "world"),
    ("y1990", "tr4", "1990s"), ("strain", "tr4", "new strain"), ("tropical", "tr4", "Tropical"), ("race4", "tr4", "Race 4"),
    ("appeared", "tr4", "appeared"), ("asia", "tr4", "Asia"), ("and3", "tr4", "and this"), ("kills", "tr4", "kills"),
    ("cav2", "tr4", "kills the Cavendish"), ("and4", "tr4", "and in"), ("y2025", "tr4", "2025"), ("reached", "tr4", "reached"),
    ("ecuador", "tr4", "Ecuador"), ("biggest", "tr4", "biggest"), ("exporter", "tr4", "exporter"), ("earth", "tr4", "Earth"),
    ("tell", "ask", "tell me"), ("comments", "ask", "comments"), ("which2", "ask", "which bananas"), ("live", "ask", "live"),
    ("send", "ask", "send"), ("someone", "ask", "someone"), ("everyday", "ask", "every day"),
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
    cut = [["shop", 0.0], ["wiped", A["wiped"] - 0.22], ["gm", A["michel"] - 0.1], ["again", A["and1"] - 0.12],
           ["slice", A["seeds"] - 0.12], ["sucker", A["every2"] - 0.25], ["rows", A["genes"] - 0.6], ["soil", A["disease"] - 0.12],
           ["wilt", A["panama"] - 0.15], ["ground", A["boots"] - 0.4], ["farms", A["farm"] - 0.1],
           ["morph", A["switch"] - 0.12], ["resist", A["which"] - 0.15], ["regrow", A["but2"] - 0.12], ["world", A["and2"] - 0.1],
           ["asia", A["tr4"] - 0.12], ["kills", A["and3"] - 0.12], ["spreadmap", A["and4"] - 0.12], ["ask", A["ask"] - 0.12]]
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
