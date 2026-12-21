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
    ("shook", "hook", "shook"), ("hood", "hook", "neighborhood"), ("with1", "hook", "with a machine"), ("small", "hook", "small enough"),
    ("pocket", "hook", "pocket"), ("andwhen", "hook", "and when"), ("police1", "hook", "police"), ("running", "hook", "running"),
    ("he1", "hook", "he was"), ("smashing", "hook", "smashing"), ("sledge1", "hook", "sledgehammer"),
    ("y1898", "machine", "1898"), ("andthe", "machine", "and the machine"), ("steam", "machine", "steam"), ("osc", "machine", "oscillator"),
    ("piston", "machine", "piston"), ("beating", "machine", "beating"), ("steady", "machine", "steady"), ("pace", "machine", "pace"),
    ("bolted", "machine", "bolted"), ("beam", "machine", "beam"), ("lab", "machine", "lab"),
    ("sways", "swing", "sways"), ("rhythm", "swing", "rhythm"), ("own", "swing", "own"), ("pushit", "swing", "push it"), ("intime", "swing", "in time"),
    ("each", "swing", "each"), ("adds", "swing", "adds"), ("last", "swing", "last"), ("like", "swing", "like"), ("swingw", "swing", "swing"),
    ("sped", "shake", "sped"), ("beat", "shake", "beat"), ("crept", "shake", "crept"), ("bldgs", "shake", "building's"), ("until", "shake", "until"),
    ("block", "shake", "block"), ("shook2", "shake", "shook"), ("people", "shake", "people"), ("streetw", "shake", "street"),
    ("grabbed", "smash", "grabbed"), ("sledge2", "smash", "sledgehammer"), ("and2", "smash", "and he"), ("told", "smash", "told"),
    ("police2", "smash", "police"), ("quake", "smash", "earthquake"),
    ("years", "claim", "Years"), ("claimed", "claim", "claimed"), ("bring", "claim", "bring down"), ("empire", "claim", "Empire"),
    ("story1", "truth", "story"), ("only", "truth", "only from"), ("decades", "truth", "decades"), ("andwhen2", "truth", "and when"),
    ("mythb", "truth", "MythBusters"), ("tuned", "truth", "tuned"), ("bridge1", "truth", "bridge"), ("y2006", "truth", "2006"),
    ("felt", "truth", "felt"), ("faraway", "truth", "far away"), ("yet", "truth", "yet"), ("never", "truth", "never cracked"),
    ("because", "truth", "because"), ("mostly", "truth", "mostly"), ("friction", "truth", "friction"),
    ("real1", "end", "real"), ("resonance", "end", "resonance"), ("but", "end", "but"), ("quake2", "end", "earthquake"), ("story2", "end", "story"), ("how", "end", "how"),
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
    cut = [["hookA", 0.0], ["hookB", A["shook"] - 0.05], ["hookC", A["with1"] - 0.06], ["hookD", A["andwhen"] - 0.1],
           ["hookE", A["he1"] - 0.14],
           ["est", A["machine"] - 0.15], ["cut", A["andthe"] - 0.12], ["bolt", A["bolted"] - 0.28],
           ["sway", A["swing"] - 0.12], ["swingS", A["each"] - 0.4],
           ["dial", A["shake"] - 0.12], ["block", A["until"] - 0.12],
           ["hammer", A["smash"] - 0.14], ["door", A["and2"] - 0.1],
           ["tower", A["claim"] - 0.12],
           ["paper", A["truth"] - 0.12], ["bridge", A["andwhen2"] - 0.12], ["hold", A["yet"] - 0.1], ["heat", A["because"] - 0.1],
           ["ret", A["end"] - 0.12]]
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
