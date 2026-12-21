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
    ("legend", "hook", "Legend"), ("slice", "hook", "slice"), ("silk", "hook", "silk"), ("midair", "hook", "mid-air"),
    ("but1", "hook", "but"), ("y1750", "hook", "1750"), ("recipe1", "hook", "recipe"), ("simply", "hook", "simply"),
    ("stopped", "hook", "stopped"), ("working", "hook", "working"), ("andfor", "hook", "and for"),
    ("twohundred", "hook", "two hundred"), ("nobody", "hook", "nobody"), ("knew", "hook", "knew"), ("why1", "hook", "why"),
    # india
    ("indiaw", "india", "India"), ("smiths1", "india", "smiths"), ("sealed", "india", "sealed"), ("iron1", "india", "iron and"),
    ("leaves", "india", "leaves"), ("clay", "india", "clay pots"), ("fired", "india", "fired"), ("iron2", "india", "the iron"),
    ("drank", "india", "drank up"), ("carbon", "india", "carbon"), ("melted", "india", "melted"), ("cakes1", "india", "cakes"),
    ("steel1", "india", "of steel"),
    # forge
    ("persia", "forge", "Persia"), ("syria", "forge", "Syria"), ("smiths2", "forge", "swordsmiths"), ("hammered", "forge", "hammered"),
    ("days", "forge", "days"), ("andwhen", "forge", "and when"), ("blade1", "forge", "the blade"), ("washed", "forge", "washed"),
    ("acid", "forge", "acid"), ("pattern1", "forge", "a pattern"), ("flowing", "forge", "flowing"), ("water1", "forge", "water"),
    ("appeared", "forge", "appeared"),
    # why
    ("ripples", "why", "ripples"), ("bands1", "why", "bands"), ("tiny", "why", "tiny"), ("crystals1", "why", "crystals"),
    ("softer", "why", "softer"), ("which", "why", "which"), ("edge1", "why", "edge"), ("sharp", "why", "sharp"),
    ("without", "why", "without"), ("brittle", "why", "brittle"),
    # found
    ("michael", "found", "Michael"), ("faraday", "found", "Faraday"), ("tried", "found", "tried"), ("failed", "found", "failed"),
    ("until", "found", "until"), ("nineties", "found", "1990s"), ("metall", "found", "metallurgist"),
    ("smith3", "found", "blacksmith"), ("foundw", "found", "found the"), ("missing", "found", "missing"),
    ("ingredient", "found", "ingredient"), ("hiding", "found", "hiding"), ("indian", "found", "Indian ore"), ("ore1", "found", "ore"),
    # trace
    ("ore2", "trace", "ore held"), ("tracew", "trace", "trace"), ("metal", "trace", "metal called"), ("vanadium", "trace", "vanadium"),
    ("little", "trace", "as little"), ("grain", "trace", "grain"), ("rice", "trace", "rice"), ("persword", "trace", "per sword"),
    ("every", "trace", "every round"), ("hammering", "trace", "hammering"), ("gathered", "trace", "gathered"),
    ("crystals2", "trace", "the crystals"), ("bands2", "trace", "into bands"),
    # mines
    ("minesw", "mines", "mines"), ("likely", "mines", "most likely"), ("ranout", "mines", "ran out"),
    ("smiths4", "mines", "the smiths"), ("kept", "mines", "kept"), ("recipe2", "mines", "their recipe"), ("lost", "mines", "lost"),
    ("secret", "mines", "secret"), ("never", "mines", "never knew"), ("had", "mines", "had"),
    # finale
    ("surviving", "finale", "surviving"), ("swords3", "finale", "swords still"), ("frozen", "finale", "frozen"),
    ("water3", "finale", "water and"), ("legend2", "finale", "legend"), ("lives", "finale", "lives on"),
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
    cut = [["scarf", 0.0], ["drain", A["but1"] - 0.12], ["years", A["andfor"] - 0.12],
           ["crucible", A["india"] - 0.1], ["fire", A["fired"] - 0.22],
           ["map", A["forge"] - 0.12], ["anvil", A["smiths2"] - 0.12], ["etch", A["andwhen"] - 0.1],
           ["micro", A["why"] - 0.1], ["flex", A["which"] - 0.12],
           ["faraday", A["found"] - 0.12], ["duo", A["until"] - 0.1], ["ore", A["foundw"] - 0.08],
           ["rice", A["little"] - 0.15], ["bands", A["every"] - 0.12],
           ["mine", A["mines"] - 0.1], ["lost", A["smiths4"] - 0.15], ["finale", A["finale"] - 0.1]]
    return {"cuts": [[n, round(t, 4)] for n, t in cut]}


def cues(A: dict) -> list[list]:
    """[t, sound, dB, seed] for everything the scene does on its own clock (more in tools/sfx.py).
    hammer: the blows on the anvil (the scene swings the hammer and throws sparks on these);
    pulse: the heat-and-hammer rounds inside the steel (the crystals step toward the bands on these)."""
    c = []
    a0 = A["smiths2"] - 0.12
    blows = [a0 + 0.24, A["hammered"], A["hammered"] + 0.44, A["hammered"] + 0.88, A["days"], A["days"] + 0.43]
    for i, b in enumerate(blows):
        c.append([b, "hammer", -2.0 if i in (1, 4) else -4.0, i])
    for i, p in enumerate([A["every"], A["hammering"], (A["hammering"] + A["bands2"]) / 2 + 0.02, A["bands2"]]):
        c.append([p, "pulse", -6.0, i])
    return c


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
