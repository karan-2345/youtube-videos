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
    ("switch", "hook", "switch"), ("flick1", "hook", "flick it up"), ("up", "hook", "up"), ("flies", "hook", "time flies"), ("flick2", "hook", "flick it down"), ("down", "hook", "down"), ("stops", "hook", "almost stops"),
    ("mice", "name", "mice"), ("chemical", "name", "and it runs"), ("dopamine", "name", "dopamine"),
    ("light", "sense", "light"), ("ears", "sense", "and ears"), ("sound", "sense", "sound"), ("noorgan", "sense", "but no organ"), ("organ", "sense", "organ"), ("sobrain", "sense", "so your brain"), ("toguess", "sense", "guess"),
    ("minute", "guess", "because a minute"), ("crawls", "guess", "crawls"), ("disappears", "guess", "but disappears"), ("laugh", "guess", "laugh"),
    ("deep", "place", "deep"), ("patches", "place", "in two patches"), ("dark", "place", "so dark"), ("black", "place", "black substance"),
    ("make", "cell", "make dopamine"), ("branches", "cell", "and each one"), ("million", "cell", "million"),
    ("lisbon", "test", "Lisbon"), ("listen", "test", "listen"), ("twobeeps", "test", "two beeps"), ("choose", "test", "and choose"), ("short", "test", "short"), ("long", "test", "long"),
    ("obey", "on", "obey light"), ("flash", "on", "and when a flash"), ("flashw", "on", "flash"), ("switched", "on", "switched them on"), ("samegap", "on", "the same gap"), ("shorter", "on", "shorter"), ("flown", "on", "as if time"),
    ("silenced", "off", "silenced"), ("thatgap", "off", "that gap"), ("longer", "off", "longer"), ("dragging", "off", "because time"),
    ("patients", "human", "patients"), ("awake", "human", "while awake"), ("moments", "human", "moments"), ("surge", "human", "quick surge"), ("hshorter", "human", "seemed shorter"),
    ("jumps", "fun", "jumps"), ("better", "fun", "better than expected"), ("whichmay", "fun", "which may be"), ("evenings", "fun", "best evenings"), ("toosoon", "fun", "end too soon"),
    ("flewby", "end", "flew by"), ("blame", "end", "don't blame"), ("clock", "end", "clock"), ("because", "end", "because the switch"), ("inside", "end", "inside your head"),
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
    c = -.06                                        # a cut sits a hair before its word
    cut = [["hook", 0.0], ["flies", A["flies"] - .20], ["down", A["flick2"] + c], ["stops", A["stops"] - .34],
           ["mouse", A["name"] - .16], ["molecule", A["chemical"] + c],
           ["eye", A["sense"] - .12], ["ear", A["ears"] + c], ["noorgan", A["noorgan"] + c], ["brain", A["sobrain"] + c],
           ["wait", A["guess"] - .12], ["laugh", A["disappears"] + c],
           ["inside", A["place"] - .10], ["patches", A["patches"] + c],
           ["cell", A["cell"] - .12], ["tree", A["branches"] + c],
           ["box", A["test"] - .12], ["choose", A["choose"] + c],
           ["fibre", A["on"] - .12], ["flash", A["flash"] + c], ["gapS", A["samegap"] + c],
           ["quiet", A["off"] - .12], ["gapL", A["thatgap"] + c],
           ["theatre", A["human"] - .12], ["surge", A["moments"] + c],
           ["cake", A["fun"] - .12], ["evening", A["whichmay"] + c],
           ["smile", A["end"] - .12], ["last", A["because"] + c]]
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
