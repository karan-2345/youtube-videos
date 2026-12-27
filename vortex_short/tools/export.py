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
    ("thisring", "hook", "This ring"), ("nothing", "hook", "nothing but"), ("flying", "hook", "flying"), ("why", "hook", "why"), ("fall", "hook", "fall apart"),
    ("round", "push", "round opening"), ("quick", "push", "one quick"), ("pushit", "push", "push"), ("pulse", "push", "pulse"), ("still", "push", "perfectly still"),
    ("middle", "edge", "In the middle"), ("races", "edge", "races ahead"), ("butedge", "edge", "but at"), ("theedge", "edge", "edge"), ("scrape", "edge", "scrape"), ("notmoving", "edge", "isn't moving"),
    ("slice", "roll", "slice it"), ("slow", "roll", "slow it"), ("yousee", "roll", "you can see"), ("held", "roll", "held back"), ("curl", "roll", "curl over"), ("rollup", "roll", "roll up"), ("wrapping", "roll", "wrapping"), ("everyturn", "roll", "every turn"),
    ("isround", "ring", "opening is round"), ("allaround", "ring", "all the way"), ("two", "ring", "these two"), ("one", "ring", "one spinning"),
    ("follow", "drop", "Follow one"), ("dives", "drop", "dives through"), ("swings", "drop", "swings around"), ("comesback", "drop", "comes back"), ("whole", "drop", "while the"), ("glides", "drop", "glides forward"),
    ("spin", "engine", "The spin"), ("engineword", "engine", "engine"), ("each", "engine", "each side"), ("sweeps", "engine", "sweeps the"), ("other", "engine", "other side"),
    ("rolls", "wheel", "rolls through"), ("wheelword", "wheel", "wheel"), ("scraping", "wheel", "scraping"), ("long", "wheel", "it can"), ("longway", "wheel", "long way"),
    ("swallows", "fade", "swallows"), ("grows", "fade", "so it"), ("growsword", "fade", "grows"), ("slows", "fade", "slows"), ("wobble", "fade", "starts to"), ("wobbleword", "fade", "wobble"), ("unravels", "fade", "and finally"), ("unravelsword", "fade", "unravels"),
    ("air", "kin", "Put air"), ("bubble", "kin", "bubble ring"), ("putsmoke", "kin", "put smoke"), ("smoke", "kin", "smoke ring"), ("etna", "kin", "and Mount"), ("etnaword", "kin", "Etna"), ("blows", "kin", "blows them"),
    ("nothingsolid", "end", "nothing solid"), ("only", "end", "only water"), ("turning", "end", "turning"),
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
    cut = [["hero", 0.0], ["swirl", A["flying"] - 0.42],
           ["tube", A["push"] - 0.16], ["pulse", A["quick"] - 0.12],
           ["race", A["middle"] - 0.14], ["scrape", A["butedge"] - 0.06],
           ["slice", A["roll"] - 0.14], ["curl", A["yousee"] - 0.10], ["wrap", A["wrapping"] - 0.10],
           ["sweep", A["ring"] - 0.14],
           ["drop", A["drop"] - 0.16], ["glide", A["whole"] - 0.10],
           ["engine", A["engine"] - 0.14],
           ["wheel", A["wheel"] - 0.14], ["long", A["long"] - 0.10],
           ["swallow", A["fade"] - 0.14], ["old", A["grows"] - 0.10], ["wobble", A["wobble"] - 0.12],
           ["bubble", A["kin"] - 0.14], ["smoke", A["putsmoke"] - 0.08], ["etna", A["etna"] - 0.10],
           ["last", A["end"] - 0.16]]
    assert all(b[1] - a[1] > 0.6 for a, b in zip(cut, cut[1:])), cut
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
