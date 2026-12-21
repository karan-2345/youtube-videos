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
    ("internet", "hook", "internet"), ("fungi", "hook", "made of fungi"), ("under", "hook", "under every"),
    ("step", "hook", "step"), ("forest1", "hook", "forest"), ("trees1", "hook", "the trees are"),
    ("wired", "hook", "wired"), ("pass", "hook", "pass"), ("food1", "hook", "food"), ("warnings1", "hook", "warnings"),
    # threads
    ("thr", "threads", "threads"), ("thinner", "threads", "thinner"), ("hair", "threads", "hair"),
    ("spoon", "threads", "spoonful"), ("hundreds", "threads", "hundreds"), ("meters", "threads", "meters"),
    # trade
    ("deal", "trade", "trade"), ("brings", "trade", "brings"), ("water", "trade", "water"),
    ("nutrients", "trade", "nutrients"), ("pays", "trade", "pays"), ("sugar", "trade", "sugar"),
    ("fifth", "trade", "a fifth"), ("food2", "trade", "food it makes"),
    # web
    ("grab", "web", "grab"), ("many", "web", "many trees"), ("linking", "web", "linking"),
    ("www", "web", "Wood Wide Web"), ("canada", "web", "in one Canadian"), ("giant", "web", "a single old giant"),
    ("wired2", "web", "was wired"), ("n47", "web", "47"), ("others", "web", "other trees"),
    # carbon
    ("fed", "carbon", "fed"), ("birch", "carbon", "birch"), ("traceable", "carbon", "traceable"),
    ("some", "carbon", "some turned up"), ("firnext", "carbon", "fir next door"), ("more", "carbon", "even more"),
    ("shade", "carbon", "shade"),
    # warn
    ("cater", "warn", "caterpillars"), ("chewed", "warn", "chewed"), ("pine", "warn", "the pine seedlings"),
    ("joined", "warn", "joined"), ("switched", "warn", "switched on"), ("defenses", "warn", "defenses"),
    ("asif", "warn", "as if"), ("warned", "warn", "warned"),
    # doubt
    ("seen", "doubt", "seen in seedlings"), ("pots", "doubt", "pots"), ("argue", "doubt", "argue"),
    ("big", "doubt", "big trees"), ("wild", "doubt", "wild"),
    # end
    ("still", "end", "Still"), ("real", "end", "real"), ("nexttime", "end", "so the next"), ("walk", "end", "walk"),
    ("remember", "end", "remember"),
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
    cut = [["hook", 0.0], ["hair", A["threads"] - 0.2], ["spoon", A["spoon"] - 0.45], ["root", A["trade"] - 0.15],
           ["fifth", A["sugar_e"] + 0.15], ["grab", A["web"] - 0.15], ["plot", A["canada"] - 0.35],
           ["birch", A["carbon"] - 0.2], ["fir", A["some"] - 0.3], ["bugs", A["warn"] - 0.2],
           ["pot", A["pine"] - 0.3], ["pots", A["doubt"] - 0.15], ["wild", A["argue"] - 1.1],
           ["real", A["end"] - 0.15], ["walk", A["nexttime"] - 0.2]]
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
