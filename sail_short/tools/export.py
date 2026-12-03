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
    ("lasers", "hook", "Lasers"), ("push0", "hook", "push this"), ("stars0", "hook", "stars"), ("p75a", "hook", "75%"),
    ("they0", "hook", "they start"), ("pulling", "hook", "pulling"), ("back0", "hook", "back"),
    # plan
    ("idea", "plan", "idea"), ("real", "plan", "real"), ("starshot", "plan", "Breakthrough"), ("beam0", "plan", "beam"),
    ("hundred", "plan", "hundred"), ("gigawatts", "plan", "gigawatts"), ("atsail", "plan", "at a sail"),
    ("weighs", "plan", "weighs"), ("gram", "plan", "gram"), ("reach", "plan", "to reach"), ("nearest", "plan", "nearest star"),
    ("twenty", "plan", "twenty years"),
    # redshift
    ("faster", "redshift", "faster"), ("away", "redshift", "away"), ("wave", "redshift", "each wave"),
    ("stretched", "redshift", "stretched"), ("redder", "redshift", "redder"), ("weaker", "redshift", "weaker"),
    ("p75b", "redshift", "75%"), ("samel", "redshift", "same lasers"), ("seven", "redshift", "seven"), ("gently", "redshift", "gently"),
    # scatter
    ("strange", "scatter", "strange"), ("nosail", "scatter", "no sail"), ("perfect1", "scatter", "perfect mirror"),
    ("little", "scatter", "little light"), ("scattered1", "scatter", "scattered off"), ("every", "scatter", "every direction"),
    ("helps", "scatter", "helps"), ("too1", "scatter", "too"),
    # sweep
    ("near", "sweep", "near light"), ("swept", "sweep", "swept"), ("like", "sweep", "like a ball"), ("ball", "sweep", "ball"),
    ("tossed", "sweep", "tossed"), ("sideways", "sweep", "sideways"), ("train", "sweep", "speeding train"),
    ("above", "sweep", "so above"), ("p75c", "sweep", "75% it"), ("leaves", "sweep", "leaves"), ("heading", "sweep", "heading forward"),
    ("small", "sweep", "small kick"), ("kick", "sweep", "kick"), ("backward", "sweep", "backward"),
    # fight
    ("stillsp", "fight", "still speeds"), ("mirrorpart", "fight", "mirror part"), ("winning", "fight", "winning"),
    ("butsame", "fight", "but the same"), ("pushing", "fight", "pushing"), ("pulling2", "fight", "pulling at"),
    ("fighting", "fight", "fighting"), ("itself", "fight", "itself"),
    # mirror (the beat is "mirror": no anchor may be called that)
    ("best", "mirror", "best sail"), ("perfect2", "mirror", "perfect mirror"), ("allof", "mirror", "all of"),
    ("pushes", "mirror", "pushes"), ("supposed2", "mirror", "supposed to"),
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
    cut = [["hook", 0.0], ["array", A["plan"] - 0.12], ["arraywide", A["beam0"] - 0.1], ["launch", A["atsail"] - 0.12], ["star", A["reach"] - 0.18],
           ["sailview", A["redshift"] - 0.15], ["scatter", A["scatter"] - 0.15], ["sweep1", A["sweep"] - 0.12],
           ["train", A["like"] - 0.1], ["sweep2", A["above"] - 0.12], ["fight", A["fight"] - 0.15],
           ["perfect", A["mirror"] - 0.15]]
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
