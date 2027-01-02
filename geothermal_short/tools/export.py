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
    skip = len(phrase.split("|")[0].split()) if "|" in phrase else 0      # "crack after |crack": the time of the word after the bar
    want = [_norm(w) for w in phrase.replace("|", "").split()]
    for s in b["sentences"]:
        ws = s["words"]
        for i in range(len(ws) - len(want) + 1):
            if [_norm(w[0]) for w in ws[i:i + len(want)]] == want:
                return round((ws[i + len(want) - 1][2] if end else ws[i + skip][1]) + off, 3)
    raise KeyError(f"{phrase!r} not in {beat}")


ANCHORS = [
    ("power1", "hook", "power"), ("engineers", "hook", "engineers"), ("mile", "hook", "mile"), ("underground", "hook", "underground."), ("then1", "hook", "Then"), ("turned1", "hook", "turned"), ("side1", "hook", "sideways."), ("why", "hook", "But why?"),
    ("deeper", "heat", "deeper"), ("hotter", "heat", "hotter"), ("nevada", "heat", "Nevada"), ("desert", "heat", "desert,"), ("its", "heat", "it's"), ("baking", "heat", "baking"), ("dayn", "heat", "day and night."), ("night", "heat", "night."),
    ("water1", "idea", "water"), ("down1", "idea", "down"), ("came", "idea", "came"), ("hot1", "idea", "hot,"), ("youd", "idea", "you'd"), ("never", "idea", "never"), ("sun", "idea", "sun"), ("wind", "idea", "wind."),
    ("rock1", "solid", "this rock"), ("solid1", "solid", "solid,"), ("nowhere", "solid", "nowhere"), ("until", "solid", "until"), ("pump", "solid", "pump"), ("crack1", "solid", "crack"), ("andsend", "solid", "and send"), ("sand", "solid", "sand"), ("hold", "solid", "hold"), ("open1", "solid", "open."),
    ("straight1", "straight", "straight"), ("few", "straight", "few"), ("sorock", "straight", "so the rock"), ("loses", "straight", "loses"), ("heat1", "straight", "heat."),
    ("thats", "sideways", "that's why"), ("turned2", "sideways", "turned"), ("side2", "sideways", "sideways,"), ("because", "sideways", "because"), ("flat", "sideways", "flat"), ("canopen", "sideways", "can open"), ("cr1", "sideways", "open |crack"), ("cr2", "sideways", "crack after |crack after crack,"), ("cr3", "sideways", "crack, like"), ("like", "sideways", "like"), ("fins", "sideways", "fins"), ("radiator1", "sideways", "radiator."),
    ("second1", "pair", "second"), ("catches", "pair", "catches"), ("once", "pair", "once"), ("through", "pair", "through,"), ("brings", "pair", "brings"), ("hot2", "pair", "hot."),
    ("thats3", "turbine", "That's still"), ("cool3", "turbine", "cool"), ("steam", "turbine", "steam"), ("turb1", "turbine", "turbine, so"), ("soit", "turbine", "so it"), ("second2", "turbine", "second"), ("boils", "turbine", "boils"), ("andthat", "turbine", "and that"), ("spins", "turbine", "spins"), ("whilew", "turbine", "while the"), ("back3", "turbine", "back"), ("down3", "turbine", "down."),
    ("butrock", "cool", "But rock"), ("slowly", "cool", "slowly,"), ("soyear", "cool", "so year"), ("cooldown", "cool", "cool down,"), ("andthats", "cool", "and that's"), ("newest", "cool", "newest"), ("longer1", "cool", "longer,"), ("morecr", "cool", "more cracks"), ("moreroom", "cool", "more room"), ("between", "cool", "between"),
    ("drilling", "end", "drilling"), ("utah1", "end", "Utah"), ("now1", "end", "now,"), ("forthe", "end", "for the"), ("reason", "end", "reason:"),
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
    cut = [["hall", 0.0], ["rig", A["engineers"] - .06], ["dive", A["engineers"] + .98], ["bit", A["then1"] - .10], ["ell", A["why"] - .10],
           ["warm", A["heat"] - .08], ["oven", A["its"] - .10], ["daynight", A["dayn"] - .06],
           ["idea", A["idea"] - .08], ["never", A["youd"] - .08],
           ["solid1", A["solid"] - .08], ["crack", A["until"] - .06], ["sand", A["andsend"] - .06],
           ["straight1", A["straight"] - .08], ["chill", A["sorock"] - .08], ["turn", A["sideways"] - .08], ["lie", A["because"] - .08], ["fins", A["canopen"] - .10], ["radiator", A["like"] + .06],
           ["pair1", A["pair"] - .08], ["squeeze", A["once"] - .08], ["uphot", A["brings"] - .14],
           ["gauge", A["turbine"] - .08], ["boil", A["soit"] - .08], ["spin", A["andthat"] - .08], ["down", A["whilew"] - .08],
           ["slow", A["cool"] - .08], ["longer", A["andthats"] - .08], ["more", A["morecr"] - .20],
           ["utah", A["end"] - .08], ["last", A["forthe"] - .08]]
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def crack_times(A: dict) -> list[float]:
    """when each of the 14 cracks of the level well opens, by its place along the well: one after another from the far end back, in step with the words"""
    out = [0.0] * 14
    for t0, step, who in ((A["canopen"], .085, [13]), (A["cr1"], .085, [12, 11, 10]), (A["cr2"], .085, [9, 8, 7, 6, 5]), (A["cr3"], .07, [4, 3, 2, 1, 0])):
        for j, i in enumerate(who):
            out[i] = round(t0 - .06 + j * step, 3)
    return out


def cues(A: dict) -> list[list]:
    """[t, sound, dB, seed] for everything the scene does on its own clock (more in tools/sfx.py)."""
    return []


def export() -> dict:
    tm = json.loads(TIMINGS.read_text())
    A = anchors(tm)
    data = {
        "scene": style.SCENE, "fps": style.FPS, "frames": tm["frames"], "duration": tm["duration"],
        "palette": style.PALETTE, "anchors": A, "cracks": crack_times(A),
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
