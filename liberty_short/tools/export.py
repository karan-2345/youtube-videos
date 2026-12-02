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
    ("stormw", "hook", "storm"), ("newyork", "hook", "New York"), ("statue", "hook", "Statue"), ("sways", "hook", "sways"),
    ("built", "hook", "built"), ("because0", "hook", "because"), ("hidden", "hook", "hidden"), ("copperskin", "hook", "copper skin"),
    ("ironskel", "hook", "an iron"), ("skeleton0", "hook", "skeleton"), ("designed", "hook", "designed"), ("gustave", "hook", "Gustave"),
    ("manbehind", "hook", "the man"), ("etower", "hook", "Eiffel Tower"),
    # problem
    ("tall", "problem", "tall"), ("fifteen", "problem", "fifteen-story"), ("building", "problem", "building"), ("but1", "problem", "but"),
    ("hollow", "problem", "hollow"), ("skin1", "problem", "her skin"), ("thinner", "problem", "thinner"), ("two", "problem", "two pennies"),
    ("pennies", "problem", "pennies"), ("so1", "problem", "so it"), ("cant", "problem", "can't"), ("holdup", "problem", "hold itself up"),
    # sand
    ("plan1", "sand", "first plan"), ("fill", "sand", "fill"), ("sandw", "sand", "sand"), ("until", "sand", "until"),
    ("engineer", "sand", "engineer"), ("died", "sand", "died"), ("y1879", "sand", "1879"), ("job", "sand", "the job"),
    ("toeiffel", "sand", "Eiffel"),
    # idea
    ("knew", "idea", "knew"), ("harbor", "idea", "harbor"), ("windw", "idea", "wind"), ("push", "idea", "push"), ("sail", "idea", "sail"),
    ("instead", "idea", "instead"), ("stiff", "idea", "stiff"), ("gave", "idea", "gave"), ("skeleton1", "idea", "skeleton"),
    ("bend", "idea", "bend"),
    # how
    ("irontower", "how", "iron tower"), ("middle", "how", "middle"), ("thin", "how", "thin bars"), ("follow", "how", "follow"),
    ("folds", "how", "folds"), ("robe", "how", "robe"), ("skin2", "how", "her skin"), ("hangs", "how", "hangs"), ("n1500", "how", "1,500"),
    ("straps", "how", "straps"), ("sway2", "how", "sway"), ("three", "how", "three"), ("inches", "how", "inches"),
    # flaw
    ("design", "flaw", "design"), ("oneflaw", "flaw", "one flaw"), ("wet", "flaw", "wet"), ("touches", "flaw", "touches"),
    ("copper3", "flaw", "copper"), ("rusts", "flaw", "rusts"), ("away", "flaw", "away"), ("century", "flaw", "century"),
    ("later", "flaw", "later"), ("third", "flaw", "third"), ("thickness", "flaw", "thickness"),
    # rescue
    ("y1980", "rescue", "1980s"), ("workers", "rescue", "workers"), ("replaced", "rescue", "replaced"), ("onebyone", "rescue", "one by one"),
    ("stainless", "rescue", "stainless"), ("steel", "rescue", "steel"),
    # close
    ("eiffels", "close", "Eiffel's"), ("still", "close", "still stands"), ("inside", "close", "inside"), ("swayagain", "close", "sway again"),
    ("nexttime", "close", "next time"), ("storm2", "close", "storm"), ("rolls", "close", "rolls in"),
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
    cut = [["hook", 0.0], ["etower", A["manbehind"] - 0.15], ["height", A["problem"] - 0.15], ["hollow", A["but1"] - 0.1],
           ["pennies", A["skin1"] - 0.2], ["slump", A["so1"] - 0.15], ["sandS", A["sand"] - 0.15], ["toEiffel", A["job"] - 0.25],
           ["sail", A["idea"] - 0.15], ["bendS", A["instead"] - 0.2], ["pylonS", A["how"] - 0.15], ["bars", A["thin"] - 0.2],
           ["strap", A["skin2"] - 0.15], ["dots", A["n1500"] - 0.25], ["swayS", A["so1"] * 0 + A["straps_e"] + 0.2],
           ["flawS", A["flaw"] - 0.15], ["rust", A["wet"] - 0.3], ["fix", A["rescue"] - 0.15], ["close", A["close"] - 0.1]]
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
