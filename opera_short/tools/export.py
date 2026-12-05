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
    ("sydney", "hook", "Sydney"), ("meant", "hook", "meant"), ("four", "hook", "four years"), ("cost1", "hook", "cost seven"),
    ("seven", "hook", "seven"), ("dollars1", "hook", "dollars"), ("but1", "hook", "but it"), ("fourteen", "hook", "fourteen"),
    ("cost2", "hook", "cost over"), ("hundred", "hook", "hundred"), ("million2", "hook", "hundred million"),
    ("because1", "hook", "because nobody"), ("nobody", "hook", "nobody"), ("earth", "hook", "Earth"),
    ("knew1", "hook", "knew how to build"), ("roof1", "hook", "its roof"),
    ("y1957", "sketch", "1957"), ("young", "sketch", "young"), ("danish", "sketch", "Danish"), ("architect", "sketch", "architect"),
    ("jorn", "sketch", "Jørn"), ("utzon1", "sketch", "Utzon"), ("won", "sketch", "won"), ("contest", "sketch", "contest"),
    ("loose", "sketch", "loose"), ("sketches", "sketch", "sketches"), ("white", "sketch", "white sails"), ("sails", "sketch", "sails"),
    ("and2", "sketch", "and Sydney"), ("started", "sketch", "started building"), ("before", "sketch", "before"),
    ("hold", "sketch", "hold them"), ("up", "sketch", "them up"),
    ("every1", "fail", "every curve"), ("curve1", "fail", "curve was"), ("different", "fail", "different"), ("each", "fail", "each sail"),
    ("giant1", "fail", "giant mould"), ("mould", "fail", "mould"), ("so3", "fail", "so the engineers"), ("engineers", "fail", "engineers"),
    ("tried", "fail", "tried"), ("twelve", "fail", "twelve"), ("shapes", "fail", "shapes"), ("years2", "fail", "for years"),
    ("every2", "fail", "every one"), ("failed", "fail", "failed"),
    ("then", "sphere", "Then"), ("utzon2", "sphere", "Utzon realised"), ("realised", "sphere", "realised"), ("shell", "sphere", "every shell"),
    ("cut", "sphere", "cut"), ("one1", "sphere", "one and"), ("same", "sphere", "same"), ("giant2", "sphere", "giant sphere"),
    ("sphereW", "sphere", "sphere like"), ("like", "sphere", "like pieces"), ("peel", "sphere", "peel"), ("orange", "sphere", "orange"),
    ("share", "build", "share"), ("curve2", "build", "one curve"), ("roof2", "build", "the roof"), ("built", "build", "built"),
    ("repeating", "build", "repeating"), ("pieces2", "build", "repeating pieces"), ("cast", "build", "cast"), ("ground", "build", "ground"),
    ("lifted", "build", "lifted"), ("place", "build", "place"), ("covered", "build", "covered"), ("million3", "build", "million tiles"),
    ("tiles", "build", "tiles"),
    ("bills", "quit", "bills"), ("growing", "quit", "growing"), ("y1966", "quit", "1966"), ("government", "quit", "new government"),
    ("stopped", "quit", "stopped"), ("paying", "quit", "paying"), ("utzon3", "quit", "Utzon quit"), ("quitW", "quit", "quit"),
    ("left", "quit", "left"), ("australia", "quit", "Australia"), ("never1", "quit", "never saw"), ("masterpiece", "quit", "masterpiece"),
    ("finished", "quit", "finished"),
    ("worth", "finale", "worth"), ("fourteen2", "finale", "fourteen"), ("hundred2", "finale", "hundred"), ("dollars2", "finale", "dollars"),
    ("tell", "finale", "Tell"), ("comments", "finale", "comments"), ("send", "finale", "send"), ("someone", "finale", "someone"),
    ("noticed", "finale", "noticed"), ("sphereEnd", "finale", "the sphere"),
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
    cut = [["hookA", 0.0], ["hookB", A["but1"] - 0.12], ["hookC", A["because1"] - 0.15],
           ["desk", A["sketch"] - 0.2], ["paper", A["won"] - 0.12], ["site", A["and2"] - 0.15],
           ["curves", A["fail"] - 0.15], ["twelve", A["so3"] - 0.1],
           ["glow", A["sphere"] - 0.2], ["orange", A["like"] - 0.15],
           ["assemble", A["build"] - 0.2], ["yard", A["cast"] - 0.25], ["tiling", A["covered"] - 0.2],
           ["bills", A["quit"] - 0.2], ["stop", A["government"] - 0.45], ["leave", A["utzon3"] - 0.12], ["opened", A["never1"] - 0.2],
           ["finale", A["finale"] - 0.2]]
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
