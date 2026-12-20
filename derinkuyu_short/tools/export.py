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
    ("imagine", "hook", "Imagine"), ("discovering", "hook", "discovering"), ("entire", "hook", "entire city"),
    ("cityw", "hook", "city hidden"), ("hidden", "hook", "hidden"), ("beneath", "hook", "beneath"), ("feet", "hook", "feet"),
    ("because1", "hook", "because in"), ("y1963", "hook", "1963"), ("man", "hook", "a man in"), ("turkey", "hook", "Turkey"),
    ("knocked", "hook", "knocked"), ("downw", "hook", "down a wall"), ("wall", "hook", "wall"), ("basement", "hook", "basement"),
    ("found1", "hook", "found a tunnel"), ("tunnel1", "hook", "tunnel behind"), ("behind", "hook", "behind"),
    ("kept", "hook", "kept going"), ("going", "hook", "going down"), ("down2", "hook", "going down"),
    # city
    ("led", "city", "led into"), ("derin", "city", "Derinkuyu"), ("acity", "city", "a city carved"), ("carved", "city", "carved"),
    ("hand", "city", "by hand"), ("soft", "city", "soft"), ("volcanic", "city", "volcanic"), ("rock", "city", "rock"),
    ("m85", "city", "85 metres"), ("deep1", "city", "deep"), ("room", "city", "room for"), ("k20", "city", "20,000"),
    ("people1", "city", "people and"), ("animals", "city", "animals"),
    # why
    ("because2", "why", "Because for"), ("centuries", "why", "centuries"), ("whenever", "why", "whenever"),
    ("raiders1", "why", "raiders swept"), ("swept", "why", "swept"), ("across1", "why", "across this"), ("land", "why", "land"),
    ("whole1", "why", "the whole town"), ("vanish", "why", "vanish"), ("underground1", "why", "underground"),
    ("wait", "why", "wait there"), ("until1", "why", "until the"), ("danger", "why", "danger"), ("passed", "why", "passed"),
    # air
    ("but1", "air", "But that"), ("need", "air", "need"), ("airw", "air", "air"), ("cut", "air", "cut more"),
    ("fifty", "air", "50"), ("shafts1", "air", "shafts down"), ("surface", "air", "surface"), ("every", "air", "every floor"),
    ("floor", "air", "floor"), ("some", "air", "some went"), ("deep2", "air", "so deep"), ("reached", "air", "reached"),
    ("water", "air", "water"), ("became", "air", "became"), ("wells", "air", "wells"),
    # kitchen
    ("kitchens", "kitchen", "kitchens"), ("sat", "kitchen", "sat right"), ("under", "kitchen", "under those"),
    ("shafts2", "kitchen", "shafts"), ("smoke", "kitchen", "smoke"), ("ovens", "kitchen", "ovens"), ("rose", "kitchen", "rose"),
    ("upw", "kitchen", "up and"), ("outw", "kitchen", "out instead"), ("instead", "kitchen", "instead"),
    ("choking", "kitchen", "choking"), ("everyone", "kitchen", "everyone"),
    # doors
    ("if1", "doors", "And if"), ("raiders2", "doors", "raiders found"), ("found2", "doors", "found the"), ("wayin", "doors", "way in"),
    ("people2", "doors", "people rolled"), ("rolled", "doors", "rolled"), ("stone", "doors", "stone doors"),
    ("doorsw", "doors", "doors weighing"), ("weighing", "doors", "weighing"), ("half", "doors", "half a tonne"),
    ("tonne", "doors", "tonne"), ("across2", "doors", "across the tunnels"), ("tunnels2", "doors", "tunnels from"),
    ("inside", "doors", "inside"), ("and3", "doors", "and a long"), ("long1", "doors", "long tunnel"), ("said", "doors", "said"),
    ("lead", "doors", "lead all"), ("allway", "doors", "all the way"), ("another", "doors", "another"), ("city2", "doors", "underground city"),
    # end
    ("people3", "end", "People used"), ("used", "end", "used"), ("y1920", "end", "1920s"), ("then", "end", "and then"),
    ("forgotten", "end", "forgotten"), ("forty", "end", "40"), ("years", "end", "years"), ("whole2", "end", "a whole town"),
    ("walked", "end", "walked"), ("over", "end", "over it"), ("without", "end", "without"), ("knowing", "end", "knowing"),
    ("there", "end", "there"),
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
    cut = [["reveal", 0.0], ["y63", A["because1"] - 0.1], ["knock", A["man"] - 0.35], ["tunnel", A["found1"] - 0.25],
           ["dive", A["led"] - 0.3], ["carve", A["carved"] - 0.45], ["depth", A["m85"] - 0.5], ["crowd", A["room"] - 0.3],
           ["raid", A["because2"] - 0.25], ["hide", A["whole1"] - 0.3], ["wait", A["wait"] - 0.25],
           ["airq", A["but1"] - 0.2], ["shafts", A["cut"] - 0.25], ["well", A["some"] - 0.3],
           ["oven", A["kitchens"] - 0.35], ["smokeup", A["smoke"] - 0.2],
           ["intrude", A["if1"] - 0.2], ["door", A["people2"] - 0.35], ["seal", A["across2"] - 0.2],
           ["longt", A["and3"] - 0.3], ["aerial", A["lead"] - 0.2],
           ["leave", A["people3"] - 0.35], ["dark", A["forgotten"] - 0.2], ["years", A["forty"] - 0.45], ["land", A["walked"] - 0.4]]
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
