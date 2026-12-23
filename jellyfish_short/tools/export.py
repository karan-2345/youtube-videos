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
    ("this", "hook", "This tiny"), ("jelly", "hook", "jellyfish"), ("ret", "hook", "return"), ("earlier", "hook", "earlier"), ("stage", "hook", "stage"), ("life", "hook", "life."),
    ("smaller", "size", "smaller"), ("nail", "size", "nail"), ("finger", "size", "finger,"), ("andwhen", "size", "and when"), ("hurt", "size", "hurt,"), ("starving", "size", "starving"), ("old", "size", "old,"), ("doesnt", "size", "it doesn't"), ("todie", "size", "die,"), ("because1", "size", "because"), ("start", "size", "start"), ("again1", "size", "again."),
    ("asif", "wing", "as if"), ("fly", "wing", "butterfly"), ("torn", "wing", "torn"), ("fold", "wing", "fold"), ("turnb", "wing", "turn"), ("cater", "wing", "caterpillar."),
    ("polyp1", "normal", "polyp,"), ("stalk", "normal", "tiny stalk"), ("floor1", "normal", "sea floor,"), ("buds1", "normal", "buds off"), ("young", "normal", "young"), ("swim", "normal", "swim away,"), ("growup", "normal", "grow up,"), ("breed", "normal", "breed"), ("die2", "normal", "die."),
    ("thisone", "reverse", "this one"), ("run", "reverse", "run"), ("back", "reverse", "backwards,"), ("sinks", "reverse", "sinks"), ("floor2", "reverse", "sea floor,"), ("pulls", "reverse", "pulls"), ("tent", "reverse", "tentacles"), ("shrinks", "reverse", "shrinks"), ("ball", "reverse", "ball,"), ("within", "reverse", "within"), ("days", "reverse", "days,"), ("thatball", "reverse", "that ball"), ("roots", "reverse", "roots"), ("becomes", "reverse", "becomes"), ("polyp2", "reverse", "polyp again."),
    ("inside", "cells", "Inside"), ("oldcells", "cells", "old cells"), ("change", "cells", "change"), ("acell", "cells", "so a cell"), ("muscle", "cells", "muscle"), ("could", "cells", "could"), ("nerve", "cells", "nerve,"), ("scient", "cells", "scientists"), ("trans", "cells", "transdifferentiation."),
    ("newp", "lab", "new polyp"), ("buds2", "lab", "buds off"), ("copies", "lab", "copies"), ("andin", "lab", "and in"), ("labw", "lab", "lab"), ("japan", "lab", "Japan,"), ("family", "lab", "family"), ("started", "lab", "started"), ("ten", "lab", "ten times"), ("twoy", "lab", "two years."),
    ("doesnt2", "limit", "doesn't"), ("immortal", "limit", "immortal,"), ("because2", "limit", "because"), ("wild", "limit", "wild,"), ("eaten", "limit", "eaten"), ("ill", "limit", "fall ill"), ("chance", "limit", "chance."),
    ("almost", "end", "almost"), ("other", "end", "other"), ("animal", "end", "animal"), ("older", "end", "older,"),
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
    cut = [["turn", 0.0], ["nailcu", A["size"] - 0.12], ["three", A["andwhen"] - 0.05], ["again", A["doesnt"] - 0.08],
           ["flutter", A["wing"] - 0.12], ["stalk1", A["normal"] - 0.12], ["grow", A["swim"] - 0.10],
           ["sink", A["reverse"] - 0.12], ["curl", A["pulls"] - 0.10], ["root", A["within"] - 0.12],
           ["inball", A["cells"] - 0.12], ["copy", A["lab"] - 0.12], ["dish", A["andin"] - 0.10],
           ["wild1", A["limit"] - 0.12], ["sick", A["ill"] - 0.12], ["home", A["end"] - 0.15]]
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
