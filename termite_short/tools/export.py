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
    ("size", "hook", "our size"), ("mound1", "hook", "this mound"), ("taller", "hook", "taller"),
    ("sky", "hook", "skyscraper"), ("earth1", "hook", "on Earth"), ("built", "hook", "built it"),
    ("blind", "hook", "blind"), ("without", "hook", "without"), ("plan", "hook", "plan"), ("charge", "hook", "anyone in charge"),
    # build
    ("drops", "build", "drops"), ("ball", "build", "ball of mud"), ("fresh", "build", "fresh mud"),
    ("piling", "build", "piling up"), ("piles", "build", "so piles"), ("pillars", "build", "into pillars"),
    ("lean", "build", "lean together"), ("arches", "build", "arches"),
    # lung
    ("breathes", "lung", "breathes"), ("lung1", "lung", "a lung"), ("walls", "lung", "its walls"),
    ("tunnels", "lung", "tiny tunnels"), ("warm", "lung", "warm days"), ("nights", "lung", "cool nights"),
    ("moving", "lung", "air moving"), ("flush", "lung", "flush out"), ("stale", "lung", "stale air"),
    # farm
    ("deep", "farm", "Deep inside"), ("farm1", "farm", "even farm"), ("grass", "farm", "dry grass"),
    ("tough", "farm", "too tough"), ("fungus", "farm", "fungus garden"), ("millions", "farm", "millions of years"),
    ("humans1", "farm", "humans existed"),
    # copy
    ("architect", "copy", "an architect"), ("zimbabwe", "copy", "Zimbabwe"), ("copied", "copy", "copied the idea"),
    ("office", "copy", "huge office block"), ("cools", "copy", "cools itself"), ("night", "copy", "night air"),
    ("chimneys", "copy", "tall chimneys"), ("instead", "copy", "instead of air conditioning"), ("aircon", "copy", "air conditioning"),
    # guess
    ("guess1", "guess", "guess in the comments"), ("comments", "guess", "comments"), ("howold", "guess", "how old"),
    ("africa", "guess", "South Africa"), ("still", "guess", "still live"), ("y34", "guess", "34,000"),
    ("yearsold", "guess", "years old"), ("fromwhen", "guess", "from when"), ("mammoths", "guess", "mammoths"),
    ("roamed", "guess", "roamed the Earth"),
    # end
    ("like", "end", "tap like"), ("engineers", "end", "tiny engineers"), ("send", "end", "send this"),
    ("someone", "end", "someone"), ("best", "end", "best builders"), ("bec", "end", "because"),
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
    cut = [["hook", 0.0], ["blind", A["built"] - 0.12], ["plan", A["without"] - 0.15], ["macro", A["build"] - 0.12],
           ["cut", A["lung"] - 0.12], ["nest", A["farm1"] - 0.25], ["city", A["copy"] - 0.1], ["karoo", A["guess"] - 0.1],
           ["steppe", A["fromwhen"] - 0.12], ["outro", A["end"] - 0.1]]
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
