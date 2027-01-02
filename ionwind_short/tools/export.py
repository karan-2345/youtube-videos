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
    ("plane0", "hook", "plane"), ("fly0", "hook", "fly"), ("without", "hook", "without"), ("propeller", "hook", "propeller"), ("ora", "hook", "or a"), ("conv0", "hook", "conventional"), ("jet0", "hook", "jet engine."), ("so0", "hook", "So what's"), ("pushing", "hook", "pushing"), ("forward0", "hook", "forward?"),
    ("spinning", "air", "spinning"), ("blades", "air", "blades"), ("throw1", "air", "throw air"), ("back1", "air", "backwards,"), ("andthat", "air", "and that"), ("pushes1", "air", "pushes"), ("fwd1", "air", "forwards,"), ("first", "air", "first problem"), ("nothing", "air", "nothing"), ("spins", "air", "spins."), ("electricity", "air", "Electricity"), ("pulls1", "air", "pulls"), ("charge1", "air", "charge."),
    ("no", "charge", "no charge,"), ("second", "charge", "second"), ("engineers", "charge", "engineers"), ("mit", "charge", "MIT"), ("put", "charge", "put"), ("v40", "charge", "40,000"), ("thin", "charge", "thin"), ("wider", "charge", "wider"), ("strip1", "charge", "strip,"), ("strong", "charge", "and the strong"), ("field", "charge", "field"), ("slams", "charge", "slams"), ("electrons", "charge", "electrons"), ("into1", "charge", "into air"), ("knocks", "charge", "knocks"), ("more1", "charge", "more"), ("leaves", "charge", "and leaves"), ("ions1", "charge", "ions"), ("behind", "charge", "behind."),
    ("third", "wind", "third"), ("few", "wind", "few"), ("move", "wind", "move"), ("thestrip", "wind", "The strip"), ("negative", "wind", "negative,"), ("pulls2", "wind", "pulls them"), ("across", "wind", "across,"), ("onway", "wind", "and on"), ("bumps", "wind", "bumps"), ("millions", "wind", "millions"), ("until", "wind", "until"), ("all", "wind", "all that"), ("flows", "wind", "flows"), ("back2", "wind", "backwards."), ("thisis", "wind", "This is"), ("ionic", "wind", "ionic"), ("andit", "wind", "and it"), ("pushes2", "wind", "pushes"), ("fwd2", "wind", "forwards."),
    ("harder", "light", "harder"), ("can", "light", "can of"), ("soda", "light", "soda"), ("last", "light", "last problem"), ("weight", "light", "weight."), ("wings", "light", "The wings"), ("lifting", "light", "lifting,"), ("rows", "light", "rows"), ("hang", "light", "hang"), ("nose", "light", "and the"), ("holds", "light", "holds"), ("batteries", "light", "batteries"), ("conv", "light", "and a"), ("converter", "light", "converter"), ("turns", "light", "turns"), ("v200", "light", "200"), ("v40b", "light", "40,000."),
    ("y2018", "end", "2018,"), ("flew", "end", "it flew"), ("level", "end", "level"), ("sixty", "end", "60"), ("metres", "end", "metres,"), ("ten", "end", "ten"), ("need", "end", "It would"), ("thrust", "end", "thrust"), ("efficiency", "end", "efficiency"), ("carry", "end", "carry"), ("people", "end", "people,"), ("but", "end", "but it"), ("prove", "end", "prove"), ("thing", "end", "thing:"),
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
    a = A
    cut = [["hook", 0.0],                                                                                  # one take: nose, between the rows, out behind
           ["prop", a["air"] - .14], ["jet", a["throw1"] - .06], ["cart", a["andthat"] - .06], ["still", a["first"] - .34], ["pull", a["electricity"] - .10],
           ["neutral", a["charge"] - .12], ["wire", a["engineers"] - .22], ["field", a["strong"] - .08], ["slam", a["slams"] - .42], ["ions", a["leaves"] - .10],
           ["few", a["wind"] - .12], ["across", a["thestrip"] - .10], ["bump", a["onway"] - .06], ["flow", a["until"] - .10], ["cart2", a["thisis"] - .12], ["fly2", a["andit"] - .06],
           ["soda", a["light"] - .12], ["weight", a["last"] - .40], ["lift", a["wings"] - .12], ["rows", a["rows"] - .10], ["pod", a["nose"] - .08], ["volts", a["conv"] - .06],
           ["launch", a["end"] - .12], ["level", a["level"] - .30], ["ten", a["ten"] - .10], ["seat", a["need"] - .12], ["last", a["but"] - .10]]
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
