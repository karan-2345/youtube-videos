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
    ("light1", "hook", "light"), ("die1", "hook", "die"), ("right1", "hook", "right"), ("time1", "hook", "time"), ("because1", "hook", "because"), ("y1924", "hook", "1924"), ("companies", "hook", "companies"), ("made1", "hook", "made"), ("agreed", "hook", "agreed"), ("kill", "hook", "kill"), ("after", "hook", "after"), ("thousand", "hook", "1,000"), ("hours1", "hook", "hours"),
    ("until0", "before", "Until"), ("bulb0", "before", "bulb"), ("twothou", "before", "2,000"), ("hours2", "before", "hours"), ("and1", "before", "and"), ("nobody", "before", "nobody"), ("buys", "before", "buys"), ("new", "before", "new"), ("while1", "before", "while"), ("old1", "before", "old"), ("still1", "before", "still"), ("works", "before", "works"),
    ("so1", "deal", "so"), ("sales", "deal", "sales"), ("osram", "deal", "Osram"), ("crashed", "deal", "crashed"), ("m63", "deal", "63"), ("m28", "deal", "28"), ("one1", "deal", "one"), ("year0", "deal", "year"), ("world", "deal", "the world's"), ("biggest", "deal", "biggest"), ("makers", "deal", "makers"), ("met", "deal", "met"), ("geneva", "deal", "Geneva"), ("and2", "deal", "and"), ("deal1", "deal", "deal"),
    ("every", "fine", "Every"), ("factory", "fine", "factory"), ("send", "fine", "send"), ("tested", "fine", "tested"), ("and3", "fine", "and"), ("lived", "fine", "lived"), ("toolong", "fine", "too long"), ("long0", "fine", "long"), ("you1", "fine", "you"), ("paid", "fine", "paid"), ("fine1", "fine", "fine"),
    ("so2", "heat", "So"), ("engineers", "heat", "engineers"), ("spent", "heat", "spent"), ("years", "heat", "years"), ("longer", "heat", "longer"), ("now1", "heat", "now"), ("die2", "heat", "die"), ("sooner", "heat", "sooner"), ("by1", "heat", "by"), ("running", "heat", "running"), ("hotter1", "heat", "hotter"),
    ("because2", "snap", "because"), ("hotter2", "snap", "hotter"), ("wire1", "snap", "wire"), ("faster0", "snap", "the faster"), ("faster", "snap", "faster"), ("atoms1", "snap", "atoms"), ("fly", "snap", "fly"), ("until2", "snap", "until"), ("thin1", "snap", "thin"), ("spot", "snap", "spot"), ("and4", "snap", "and"), ("snaps", "snap", "snaps"),
    ("soon", "result", "Soon"), ("average", "result", "average"), ("lost", "result", "lost"), ("third", "result", "third"), ("life1", "result", "life"), ("and5", "result", "and"), ("m85", "result", "85"), ("more1", "result", "more"), ("year1", "result", "year"),
    ("they1", "mire", "They"), ("hotter3", "mire", "hotter"), ("more2", "mire", "more light"), ("money", "mire", "money"), ("which", "mire", "which"), ("true1", "mire", "true"), ("but1", "mire", "but"), ("private1", "mire", "private"), ("one2", "mire", "one"), ("boss", "mire", "boss"), ("never1", "mire", "never"), ("sink", "mire", "sink"), ("back", "mire", "back"), ("mire1", "mire", "mire"), ("long1", "mire", "long-life"), ("lamps", "mire", "lamps"),
    ("war", "escape", "War"), ("broke", "escape", "broke"), ("club", "escape", "club"), ("but2", "escape", "but"), ("switched", "escape", "switched"), ("y1901", "escape", "1901"), ("still2", "escape", "is still"), ("glowing", "escape", "glowing"), ("california", "escape", "California"), ("because3", "escape", "because"), ("gently", "escape", "gently"), ("wire2", "escape", "wire"), ("hardly", "escape", "hardly"), ("wears", "escape", "wears"), ("away", "escape", "away"),
    ("yours", "end", "Yours"), ("never2", "end", "never"), ("chance", "end", "chance"), ("so3", "end", "so"),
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
    cut = [["watch", 0.0], ["table", A["because1"] - 0.06], ["lean", A["agreed"] - 0.08], ["dies", A["after"] - 0.05],
           ["home", A["before"] - 0.12], ["shop", A["and1"] - 0.06], ["grid", A["so1"] - 0.08], ["map", A["world"] - 0.08], ["stamp", A["and2"] - 0.08],
           ["lab", A["fine"] - 0.12], ["toolate", A["and3"] - 0.06], ["proud", A["heat"] - 0.12], ["sooner1", A["now1"] - 0.06], ["dial", A["by1"] - 0.08],
           ["coil", A["snap"] - 0.12], ["atoms", A["faster0"] - 0.06], ["thin", A["until2"] - 0.08], ["level", A["result"] - 0.12], ["belt", A["and5"] - 0.06],
           ["compare", A["mire"] - 0.12], ["private", A["but1"] - 0.08], ["tar", A["one2"] - 0.08], ["blackout", A["escape"] - 0.12], ["dark", A["but2"] - 0.06],
           ["station", A["still2"] - 0.10], ["near", A["because3"] - 0.08], ["gentle", A["gently"] - 0.12], ["last", A["end"] - 0.12]]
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
