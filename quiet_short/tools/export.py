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
    ("quiet", "hook", "so quiet"), ("heartbeat", "hook", "heartbeat"), ("inner", "hook", "internal body sounds"),
    ("minn", "room", "Minneapolis"), ("quietest", "room", "quietest room"), ("farq", "room", "far quieter"),
    ("faint", "room", "faintest sound"), ("earw", "room", "human ear"),
    ("normal", "echo", "normal room"), ("step", "echo", "every step"), ("bounce", "echo", "bounces off"),
    ("back", "echo", "comes back"), ("notice", "echo", "hardly ever notice"),
    ("walls", "wedge", "these walls"), ("covered", "wedge", "covered in"), ("deepw", "wedge", "deep fiberglass wedges"),
    ("sowhen", "wedge", "so when"), ("slips", "wedge", "slips in"), ("bounces", "wedge", "bounces from"), ("sides", "wedge", "side to side"),
    ("weaker", "wedge", "weaker and weaker"), ("until", "wedge", "until it ends"), ("heat", "wedge", "heat"),
    ("springs", "float", "hangs on springs"), ("concrete", "float", "thick concrete"), ("city", "float", "noise of the city"),
    ("cant", "float", "can't get in"),
    ("outside", "body", "hear outside"), ("inside", "body", "hear inside"), ("thumps", "body", "heart thumps"),
    ("lungs", "body", "lungs rush"), ("wind", "body", "wind"), ("stom", "body", "stomach gurgles"), ("joints", "body", "joints creak"),
    ("turnup", "brain", "turn up"), ("volume", "brain", "volume"), ("expt", "brain", "one experiment"),
    ("three4", "brain", "three out of four"), ("heard", "brain", "heard sounds"), ("werent", "brain", "weren't there"), ("fourmin", "brain", "only four minutes"),
    ("strange", "myth", "so strange"), ("nobody", "myth", "nobody can last"), ("m45", "myth", "45 minutes"),
    ("reporter", "myth", "a reporter"), ("h3", "myth", "three hours"),
    ("sitd", "end", "sit down"), ("toff", "end", "turn off"), ("light", "end", "light"), ("listen", "end", "listen"),
]



def heart_clock(A: dict, D: float) -> dict:
    """One heartbeat clock for the whole film: a whole number of beats in D (so it loops), with a beat on the hook's
    "heartbeat" and one as near as possible to "heart thumps"."""
    best = None
    for n in range(62, 80):
        per = D / n
        ph = (A["heartbeat"] + 0.04) % per
        off = (A["thumps"] + 0.02 - ph) % per
        err = min(off, per - off)
        if best is None or err < best[0]:
            best = (err, n, per, ph)
    return {"n": best[1], "per": best[2], "ph": best[3], "err": round(best[0], 3)}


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
    cut = [["hook", 0.0], ["room", A["room"] - 0.12], ["echo", A["echo"] - 0.12], ["grow", A["wedge"] - 0.1],
           ["slit", A["sowhen"] - 0.1], ["fiber", A["until"] - 0.05], ["float", A["float"] - 0.12], ["body", A["body"] - 0.1],
           ["head", A["brain"] - 0.12], ["four", A["expt"] - 0.35], ["myth", A["myth"] - 0.1], ["end", A["end"] - 0.1]]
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
        "facts": {}, "heart": heart_clock(A, tm["duration"]),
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
