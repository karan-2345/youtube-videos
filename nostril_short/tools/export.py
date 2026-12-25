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
    ("one0", "hook", "One of"), ("nostrils", "hook", "nostrils"), ("blocked", "hook", "blocked"), ("now", "hook", "now"), ("and0", "hook", "and your"), ("brain0", "hook", "brain"), ("purpose", "hook", "purpose"),
    ("press1", "test", "Press"), ("shut", "test", "shut"), ("breathe1", "test", "breathe in"), ("then1", "test", "then"), ("other1", "test", "other"), ("because1", "test", "because"), ("oneside", "test", "one side is"), ("harder", "test", "harder"), ("through", "test", "through"),
    ("snot", "folds", "snot"), ("inside", "folds", "inside"), ("nose1", "folds", "nose"), ("soft", "folds", "soft"), ("folds1", "folds", "folds"), ("packed", "folds", "packed"), ("veins1", "folds", "veins"), ("fill", "folds", "fill"), ("blood1", "folds", "blood"),
    ("brain1", "swell", "brain"), ("tells", "swell", "tells"), ("veins2", "swell", "veins"), ("side2", "swell", "side"), ("relax", "swell", "relax"), ("blood2", "swell", "blood"), ("pours", "swell", "pours"), ("and2", "swell", "and"), ("fold2", "swell", "fold"), ("swells", "swell", "swells"), ("barely", "swell", "barely"), ("air1", "swell", "air"),
    ("every", "swap", "every"), ("hours", "swap", "hours"), ("switches", "swap", "switches"), ("sides", "swap", "sides"), ("and3", "swap", "and"), ("doing", "swap", "doing"), ("whole", "swap", "whole"), ("life1", "swap", "life"),
    ("think", "job", "think"), ("nose2", "job", "nose"), ("clean", "job", "clean"), ("warm", "job", "warm"), ("wet1", "job", "wet"), ("ten", "job", "10,000"), ("day", "job", "day"), ("enough", "job", "enough"), ("seven", "job", "700"), ("balloons", "job", "balloons"),
    ("air2", "dry", "air"), ("dries", "dry", "dries"), ("side3", "dry", "side"), ("working", "dry", "working"), ("until1", "dry", "until"), ("hairs", "dry", "hairs"), ("sweep", "dry", "sweep"), ("dust", "dry", "dust"), ("germs", "dry", "germs"), ("slow1", "dry", "slow"), ("down1", "dry", "down"),
    ("closes", "rest", "closes"), ("rests", "rest", "rests"), ("wet2", "rest", "wet"), ("while1", "rest", "while"), ("other2", "rest", "other"), ("over1", "rest", "over"),
    ("smells", "smell", "smell"), ("because2", "smell", "because"), ("scents", "smell", "scents"), ("fast", "smell", "fast"), ("while2", "smell", "while"), ("slow2", "smell", "slow"),
    ("cold", "bed", "cold"), ("night", "bed", "night"), ("roll", "bed", "roll"), ("over2", "bed", "over"), ("because3", "bed", "because"), ("nostril", "bed", "nostril"), ("pillow", "bed", "pillow"), ("usually", "bed", "usually"), ("blocks", "bed", "blocks"),
    ("nose3", "end", "nose"), ("broken", "end", "broken"), ("changing", "end", "changing"), ("shifts", "end", "shifts"), ("because4", "end", "because"),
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
    cut = [["face", 0.0], ["brain", A["and0"] - 0.08], ["press1", A["press1"] - 0.14], ["press2", A["then1"] - 0.10], ["harder", A["oneside"] - 0.10],
           ["dive", A["folds"] - 0.12], ["tunnel", A["inside"] - 0.06], ["veins", A["packed"] - 0.08], ["signal", A["swell"] - 0.12], ["flood", A["relax"] - 0.36],
           ["swellup", A["and2"] - 0.02], ["swapit", A["swap"] - 0.12], ["ages", A["and3"] - 0.06], ["work", A["job"] - 0.12], ["party", A["ten"] - 0.06],
           ["drying", A["dry"] - 0.12], ["cilia", A["until1"] - 0.06], ["resting", A["rest"] - 0.12], ["soak", A["rests"] - 0.08], ["over", A["while1"] - 0.08],
           ["scent", A["smell"] - 0.12], ["scent2", A["while2"] - 0.08], ["bedtime", A["bed"] - 0.12], ["lownose", A["because3"] - 0.06], ["last", A["end"] - 0.12]]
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
