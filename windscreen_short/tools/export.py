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
    ("pilot", "hook", "pilot"), ("sucked", "hook", "sucked"), ("out0", "hook", "out"), ("cockpit", "hook", "cockpit"), ("window0", "hook", "window"), ("height", "hook", "17,000"), ("lived", "hook", "lived"), ("because0", "hook", "because"), ("crew0", "hook", "crew"), ("held0", "hook", "held"), ("legs0", "hook", "legs"),
    ("climbing", "bang", "climbing"), ("windscreen", "bang", "windscreen"), ("blew", "bang", "blew"), ("off0", "bang", "off"), ("and1", "bang", "and"), ("rushing", "bang", "rushing"), ("hit", "bang", "hit"), ("over2", "bang", "over"), ("tons", "bang", "two"),
    ("threw", "roof", "threw"), ("onto", "roof", "onto"), ("roof1", "roof", "roof"), ("into1", "roof", "into"), ("freezing", "roof", "freezing"), ("mph", "roof", "300-mile-an-hour"), ("wind", "roof", "wind"), ("where1", "roof", "where"), ("focus", "roof", "focus"), ("breathing", "roof", "breathing"), ("until1", "roof", "until"), ("blacked", "roof", "blacked"),
    ("legs1", "hold", "legs"), ("caught", "hold", "caught"), ("controls", "hold", "controls"), ("so1", "hold", "so"), ("ran", "hold", "ran"), ("grabbed", "hold", "grabbed"), ("held1", "hold", "held"), ("even", "hold", "even"), ("arms", "hold", "arms"), ("frostbite", "hold", "frostbite"),
    ("sure", "dead", "sure"), ("dead1", "dead", "dead"), ("but1", "dead", "but"), ("letgo", "dead", "let"), ("and2", "dead", "and"), ("landing1", "dead", "landing"), ("legs2", "dead", "legs"), ("kick", "dead", "kick"),
    ("come", "why", "come"), ("many", "why", "Many"), ("fitted1", "why", "fitted"), ("inside", "why", "inside"), ("so2", "why", "so the"), ("pushes", "why", "pushes"), ("tighter", "why", "tighter"), ("frame", "why", "frame"), ("but2", "why", "but"), ("outside1", "why", "outside"), ("so3", "why", "so only"), ("bolts1", "why", "bolts"), ("heldin", "why", "held"),
    ("hours", "bolts", "27"), ("mechanic", "bolts", "mechanic"), ("matched", "bolts", "matched"), ("oldone", "bolts", "old"), ("byeye", "bolts", "by"), ("bad", "bolts", "bad"), ("so4", "bolts", "so"), ("n84", "bolts", "84"), ("n90", "bolts", "90"), ("thin", "bolts", "thin"), ("threads", "bolts", "threads"), ("grip", "bolts", "grip"),
    ("landed", "end", "landed"), ("still1", "end", "still"), ("outside2", "end", "outside"), ("and3", "end", "and"), ("flying", "end", "flying"), ("five", "end", "five"), ("which", "end", "which"), ("hear", "end", "hear"),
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
    cut = [["hook", 0.0], ["legs", A["because0"] - 0.10], ["seat", A["bang"] - 0.14], ["blowout", A["blew"] - 0.10], ["rush", A["and1"] - 0.08], ["yank", A["hit"] - 0.10],
           ["roofer", A["roof"] - 0.12], ["wind", A["into1"] - 0.08], ["breathe", A["where1"] - 0.08], ["black", A["until1"] - 0.08],
           ["caught", A["hold"] - 0.12], ["run", A["so1"] - 0.10], ["frost", A["even"] - 0.10], ["sill", A["dead"] - 0.12], ["grip", A["but1"] - 0.10], ["kick", A["and2"] - 0.08],
           ["gap", A["why"] - 0.12], ["plug", A["many"] - 0.14], ["bolted", A["but2"] - 0.12], ["mech", A["bolts"] - 0.12], ["match", A["matched"] - 0.10], ["count", A["so4"] - 0.10], ["thread", A["thin"] - 0.30],
           ["landing", A["end"] - 0.12], ["again", A["and3"] - 0.12], ["last", A["which"] - 0.12]]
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
