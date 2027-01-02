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
    ("air", "hook", "air"), ("pulls", "hook", "pulls"), ("shorter", "hook", "shorter,"), ("likeam", "hook", "like a"), ("lift", "hook", "lift"), ("engine", "hook", "car engine."),
    ("motors", "why", "motors"), ("gears", "why", "gears,"), ("which", "why", "which"), ("strong1", "why", "strong,"), ("stiff", "why", "stiff"), ("heavy", "why", "heavy,"), ("engineers", "why", "so engineers"), ("soft", "why", "soft"), ("ours", "why", "pulls"),
    ("full", "tube", "full of"), ("but1", "tube", "but it"), ("bulges", "tube", "bulges"), ("balloon", "tube", "balloon,"), ("load1", "tube", "and the load"), ("stays", "tube", "stays"),
    ("fifties", "mesh", "1950s,"), ("joseph", "mesh", "Joseph"), ("wraps", "mesh", "wraps"), ("sleeve", "mesh", "sleeve"), ("threads1", "mesh", "strong threads,"), ("woven", "mesh", "woven"), ("crossing", "mesh", "crossing"), ("spirals", "mesh", "spirals."),
    ("threads2", "fibre", "threads"), ("hardly", "fibre", "hardly"), ("when", "fibre", "so when"), ("pushes", "fibre", "pushes"), ("outwards", "fibre", "outwards,"), ("swing", "fibre", "swing"), ("every1", "fibre", "and every"), ("diamond1", "fibre", "diamond"), ("wider", "fibre", "wider,"), ("shorter2", "fibre", "shorter."),
    ("because2", "pull", "because"), ("alltog", "pull", "all shorten"), ("thetube", "pull", "the tube"), ("pullsin", "pull", "pulls in"), ("quarter", "pull", "quarter"), ("while2", "pull", "while the"), ("comp", "pull", "compressed"), ("work", "pull", "work."),
    ("bolt", "arm", "bolt"), ("letin", "arm", "let the air in,"), ("in1", "arm", "in,"), ("up1", "arm", "up comes"), ("load2", "arm", "load,"), ("letout", "arm", "but let"), ("out1", "arm", "out"), ("limp", "arm", "limp,"), ("because3", "arm", "because"), ("pull2", "arm", "pull,"), ("but3", "arm", "but it"), ("never", "arm", "never"), ("push", "arm", "push."),
    ("second", "pair", "second"), ("other", "pair", "other side,"), ("biceps", "pair", "biceps"), ("triceps", "pair", "triceps,"), ("while3", "pair", "and while"), ("fills", "pair", "fills,"), ("empties", "pair", "empties,"), ("joint", "pair", "and the joint"), ("moves", "pair", "moves"), ("bothw", "pair", "both"), ("ways", "pair", "ways."),
    ("every2", "end", "every joint,"), ("robot", "end", "robot"), ("strong2", "end", "strong,"), ("yet", "end", "yet"), ("springy", "end", "springy"), ("give", "end", "give"), ("bump", "end", "bump"), ("starts", "end", "and it all"),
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
    cut = [["hook", 0.0], ["motor", A["why"] - .14], ["stiff", A["which"] - .06], ["flesh", A["engineers"] - .07],
           ["hose", A["tube"] - .12], ["bulge", A["but1"] - .06], ["stays", A["load1"] - .08],
           ["braider", A["mesh"] - .10], ["spiral", A["woven"] - .06],
           ["thread", A["fibre"] - .10], ["swing", A["when"] - .05], ["diamond", A["every1"] - .07],
           ["quarter", A["thetube"] - .06], ["inside", A["while2"] - .06],
           ["bolt", A["arm"] - .08], ["rise", A["letin"] - .07], ["limp", A["letout"] - .05], ["push", A["because3"] - .06],
           ["second", A["pair"] - .07], ["body", A["biceps"] - .42], ["both", A["while3"] + .04],
           ["robot", A["end"] - .07], ["bump", A["yet"] - .06], ["last", A["starts"] - .06]]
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
