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
    want = [_norm(w) for w in phrase.split()]
    for s in b["sentences"]:
        ws = s["words"]
        for i in range(len(ws) - len(want) + 1):
            if [_norm(w[0]) for w in ws[i:i + len(want)]] == want:
                return round((ws[i + len(want) - 1][2] if end else ws[i][1]) + off, 3)
    raise KeyError(f"{phrase!r} not in {beat}")


ANCHORS = [
    ("seen", "hook", "seen"), ("hundred", "hook", "hundred"), ("foryou", "hook", "this one"), ("because1", "hook", "because"), ("sends", "hook", "sends"), ("uphill", "hook", "uphill"),
    ("nomotor1", "hook", "no motor"), ("novalves", "hook", "no valves"), ("nobang1", "hook", "no bang"), ("justby", "hook", "just by"), ("turning1", "hook", "turning"),
    ("stream1", "wheel", "stream"), ("bucketsw", "wheel", "buckets"), ("but1", "wheel", "but they"), ("never1", "wheel", "never"), ("higher1", "wheel", "higher"), ("itself", "wheel", "itself"),
    ("in1746", "mouth", "1746"), ("andreas", "mouth", "Andreas"), ("swaps", "mouth", "swaps"), ("pipe1", "mouth", "pipe"), ("every1", "mouth", "every turn"), ("mouth1", "mouth", "mouth"), ("swallows", "mouth", "swallows"), ("somewater", "mouth", "some water"), ("someair", "mouth", "some air"),
    ("keeps", "walk", "keeps"), ("bottom", "walk", "bottom"), ("so1", "walk", "so the"), ("walks", "walk", "walks"), ("along1", "walk", "along"),
    ("climbing1", "weak", "climbing"), ("pushes1", "weak", "pushes"), ("oneloop", "weak", "and one"), ("hold1", "weak", "hold"), ("ashigh", "weak", "as high"), ("tall", "weak", "tall"), ("before1", "weak", "before"), ("spills", "weak", "spills"), ("over", "weak", "over"), ("backwards", "weak", "backwards"),
    ("winds", "more", "winds"), ("inside1", "more", "inside"), ("another2", "more", "another and"), ("because2", "more", "because"), ("trapped", "more", "trapped"), ("passes", "more", "passes"), ("along2", "more", "along"), ("little", "more", "the little"), ("addup", "more", "add up"),
    ("pressure1", "small", "pressure"), ("squeezes", "small", "squeezes"), ("smaller1", "small", "smaller and"), ("smaller2", "small", "smaller so"), ("so2", "small", "so the"), ("shrink1", "small", "shrink"), ("and2", "small", "and the"), ("becomes", "small", "becomes"), ("spiral1", "small", "spiral"),
    ("spins1", "twist", "spins"), ("doesnt", "twist", "doesn't"), ("so3", "twist", "so the"), ("twist1", "twist", "twist"), ("shut", "twist", "shut"), ("until1", "twist", "until"), ("sleeve1", "twist", "sleeve"), ("lets", "twist", "lets"), ("freely", "twist", "freely"),
    ("helps", "lift", "helps"), ("bubbles1", "lift", "bubbles"), ("lighter", "lift", "lighter"), ("so4", "lift", "so it"), ("higher2", "lift", "higher"), ("still", "lift", "still"),
    ("fills1", "end", "fills"), ("also", "end", "it also"), ("turns1", "end", "turns"), ("and3", "end", "and nearly"), ("nearly", "end", "nearly"), ("later", "end", "later"), ("farmers", "end", "farmers"), ("to1", "end", "to lift"), ("twenty1", "end", "twenty"), ("so5", "end", "so it's"), ("worth", "end", "worth"),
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
    cut = [["rams", 0.0], ["climb", A["because1"] - .10], ["nomotor", A["nomotor1"] - .12], ["novalve", A["novalves"] - .12], ["nobang", A["nobang1"] - .12], ["turning", A["justby"] - .12],
           ["buckets", A["wheel"] - .10], ["never", A["but1"] - .10], ["swap", A["mouth"] - .16], ["gulp", A["every1"] - .12], ["walking", A["walk"] - .10],
           ["push", A["weak"] - .10], ["hold", A["oneloop"] - .08], ["spill", A["before1"] - .10], ["wind", A["more"] - .10], ["pass", A["because2"] - .10], ["stack", A["little"] - .10],
           ["squeeze", A["small"] - .10], ["shrink", A["so2"] - .10], ["spiral", A["and2"] - .10], ["spins", A["twist"] - .10], ["wring", A["so3"] - .10], ["sleeve", A["until1"] - .10], ["free", A["lets"] - .10],
           ["bubbles", A["lift"] - .10], ["top", A["so4"] - .10], ["fills", A["end"] - .10], ["pays", A["also"] - .08], ["farm", A["and3"] - .10], ["twenty", A["to1"] - .10], ["look", A["so5"] - .10]]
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
