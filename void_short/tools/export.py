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
    ("huge", "hook", "huge"), ("space1", "hook", "empty space"), ("great", "hook", "Great Pyramid"), ("noone", "hook", "no one alive"),
    ("seen", "hook", "seen"), ("weonly", "hook", "we only"), ("know", "hook", "know"), ("because0", "hook", "because of"),
    ("tiny", "hook", "tiny particles"), ("fall", "hook", "fall from"), ("sky", "hook", "sky"), ("pass", "hook", "pass straight"),
    ("solid", "hook", "solid rock"), ("rock", "hook", "rock"),
    ("called", "muons", "called"), ("muonw", "muons", "muons"), ("made", "muons", "made"), ("rays", "muons", "rays"),
    ("deep", "muons", "deep space"), ("hit", "muons", "hit the air"), ("high", "muons", "high above"), ("about", "muons", "about one"),
    ("one1", "muons", "one passes"), ("hand", "muons", "hand"), ("second", "muons", "every second"),
    ("stone", "xray", "Stone stops"), ("stops", "xray", "stops"), ("waydown", "xray", "way down"), ("empty2", "xray", "empty space"),
    ("doesnt", "xray", "doesn't"), ("counting", "xray", "counting"), ("getthrough", "xray", "get through"), ("shows", "xray", "shows"),
    ("hidden1", "xray", "hidden inside"), ("like", "xray", "like an"), ("xrayw", "xray", "X-ray"),
    ("y2015", "film", "2015"), ("scientists", "film", "scientists"), ("laid", "film", "laid"), ("special", "film", "special film"),
    ("floor", "film", "floor"), ("queens", "film", "Queen's Chamber"), ("months", "film", "months"), ("millions", "film", "millions"),
    ("left", "film", "left tiny"), ("tracks1", "film", "tracks in"),
    ("above", "found", "above the"), ("gallery", "found", "Grand Gallery"), ("toomany", "found", "too many"),
    ("gotthrough", "found", "got through"), ("two", "found", "two more"), ("teams", "found", "teams"), ("checked", "found", "checked"),
    ("detectors", "found", "detectors"), ("y2017", "found", "2017"), ("announced", "found", "announced"),
    ("hidden2", "found", "hidden space"), ("least", "found", "at least"), ("thirty", "found", "thirty"), ("long", "found", "long"),
    ("same", "corridor", "same trick"), ("smaller", "corridor", "smaller"), ("corr", "corridor", "corridor too"),
    ("y2023", "corridor", "2023"), ("slid", "corridor", "slid"), ("camera", "corridor", "camera"), ("thinner", "corridor", "thinner"),
    ("pencil", "corridor", "pencil"), ("between", "corridor", "between the"), ("stones", "corridor", "stones"),
    ("thereit", "corridor", "there it"), ("right", "corridor", "right where"), ("said", "corridor", "said"),
    ("nobody", "end", "nobody"), ("safe", "end", "safe way"), ("bigone", "end", "big one"), ("yet", "end", "yet"),
    ("visitors", "end", "visitors"), ("muons3", "end", "the muons"), ("falling", "end", "falling"), ("dark", "end", "dark"),
    ("throughyou", "end", "through you"), ("you", "end", "you"),
]



def anchors(tm: dict) -> dict:
    A = {k: at(tm, b, p) for k, b, p in ANCHORS}
    for k, b, p in ANCHORS:
        A[k + "_e"] = at(tm, b, p, end=True)
    for b in tm["beats"]:
        A[b] = at(tm, b)
        A[b + "_end"] = at(tm, b, end=True)
    A["so_c"] = at(tm, "corridor", "so in")
    A["duration"] = tm["duration"]
    return A


def shots(A: dict, D: float) -> dict:
    """The cut list (the scene and the sound both use it): [name, start]."""
    cut = [["open", 0.0], ["shower", A["muons"] - 0.15], ["hand", A["about"] - 0.25], ["stone", A["xray"] - 0.15],
           ["count", A["counting"] - 0.25], ["chamber", A["film"] - 0.15], ["macro", A["millions"] - 0.3],
           ["fan", A["found"] - 0.15], ["north", A["corridor"] - 0.15], ["probe", A["so_c"] - 0.1],
           ["pov", A["thereit"] - 0.25], ["match", A["right"] - 0.3], ["inside", A["end"] - 0.15]]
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
